import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_GSM_API_URL = (process.env.GSM_API_URL || 'https://gsmmanager.com/public/api/index.php').trim();

// Allowlisted hosts for outbound GSM API requests
function getAllowedHosts(): Set<string> {
  const hosts = new Set<string>(['gsmmanager.com', 'www.gsmmanager.com']);
  const extra = (process.env.GSM_ALLOWED_HOSTS || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  for (const h of extra) {
    hosts.add(h);
  }
  try {
    if (DEFAULT_GSM_API_URL) {
      hosts.add(new URL(DEFAULT_GSM_API_URL).hostname.toLowerCase());
    }
  } catch {
    // Ignore invalid default URL
  }
  return hosts;
}

function normalizeGsmApiUrl(rawInput?: string): string {
  const candidate = (rawInput || DEFAULT_GSM_API_URL).trim();
  if (!candidate) {
    throw new Error('API URL is required');
  }
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS API URLs are allowed');
  }
  const hostname = parsed.hostname.toLowerCase();
  const allowedHosts = getAllowedHosts();
  if (!allowedHosts.has(hostname)) {
    throw new Error(`Host "${hostname}" is not in the allowed GSM API list`);
  }
  // If user pasted base path like https://gsmmanager.com/public, append /api/index.php
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (!cleanPath.endsWith('/api/index.php') && !cleanPath.endsWith('.php')) {
    parsed.pathname = `${cleanPath}/api/index.php`;
  }
  return parsed.toString();
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getGsmCredentials(): { username: string; apiKey: string } {
  const username = (process.env.GSM_API_USERNAME || '').trim();
  const apiKey = (process.env.GSM_API_KEY || '').trim();
  return { username, apiKey };
}

function maskHint(value: string): string {
  if (!value) return '';
  if (value.length <= 3) return '***';
  return `${value.slice(0, 2)}***${value.slice(-1)}`;
}

// ---------- Server-Side Admin Session Management ----------
interface ClaimedAdmin {
  salt: string;
  hash: string;
}

let claimedAdmin: ClaimedAdmin | null = null;
const activeSessions = new Map<string, number>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function issueSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+([a-f0-9]{64})$/i);
  if (!match) {
    res.status(401).json({ ok: false, error: 'Admin authentication required' });
    return;
  }
  const token = match[1];
  const expiresAt = activeSessions.get(token);
  if (!expiresAt || expiresAt < Date.now()) {
    activeSessions.delete(token);
    res.status(401).json({ ok: false, error: 'Admin session expired' });
    return;
  }
  // Sliding expiry
  activeSessions.set(token, Date.now() + SESSION_TTL_MS);
  next();
}

// ---------- Dhru Fusion API Caller ----------
async function callDhruApi(
  apiUrlInput: string | undefined,
  action: string,
  extraParams: Record<string, string> = {}
): Promise<any> {
  const { username, apiKey } = getGsmCredentials();
  if (!username || !apiKey) {
    const err: any = new Error(
      'GSM_API_USERNAME and GSM_API_KEY are not configured on the server. Add them in Secrets / .env.'
    );
    err.statusCode = 503;
    throw err;
  }

  const endpoint = normalizeGsmApiUrl(apiUrlInput);
  const body = new URLSearchParams({
    username,
    apiaccesskey: apiKey,
    action,
    requestformat: 'JSON',
    ...extraParams,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: body.toString(),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed: any;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const err: any = new Error(
        `Provider returned non-JSON response (HTTP ${response.status}). Check API URL.`
      );
      err.statusCode = 502;
      throw err;
    }

    if (parsed?.ERROR && Array.isArray(parsed.ERROR) && parsed.ERROR.length > 0) {
      const firstErr = parsed.ERROR[0]?.MESSAGE;
      const errMsg =
        typeof firstErr === 'string'
          ? firstErr
          : firstErr && typeof firstErr === 'object'
            ? Object.values(firstErr).flat().join(', ')
            : 'GSM Manager API returned an error';
      const err: any = new Error(errMsg);
      err.statusCode = 400;
      err.raw = parsed.ERROR;
      throw err;
    }

    return parsed;
  } finally {
    clearTimeout(timeout);
  }
}

