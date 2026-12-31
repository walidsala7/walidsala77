import React, { useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle, Download, Search, Save, Wallet, Server } from 'lucide-react';
import { GsmApiSettings, GsmServiceItem, Language, Product } from '../types';

interface GsmApiPanelProps {
  lang: Language;
  adminToken: string;
  settings: GsmApiSettings;
  products: Product[];
  onSaveSettings: (next: GsmApiSettings) => Promise<void>;
  onImportService: (svc: GsmServiceItem, sellingPriceUsd: number, category: Product['category']) => Promise<void>;
  onEditExistingProduct: (prod: Product) => void;
}

interface ServerConfigStatus {
  configured: boolean;
  defaultUrl: string;
  hasUsername: boolean;
  hasApiKey: boolean;
  usernameHint: string;
  allowedHosts: string[];
}

interface AccountInfo {
  username: string;
  credit: string;
  currency: string;
  mail: string;
}

export const GsmApiPanel: React.FC<GsmApiPanelProps> = ({
  lang,
  adminToken,
  settings,
  products,
  onSaveSettings,
  onImportService,
  onEditExistingProduct,
}) => {
  const isAr = lang === 'ar';

  const [draft, setDraft] = useState<GsmApiSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const [serverStatus, setServerStatus] = useState<ServerConfigStatus | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState('');

  const [services, setServices] = useState<GsmServiceItem[]>([]);
  const [fetchingServices, setFetchingServices] = useState(false);
  const [servicesError, setServicesError] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [importingId, setImportingId] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!adminToken) return;
    let active = true;
    fetch('/api/gsm/config', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.ok) {
          setServerStatus(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [adminToken]);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminToken}`,
  };

  const calcSellingPrice = (costUsd: number) => {
    const pct = Number(draft.markupPercent) || 0;
    const fixed = Number(draft.markupFixedUsd) || 0;
    const price = costUsd * (1 + pct / 100) + fixed;
    return Math.max(0.01, Math.round(price * 100) / 100);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage('');
    try {
      await onSaveSettings(draft);
      setSaveMessage(isAr ? 'تم حفظ إعدادات الـ API بنجاح' : 'API settings saved');
      setTimeout(() => setSaveMessage(''), 3000);
    } catch {
      setSaveMessage(isAr ? 'فشل حفظ الإعدادات' : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestError('');
    setAccount(null);
    try {
      const res = await fetch('/api/gsm/accountinfo', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ apiUrl: draft.apiUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setTestError(data.error || (isAr ? 'تعذر الاتصال بالـ API' : 'Connection failed'));
      } else {
        setAccount(data.account);
      }
    } catch {
      setTestError(isAr ? 'خطأ في الاتصال بالسيرفر المحلي' : 'Server connection error');
    } finally {
      setTesting(false);
    }
  };

  const handleFetchServices = async () => {
    setFetchingServices(true);
    setServicesError('');
    try {
      const res = await fetch('/api/gsm/services', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ apiUrl: draft.apiUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setServicesError(data.error || (isAr ? 'تعذر جلب الخدمات' : 'Failed to fetch services'));
      } else {
        setServices(data.services || []);
        setSelectedGroup('all');
      }
    } catch {
      setServicesError(isAr ? 'خطأ في الاتصال بالسيرفر المحلي' : 'Server connection error');
    } finally {
      setFetchingServices(false);
    }
  };

  const handleImport = async (svc: GsmServiceItem) => {
    setImportingId(svc.serviceId);
    try {
      await onImportService(svc, calcSellingPrice(svc.priceUsd), draft.defaultCategory);
    } finally {
      setImportingId(null);
    }
  };

  const linkedProducts = products.filter((p) => p.apiProvider === 'gsmmanager' && p.apiServiceId);
  const linkedByServiceId = new Map(linkedProducts.map((p) => [String(p.apiServiceId), p]));

  const groups = Array.from(new Set(services.map((s) => s.groupName))).sort();
  const filteredServices = services.filter((s) => {
    if (selectedGroup !== 'all' && s.groupName !== selectedGroup) return false;
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.serviceId.includes(q) ||
      s.groupName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div className="bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              serverStatus?.configured
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}
          >
            {serverStatus?.configured ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
              {serverStatus?.configured
                ? isAr
                  ? 'بيانات اتصال GSM Manager جاهزة على السيرفر'
                  : 'GSM Manager credentials configured on server'
                : isAr
                  ? 'مطلوب إضافة بيانات الدخول في إعدادات السيرفر (Secrets)'
                  : 'Server API credentials needed in Secrets / .env'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {serverStatus?.configured
                ? isAr
                  ? `المستخدم: ${serverStatus.usernameHint} · الخدمات المربوطة حالياً: ${linkedProducts.length}`
                  : `Username: ${serverStatus.usernameHint} · Linked products: ${linkedProducts.length}`
                : isAr
                  ? 'لأمان مفتاحك، أضف المتغيرات GSM_API_USERNAME وGSM_API_KEY في إعدادات الأسرار (Secrets) بالسيرفر ولن تظهر في المتصفح أبداً.'
                  : 'For security, set GSM_API_USERNAME and GSM_API_KEY in server Secrets / .env. API keys are never exposed in the browser.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={14} className={testing ? 'animate-spin' : ''} />
            <span>{isAr ? 'فحص الاتصال والرصيد' : 'Test & Balance'}</span>
          </button>
        </div>
      </div>

      {/* Live Account Result / Error */}
      {account && (
        <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 font-semibold">
            <Wallet size={16} />
            <span>{account.username}</span>
            {account.mail && <span className="opacity-75 font-mono">({account.mail})</span>}
          </div>
          <div className="font-mono font-bold text-base text-emerald-700 dark:text-emerald-300 tabular-nums">
            {account.credit} {account.currency}
          </div>
        </div>
      )}

      {testError && (
        <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl p-4 text-xs text-rose-700 dark:text-rose-300">
          {testError}
        </div>
      )}

      {/* Editable Admin Settings Form */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 p-5 space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-white/10 pb-3">
          <Server size={17} className="text-emerald-500" />
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
            {isAr ? 'إعدادات الربط مع GSM Manager' : 'GSM Manager Integration Settings'}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="md:col-span-2">
            <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {isAr ? 'رابط الـ API (Endpoint URL)' : 'API Endpoint URL'}
            </label>
            <input
              type="url"
              value={draft.apiUrl}
              onChange={(e) => setDraft({ ...draft, apiUrl: e.target.value })}
              placeholder="https://gsmmanager.com/public/api/index.php"
              className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 font-mono outline-none focus:border-emerald-500 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {isAr ? 'نسبة الربح المضافة (%)' : 'Profit Markup (%)'}
            </label>
            <input
              type="number"
              step="0.5"
              value={draft.markupPercent}
              onChange={(e) => setDraft({ ...draft, markupPercent: Number(e.target.value) || 0 })}
              className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 font-mono outline-none focus:border-emerald-500 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {isAr ? 'هامش ثابت إضافي (USD)' : 'Fixed Markup (USD)'}
            </label>
            <input
              type="number"
              step="0.01"
              value={draft.markupFixedUsd}
              onChange={(e) => setDraft({ ...draft, markupFixedUsd: Number(e.target.value) || 0 })}
              className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 font-mono outline-none focus:border-emerald-500 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {isAr ? 'القسم الافتراضي عند الاستيراد' : 'Default Import Category'}
            </label>
            <select
              value={draft.defaultCategory}
              onChange={(e) => setDraft({ ...draft, defaultCategory: e.target.value as Product['category'] })}
              className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 outline-none focus:border-emerald-500 text-slate-900 dark:text-white"
            >
              <option value="server">{isAr ? 'خدمات السيرفر' : 'Server Services'}</option>
              <option value="credit">{isAr ? 'كريديت الأدوات' : 'Tool Credits'}</option>
              <option value="rent">{isAr ? 'إيجار الأدوات' : 'Tool Rentals'}</option>
            </select>
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 cursor-pointer">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {isAr ? 'تفعيل الربط' : 'Enable Integration'}
              </span>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="w-4 h-4 accent-emerald-600"
              />
            </label>
          </div>

          <div className="md:col-span-2">
            <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 cursor-pointer">
              <div>
                <span className="font-medium text-slate-700 dark:text-slate-200 block">
                  {isAr ? 'إرسال الطلب تلقائياً عند قبوله من الإدارة' : 'Auto-submit order to GSM Manager on Accept'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isAr
                    ? 'يطبق فقط على المنتجات المربوطة برقم خدمة (API Service ID)'
                    : 'Applies only to products linked with a GSM Manager Service ID'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={draft.autoSubmitOnAccept}
                onChange={(e) => setDraft({ ...draft, autoSubmitOnAccept: e.target.checked })}
                className="w-4 h-4 accent-emerald-600 shrink-0"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{saveMessage}</span>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save size={14} />
            <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الإعدادات' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Services Sync & Importer */}
      <div className="bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
              {isAr ? 'استيراد وتحديث خدمات GSM Manager' : 'Sync & Import GSM Manager Services'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAr
                ? 'اسحب قائمة الخدمات المتاحة واستوردها للمتجر مع حساب السعر بالربح تلقائياً'
                : 'Fetch available services and import them directly into your store with markup applied'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleFetchServices}
            disabled={fetchingServices}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
          >
            <Download size={14} className={fetchingServices ? 'animate-bounce' : ''} />
            <span>{fetchingServices ? (isAr ? 'جاري الجلب...' : 'Fetching...') : isAr ? 'جلب الخدمات' : 'Fetch Services'}</span>
          </button>
        </div>

        {servicesError && (
          <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg p-3 text-xs text-rose-700 dark:text-rose-300">
            {servicesError}
          </div>
        )}

        {services.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-grow">
                <Search size={14} className={`absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-slate-400`} />
                <input
                  type="text"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث باسم الخدمة أو رقمها...' : 'Search by service name or ID...'}
                  className={`w-full py-2 ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs outline-none focus:border-emerald-500`}
                />
              </div>
              <select
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
                className="py-2 px-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs outline-none focus:border-emerald-500"
              >
                <option value="all">{isAr ? `كل المجموعات (${services.length})` : `All Groups (${services.length})`}</option>
                {groups.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-lg">
              {filteredServices.slice(0, 100).map((svc) => {
                const existing = linkedByServiceId.get(svc.serviceId);
                const sellPrice = calcSellingPrice(svc.priceUsd);
                return (
                  <div key={svc.serviceId} className="p-3.5 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{svc.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        #{svc.serviceId} · {svc.serviceType} · {svc.groupName}
                        {svc.time ? ` · ${svc.time}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-end font-mono tabular-nums">
                        <span className="text-[11px] text-slate-400 block">${svc.priceUsd.toFixed(2)}</span>
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">${sellPrice.toFixed(2)}</span>
                      </div>
                      {existing ? (
                        <button
                          type="button"
                          onClick={() => onEditExistingProduct(existing)}
                          className="px-3 py-1.5 rounded-lg border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-xs font-semibold cursor-pointer"
                        >
                          {isAr ? 'مربوط · تعديل' : 'Linked · Edit'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={importingId === svc.serviceId}
                          onClick={() => handleImport(svc)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {importingId === svc.serviceId
                            ? '...'
                            : isAr
                              ? 'استيراد'
                              : 'Import'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {filteredServices.length === 0 && (
                <p className="p-6 text-center text-xs text-slate-500">{isAr ? 'لا توجد خدمات مطابقة' : 'No matching services'}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Currently Linked Products List */}
      {linkedProducts.length > 0 && (
        <div className="bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
              {isAr ? 'المنتجات المربوطة حالياً' : 'Linked Store Products'}
            </h3>
            <span className="text-xs font-mono text-slate-400 tabular-nums">{linkedProducts.length}</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/10">
            {linkedProducts.map((p) => (
              <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{p.name}</p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    API #{p.apiServiceId} · {p.apiServiceType || 'SERVER'} · ${p.priceUsd}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onEditExistingProduct(p)}
                  className="px-3 py-1 rounded-md border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500 cursor-pointer shrink-0"
                >
                  {isAr ? 'تعديل' : 'Edit'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