function parseDhruServices(payload: any) {
  const services: Array<{
    serviceId: string;
    groupName: string;
    name: string;
    priceUsd: number;
    time: string;
    serviceType: 'IMEI' | 'SERVER' | 'REMOTE';
    minQnt: number;
    maxQnt: number;
    requiresSN: boolean;
    requiresUsername: boolean;
    requiresEmail: boolean;
    info: string;
  }> = [];

  const listRoot = payload?.SUCCESS?.[0]?.LIST;
  if (!listRoot || typeof listRoot !== 'object') {
    return services;
  }

  for (const [groupKey, groupVal] of Object.entries<any>(listRoot)) {
    const groupName = String(groupVal?.GROUPNAME || groupKey || 'General').trim();
    const rawServices = groupVal?.SERVICES;
    if (!rawServices || typeof rawServices !== 'object') continue;

    for (const svc of Object.values<any>(rawServices)) {
      if (!svc || typeof svc !== 'object') continue;
      const serviceId = String(svc.SERVICEID || svc.ID || '').trim();
      const name = String(svc.SERVICENAME || svc.NAME || '').trim();
      if (!serviceId || !name) continue;

      const rawType = String(svc.SERVICETYPE || groupVal?.GROUPTYPE || 'SERVER').toUpperCase();
      const serviceType: 'IMEI' | 'SERVER' | 'REMOTE' =
        rawType.includes('IMEI') ? 'IMEI' : rawType.includes('REMOTE') ? 'REMOTE' : 'SERVER';

      const credit = Number(svc.CREDIT ?? svc.PRICE ?? 0);
      const time = String(svc.TIME || '').trim();
      const info = String(svc.INFO || '').trim();
      const minQnt = Number(svc.MINQNT || svc.MIN || 0);
      const maxQnt = Number(svc.MAXQNT || svc.MAX || 0);

      // Parse Dhru custom fields hints (Username / Email / SN / IMEI)
      let requiresSN = serviceType === 'IMEI';
      let requiresUsername = false;
      let requiresEmail = false;

      const customFields = svc.CUSTOM?.customfieldname;
      const fieldStr = Array.isArray(customFields)
        ? customFields.join(' ').toLowerCase()
        : typeof customFields === 'string'
          ? customFields.toLowerCase()
          : JSON.stringify(svc.Requires || svc.REQUIRES || {}).toLowerCase();

      if (fieldStr.includes('username') || fieldStr.includes('user')) requiresUsername = true;
      if (fieldStr.includes('email') || fieldStr.includes('mail')) requiresEmail = true;
      if (fieldStr.includes('sn') || fieldStr.includes('serial') || fieldStr.includes('imei')) {
        requiresSN = true;
      }

      services.push({
        serviceId,
        groupName,
        name,
        priceUsd: Number.isFinite(credit) ? credit : 0,
        time,
        serviceType,
        minQnt: Number.isFinite(minQnt) ? minQnt : 0,
        maxQnt: Number.isFinite(maxQnt) ? maxQnt : 0,
        requiresSN,
        requiresUsername,
        requiresEmail,
        info,
      });
    }
  }

  return services;
}

function mapDhruStatus(code: string | number | undefined): string {
  const s = String(code ?? '').trim();
  if (s === '0') return 'pending';
  if (s === '1') return 'in_process';
  if (s === '3') return 'rejected';
  if (s === '4') return 'completed';
  return s || 'unknown';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // ---------- Admin Auth Routes ----------
  app.get('/api/admin/status', (_req, res) => {
    const envConfigured = Boolean((process.env.ADMIN_PASSWORD || '').trim());
    res.json({
      ok: true,
      passwordConfigured: envConfigured || claimedAdmin !== null,
      needsFirstTimeSetup: !envConfigured && claimedAdmin === null,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPassword = (process.env.ADMIN_PASSWORD || '').trim();
    if (envPassword) {
      res.status(409).json({ ok: false, error: 'ADMIN_PASSWORD is already configured via environment secrets' });
      return;
    }
    if (claimedAdmin !== null) {
      res.status(409).json({ ok: false, error: 'Admin password has already been initialized' });
      return;
    }
    const password = String(req.body?.password || '').trim();
    if (password.length < 6) {
      res.status(400).json({ ok: false, error: 'Password must be at least 6 characters' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    claimedAdmin = { salt, hash };
    const token = issueSessionToken();
    res.json({ ok: true, token });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = String(req.body?.password || '').trim();
    if (!password) {
      res.status(400).json({ ok: false, error: 'Password is required' });
      return;
    }

    const envPassword = (process.env.ADMIN_PASSWORD || '').trim();
    if (envPassword) {
      if (!safeEqualString(password, envPassword)) {
        res.status(401).json({ ok: false, error: 'Invalid admin password' });
        return;
      }
      res.json({ ok: true, token: issueSessionToken() });
      return;
    }

    if (!claimedAdmin) {
      res.status(403).json({ ok: false, error: 'Admin password not initialized yet', needsFirstTimeSetup: true });
      return;
    }

    const derived = hashPassword(password, claimedAdmin.salt);
    if (!safeEqualString(derived, claimedAdmin.hash)) {
      res.status(401).json({ ok: false, error: 'Invalid admin password' });
      return;
    }

    res.json({ ok: true, token: issueSessionToken() });
  });

  app.post('/api/admin/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+([a-f0-9]{64})$/i);
    if (match) {
      activeSessions.delete(match[1]);
    }
    res.json({ ok: true });
  });

  // ---------- Protected GSM Manager Proxy Routes ----------
  app.get('/api/gsm/config', requireAdminAuth, (_req, res) => {
    const { username, apiKey } = getGsmCredentials();
    res.json({
      ok: true,
      defaultUrl: DEFAULT_GSM_API_URL,
      configured: Boolean(username && apiKey),
      hasUsername: Boolean(username),
      hasApiKey: Boolean(apiKey),
      usernameHint: maskHint(username),
      allowedHosts: Array.from(getAllowedHosts()),
    });
  });

  app.post('/api/gsm/accountinfo', requireAdminAuth, async (req, res) => {
    try {
      const apiUrl = typeof req.body?.apiUrl === 'string' ? req.body.apiUrl : undefined;
      const data = await callDhruApi(apiUrl, 'accountinfo');
      const info = data?.SUCCESS?.[0]?.AccoutInfo || data?.SUCCESS?.[0]?.AccountInfo || {};
      res.json({
        ok: true,
        account: {
          username: info.username || '',
          credit: info.credit ?? info.Credit ?? info.balance ?? '0',
          currency: info.currency || 'USD',
          mail: info.mail || '',
        },
        message: data?.SUCCESS?.[0]?.message || 'Connected successfully',
      });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({
        ok: false,
        error: err?.message || 'Failed to connect to GSM Manager API',
      });
    }
  });

  app.post('/api/gsm/services', requireAdminAuth, async (req, res) => {
    try {
      const apiUrl = typeof req.body?.apiUrl === 'string' ? req.body.apiUrl : undefined;
      const data = await callDhruApi(apiUrl, 'imeiservicelist');
      const services = parseDhruServices(data);
      res.json({ ok: true, services, total: services.length });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({
        ok: false,
        error: err?.message || 'Failed to fetch services from GSM Manager API',
      });
    }
  });

  app.post('/api/gsm/place-order', requireAdminAuth, async (req, res) => {
    try {
      const apiUrl = typeof req.body?.apiUrl === 'string' ? req.body.apiUrl : undefined;
      const serviceId = String(req.body?.serviceId || '').trim();
      const imei = String(req.body?.imei || '').trim();
      const qnt = Number(req.body?.quantity || 1);
      const username = String(req.body?.username || '').trim();
      const email = String(req.body?.email || '').trim();
      const comments = String(req.body?.comments || '').trim();

      if (!serviceId || !/^\d+$/.test(serviceId)) {
        res.status(400).json({ ok: false, error: 'Valid numeric Service ID is required' });
        return;
      }

      const customParts: string[] = [];
      if (username) customParts.push(`<USERNAME>${xmlEscape(username)}</USERNAME>`);
      if (email) customParts.push(`<EMAIL>${xmlEscape(email)}</EMAIL>`);

      const paramsXml =
        `<PARAMETERS>` +
        `<ID>${xmlEscape(serviceId)}</ID>` +
        `<IMEI>${xmlEscape(imei || email || username || '000000000000000')}</IMEI>` +
        (Number.isFinite(qnt) && qnt > 0 ? `<QNT>${Math.floor(qnt)}</QNT>` : '') +
        (comments ? `<COMMENTS>${xmlEscape(comments)}</COMMENTS>` : '') +
        (customParts.length > 0 ? `<CUSTOMFIELD>${customParts.join('')}</CUSTOMFIELD>` : '') +
        `</PARAMETERS>`;

      const data = await callDhruApi(apiUrl, 'placeimeiorder', { parameters: paramsXml });
      const refId = String(data?.SUCCESS?.[0]?.REFERENCEID || '').trim();
      res.json({
        ok: true,
        referenceId: refId,
        message: data?.SUCCESS?.[0]?.MESSAGE || 'Order submitted to GSM Manager',
      });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({
        ok: false,
        error: err?.message || 'Failed to place order via GSM Manager API',
      });
    }
  });

  app.post('/api/gsm/order-status', requireAdminAuth, async (req, res) => {
    try {
      const apiUrl = typeof req.body?.apiUrl === 'string' ? req.body.apiUrl : undefined;
      const referenceId = String(req.body?.referenceId || '').trim();
      if (!referenceId || !/^[a-zA-Z0-9_-]+$/.test(referenceId)) {
        res.status(400).json({ ok: false, error: 'Valid Reference ID is required' });
        return;
      }

      const paramsXml = `<PARAMETERS><ID>${xmlEscape(referenceId)}</ID></PARAMETERS>`;
      const data = await callDhruApi(apiUrl, 'getimeiorder', { parameters: paramsXml });
      const result = data?.SUCCESS?.[0] || {};
      res.json({
        ok: true,
        status: mapDhruStatus(result.STATUS),
        rawStatus: String(result.STATUS ?? ''),
        code: String(result.CODE || result.REPLY || ''),
      });
    } catch (err: any) {
      res.status(err?.statusCode || 500).json({
        ok: false,
        error: err?.message || 'Failed to check order status via GSM Manager API',
      });
    }
  });

  // ---------- Frontend Serving (Vite Dev Middleware / Static Dist) ----------
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.join(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
