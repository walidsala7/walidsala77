import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, Wallet, Smartphone, X, Lock, Unlock, Headphones, ClipboardList, LogOut,
  Plus, Trash2, Edit3, Eye, EyeOff, Download, Moon, Sun, Menu, Hash,
  Facebook, Instagram, Check, CheckCircle2, XCircle, ChevronRight, ChevronLeft
} from 'lucide-react';
import { 
  TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, EXCHANGE_RATE, CASH_FEE_EGP, VODAFONE_NUMBER, 
  BINANCE_ID, INSTAPAY_NUMBER, WHATSAPP_LINK, productsData, translations 
} from './constants';
import { Product, Language, Currency, OrderStatus, RemoteTool, PaymentType, Order, GsmApiSettings, GsmServiceItem } from './types';
import {
  seedProductsIfEmpty,
  subscribeToProducts,
  subscribeToOrders,
  saveProductToDb,
  updateProductFieldInDb,
  deleteProductFromDb,
  saveOrderToDb,
  updateOrderStatusInDb,
  updateOrderApiFieldsInDb,
  DEFAULT_GSM_SETTINGS,
  subscribeToGsmSettings,
  saveGsmSettingsToDb,
  TOOL_PERMANENT_IMAGES
} from './firebase';
import { ProductCard } from './components/ProductCard';
import { GsmApiPanel } from './components/GsmApiPanel';

type StoreCategoryFilter = Product['category'];

const getSafeProductImage = (prod: Product | { id?: number; image?: string } | null | undefined): string => {
  const defaultIcon = './ws-icon.svg';
  if (!prod) return defaultIcon;
  let img = prod.image;
  if (!img || img.includes('i.ibb.co') || img.startsWith('/static/') || img.includes('yt3.googleusercontent.com')) {
    img = prod.id && TOOL_PERMANENT_IMAGES[prod.id] ? TOOL_PERMANENT_IMAGES[prod.id] : defaultIcon;
  }
  if (img.startsWith('/tools/')) {
    img = '.' + img;
  } else if (img === '/ws-icon.svg') {
    img = defaultIcon;
  }
  return img;
};

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

export default function App() {
  const [lang, setLang] = useState<Language>("en");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'home' | 'orders' | 'support' | 'admin'>('home');
  const [homeCategory, setHomeCategory] = useState<StoreCategoryFilter>('rent');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
  }, [isDarkMode]);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [timer, setTimer] = useState(300);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [orderStatus, setOrderStatus] = useState<OrderStatus>("pending");
  const lastUpdateIdRef = useRef(0);
  const orderIdRef = useRef<number | null>(null);
  const tabIdRef = useRef(`tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    orderIdRef.current = orderId;
  }, [orderId]);

  // Checkout form fields
  const [remoteTool, setRemoteTool] = useState<RemoteTool>("ultra");
  const [ultraId, setUltraId] = useState("");
  const [ultraPass, setUltraPass] = useState("");
  const [anyDeskId, setAnyDeskId] = useState("");
  const [paymentType, setPaymentType] = useState<PaymentType>("vodafone");
  const [senderPhone, setSenderPhone] = useState("");
  const [binanceTx, setBinanceTx] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [downloadLink, setDownloadLink] = useState("");
  const [sn, setSn] = useState("");

  // Admin section state (session token held strictly in memory)
  const [isAdminTabVisible, setIsAdminTabVisible] = useState(() => sessionStorage.getItem('ws_admin_tab_visible') === 'true');
  const [adminToken, setAdminToken] = useState("");
  const isAdminLoggedIn = Boolean(adminToken);
  const [adminNeedsSetup, setAdminNeedsSetup] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState("");
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminTab, setAdminTab] = useState<'tools' | 'orders' | 'api'>('tools');
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [gsmSettings, setGsmSettings] = useState<GsmApiSettings>(DEFAULT_GSM_SETTINGS);
  const [apiOrderBusyId, setApiOrderBusyId] = useState<number | null>(null);
  const [apiOrderMsg, setApiOrderMsg] = useState<{ id: number; text: string; isError?: boolean } | null>(null);

  // Form states for creating/editing product
  const [formNameAr, setFormNameAr] = useState("");
  const [formNameEn, setFormNameEn] = useState("");
  const [formPrice, setFormPrice] = useState(1);
  const [formDuration, setFormDuration] = useState("");
  const [formImage, setFormImage] = useState("");
  const [formCategory, setFormCategory] = useState<Product['category']>('rent');
  const [formIsAvailable, setFormIsAvailable] = useState(true);
  const [formRequiresSN, setFormRequiresSN] = useState(false);
  const [formRequiresUsername, setFormRequiresUsername] = useState(false);
  const [formRequiresEmail, setFormRequiresEmail] = useState(false);
  const [formHideQuantity, setFormHideQuantity] = useState(false);
  const [formTooltip, setFormTooltip] = useState("");
  const [formApiServiceId, setFormApiServiceId] = useState("");
  const [formApiServiceType, setFormApiServiceType] = useState<'IMEI' | 'SERVER' | 'REMOTE'>('SERVER');

  const t = translations[lang as keyof typeof translations];

  // Helper to determine if a product has a fixed single quantity (no quantity selector)
  const isProductFixedSingleOrder = (prod: Product | null) => {
    if (!prod) return false;
    return Boolean(
      prod.sizeOptions || 
      prod.id === 203 || 
      prod.id === 204 || 
      prod.id === 205 || 
      prod.id === 206 || 
      prod.id === 1783948579571 || 
      prod.hideQuantity || 
      prod.name.toLowerCase().includes('frp unlock xiaomi') ||
      (prod.nameEn && prod.nameEn.toLowerCase().includes('frp unlock xiaomi'))
    );
  };

  // Load and sync products & orders with Firestore in real-time
  useEffect(() => {
    // Seed default products in Firestore if they don't exist
    seedProductsIfEmpty(productsData).catch(err => {
      console.error("Error seeding products:", err);
    });

    // Real-time listener for products
    const unsubscribeProducts = subscribeToProducts((realtimeProducts) => {
      setProducts(realtimeProducts);
    });

    // Real-time listener for orders
    const unsubscribeOrders = subscribeToOrders((realtimeOrders) => {
      setOrders(realtimeOrders);
    });

    // Real-time listener for non-secret GSM API settings
    const unsubscribeGsmSettings = subscribeToGsmSettings((nextSettings) => {
      setGsmSettings(nextSettings);
    });

    return () => {
      unsubscribeProducts();
      unsubscribeOrders();
      unsubscribeGsmSettings();
    };
  }, []);

  // Check whether server admin password needs initial setup
  useEffect(() => {
    if (activeTab !== 'admin' || isAdminLoggedIn) return;
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok) {
          setAdminNeedsSetup(Boolean(data.needsFirstTimeSetup));
        }
      })
      .catch(() => {});
  }, [activeTab, isAdminLoggedIn]);

  // Send a visitor notification to Telegram once per session
  useEffect(() => {
    const notifyVisit = async () => {
      // Check if already notified in this session to avoid spamming on page refreshes
      const alreadyNotified = sessionStorage.getItem('telegram_notified_visit');
      if (alreadyNotified) return;

      sessionStorage.setItem('telegram_notified_visit', 'true');

      let geoText = "⚠️ غير قادر على جلب الموقع الجغرافي";
      try {
        const response = await fetch('https://ipwho.is/');
        if (response.ok) {
          const data = await response.json();
          if (data && data.success !== false) {
            const country = data.country || "";
            const city = data.city || "";
            const ip = data.ip || "";
            const org = data.connection?.org || data.connection?.isp || "";
            geoText = `📍 البلد: ${country}\n🏙️ المدينة: ${city}\n🔌 IP: ${ip}\n🏢 الشبكة: ${org}`;
          }
        }
      } catch (err) {
        // Silently fallback without rate-limit errors
      }

      const userAgent = navigator.userAgent;
      let deviceType = "💻 جهاز كمبيوتر (Desktop)";
      if (/Mobi|Android|iPhone|iPad/i.test(userAgent)) {
        deviceType = "📱 هاتف محمول أو تابلت (Mobile/Tablet)";
      }

      const screenRes = `${window.screen.width}x${window.screen.height}`;
      const browserLang = navigator.language || "غير معروفة";
      const siteUrl = window.location.href;

      const messageText = `👀 *دخول جديد للموقع!* 📢\n\n` +
        `🌐 *رابط الموقع:* ${siteUrl}\n` +
        `📱 *نوع الجهاز:* ${deviceType}\n` +
        `🖥️ *دقة الشاشة:* ${screenRes}\n` +
        `🗣️ *لغة المتصفح:* ${browserLang}\n\n` +
        `🌍 *بيانات الاتصال:* \n${geoText}\n\n` +
        `⏰ *الوقت الحالي:* ${new Date().toLocaleString('ar-EG')}`;

      try {
        await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: TELEGRAM_CHAT_ID,
            text: messageText,
            parse_mode: 'Markdown'
          })
        });
      } catch (e) {
        console.error("Error sending visit notification to Telegram", e);
      }
    };

    notifyVisit();
  }, []);

  const toggleProductAvailability = async (productId: number, currentAvailable: boolean | undefined) => {
    const newStatus = currentAvailable === false ? true : false;
    // Optimistic local update
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, isAvailable: newStatus } : p));
    try {
      await updateProductFieldInDb(productId, { isAvailable: newStatus });
    } catch (e) {
      console.error("Error updating product availability in Firestore:", e);
    }
  };

  // Dark mode class handler
  useEffect(() => {
    const root = window.document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      document.body.classList.add('dark');
      document.body.style.backgroundColor = '#0F1115';
      document.body.style.color = '#F1F5F9';
    } else {
      root.classList.remove('dark');
      document.body.classList.remove('dark');
      document.body.style.backgroundColor = '#F8FAFC';
      document.body.style.color = '#0F172A';
    }
  }, [isDarkMode]);

  // Listen for F7 key to toggle admin tab visibility
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F7' || e.key === 'f7') {
        e.preventDefault();
        setIsAdminTabVisible(prev => {
          const next = !prev;
          sessionStorage.setItem('ws_admin_tab_visible', String(next));
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const hasActivePendingOrder =
    (orderSuccess && orderStatus === "pending" && !!orderId) ||
    orders.some((o) => o.status === "pending");

  const isWaitingForMyModalOrder = orderSuccess && orderStatus === "pending" && !!orderId;

  // Telegram updates polling - active whenever ANY order is pending (not killed by closing modal or timer)
  useEffect(() => {
    if (!hasActivePendingOrder) return;

    let isCancelled = false;
    let isFetching = false;
    const pollDelay = isWaitingForMyModalOrder ? 2000 : 3500;
    const LOCK_KEY = 'ws_tg_poll_lock';

    const updateOrderStatusWithRetry = async (numericId: number, status: OrderStatus): Promise<boolean> => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await updateOrderStatusInDb(numericId, status);
          return true;
        } catch (err) {
          console.error(`Error updating order #${numericId} status (attempt ${attempt + 1}):`, err);
          await new Promise((r) => setTimeout(r, 600));
        }
      }
      return false;
    };

    const parseOrderActionFromUpdate = (update: any): { action: 'accept' | 'reject' | ''; id: string } => {
      if (update.callback_query && update.callback_query.data) {
        const raw = String(update.callback_query.data).trim();
        const match = raw.match(/^(accept|reject)_(\d+)$/i);
        if (match) {
          return {
            action: match[1].toLowerCase() as 'accept' | 'reject',
            id: match[2],
          };
        }
        return { action: '', id: '' };
      }

      const msg = update.message || update.channel_post;
      const msgText = msg?.text;
      if (!msgText) return { action: '', id: '' };

      const trimmed = String(msgText).trim();

      // Format: accept_123456 or reject_123456
      const underscoreMatch = trimmed.match(/^(accept|reject)_(\d+)/i);
      if (underscoreMatch) {
        return {
          action: underscoreMatch[1].toLowerCase() as 'accept' | 'reject',
          id: underscoreMatch[2],
        };
      }

      // Format: "accept 123456", "قبول 123456", "reject 123456", "رفض 123456"
      const spacedMatch = trimmed.match(/^(accept|reject|قبول|رفض)\s+#?(\d+)/i);
      if (spacedMatch) {
        const verb = spacedMatch[1].toLowerCase();
        return {
          action: verb === 'accept' || verb === 'قبول' ? 'accept' : 'reject',
          id: spacedMatch[2],
        };
      }

      // Format: direct reply to an order message with "accept" / "قبول" / "تم" / "reject" / "رفض"
      const replyText = msg?.reply_to_message?.text;
      if (replyText) {
        const replyOrderMatch = String(replyText).match(/(?:Order ID:\s*|#)(\d{6,})/i);
        if (replyOrderMatch) {
          const lower = trimmed.toLowerCase();
          if (['accept', 'ok', 'yes', 'قبول', 'تم', 'موافق'].includes(lower)) {
            return { action: 'accept', id: replyOrderMatch[1] };
          }
          if (['reject', 'no', 'رفض', 'مرفوض', 'الغاء', 'إلغاء'].includes(lower)) {
            return { action: 'reject', id: replyOrderMatch[1] };
          }
        }
      }

      return { action: '', id: '' };
    };

    const pollUpdates = async () => {
      if (isCancelled || isFetching) return;

      // Cross-tab lease on the same browser to avoid duplicate concurrent getUpdates calls
      try {
        const now = Date.now();
        const lockRaw = localStorage.getItem(LOCK_KEY);
        if (lockRaw) {
          const lock = JSON.parse(lockRaw);
          if (lock.tabId !== tabIdRef.current && now - lock.ts < pollDelay + 1500) {
            return;
          }
        }
        localStorage.setItem(LOCK_KEY, JSON.stringify({ tabId: tabIdRef.current, ts: now }));
      } catch {}

      isFetching = true;
      try {
        const currentOffset = lastUpdateIdRef.current ? lastUpdateIdRef.current + 1 : 0;
        const res = await fetch(
          `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?offset=${currentOffset}&timeout=0&allowed_updates=%5B%22message%22%2C%22callback_query%22%5D`,
          { cache: 'no-store' }
        );

        if (res.status === 429 || res.status === 409) {
          return;
        }

        const data = await res.json();
        if (!data || !data.ok || !Array.isArray(data.result) || data.result.length === 0) {
          return;
        }

        let maxAckUpdateId = lastUpdateIdRef.current;

        for (const update of data.result) {
          if (isCancelled) break;

          const updateId = Number(update.update_id);
          const fromChatId =
            update.callback_query?.from?.id ??
            update.callback_query?.message?.chat?.id ??
            update.message?.chat?.id ??
            update.channel_post?.chat?.id;

          // Ignore commands/clicks from unauthorized chats
          if (fromChatId !== undefined && String(fromChatId) !== String(TELEGRAM_CHAT_ID)) {
            maxAckUpdateId = Math.max(maxAckUpdateId, updateId);
            continue;
          }

          const { action, id } = parseOrderActionFromUpdate(update);

          if (action && id) {
            const numericId = Number(id);
            const nextStatus: OrderStatus = action === 'accept' ? 'accepted' : 'rejected';

            // 1. Save to Firestore FIRST before acknowledging Telegram update
            const saved = await updateOrderStatusWithRetry(numericId, nextStatus);

            // 2. Update local UI immediately if saved (or if it's this session's active order)
            if (saved) {
              setOrders((prev) =>
                prev.map((o) => (o.id === numericId ? { ...o, status: nextStatus } : o))
              );
              if (orderIdRef.current && String(orderIdRef.current) === String(numericId)) {
                setOrderStatus(nextStatus);
              }
              maxAckUpdateId = Math.max(maxAckUpdateId, updateId);
            }

            // 3. Respond cleanly to Telegram inline button press
            if (update.callback_query) {
              const callbackText = saved
                ? action === 'accept'
                  ? 'تم قبول الطلب وإبلاغ العميل ✅'
                  : 'تم رفض الطلب وإبلاغ العميل ❌'
                : 'حدث خطأ أثناء تحديث الحالة، يرجى الضغط مرة أخرى ⚠️';

              try {
                await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    callback_query_id: update.callback_query.id,
                    text: callbackText,
                    show_alert: !saved,
                  }),
                });
              } catch {}

              if (saved && update.callback_query.message) {
                const origText = update.callback_query.message.text || '';
                if (!origText.includes('[تم القبول') && !origText.includes('[تم الرفض')) {
                  const statusNote =
                    action === 'accept'
                      ? '\n\n✅ [تم القبول وتأكيد الطلب للعميل]'
                      : '\n\n❌ [تم الرفض وإبلاغ العميل]';
                  const updatedText = (origText + statusNote).slice(0, 4000);
                  try {
                    await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/editMessageText`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        chat_id: update.callback_query.message.chat.id,
                        message_id: update.callback_query.message.message_id,
                        text: updatedText,
                        reply_markup: { inline_keyboard: [] },
                      }),
                    });
                  } catch {}
                }
              }
            }
          } else {
            // Non-order update (ordinary chat message, etc.) - advance safely
            maxAckUpdateId = Math.max(maxAckUpdateId, updateId);
          }
        }

        // Confirm processed updates immediately with Telegram so they won't be lost or replayed
        if (maxAckUpdateId > lastUpdateIdRef.current) {
          lastUpdateIdRef.current = maxAckUpdateId;
          try {
            await fetch(
              `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?offset=${maxAckUpdateId + 1}&limit=1&timeout=0`,
              { cache: 'no-store' }
            );
          } catch {}
        }
      } catch (e) {
        console.error("Telegram polling error:", e);
      } finally {
        isFetching = false;
      }
    };

    pollUpdates();
    const pollInterval = setInterval(pollUpdates, pollDelay);

    return () => {
      isCancelled = true;
      clearInterval(pollInterval);
    };
  }, [hasActivePendingOrder, isWaitingForMyModalOrder]);

  // Checkout timer (keeps order open & waiting even if countdown hits 0)
  useEffect(() => {
    if (!orderSuccess || timer <= 0 || orderStatus !== "pending") return;
    const interval = setInterval(() => setTimer((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(interval);
  }, [orderSuccess, timer, orderStatus]);

  // Sync client modal orderStatus state with real-time orders array
  useEffect(() => {
    if (orderId) {
      const activeOrder = orders.find(o => o.id === orderId);
      if (activeOrder && activeOrder.status !== orderStatus) {
        setOrderStatus(activeOrder.status);
      }
    }
  }, [orders, orderId, orderStatus]);

  const formatPrice = (usdAmount: number, useQuantity = false, isCredit = false) => {
    let finalUsd = usdAmount;
    const isSingle = isProductFixedSingleOrder(selectedProduct);
    if (useQuantity && !isSingle) finalUsd = usdAmount * quantity;
    if (currency === 'USD') return `$${finalUsd.toFixed(2)}`;
    let finalEgp = finalUsd * EXCHANGE_RATE;
    if (useQuantity && !isSingle && paymentType === 'vodafone' && !isCredit) finalEgp += CASH_FEE_EGP;
    return `${Math.round(finalEgp)} EGP`;
  };

  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopyStatus(type);
    setTimeout(() => setCopyStatus(""), 2000);
  };

  const handleFinalOrder = async () => {
    if (!selectedProduct) return;
    const newOrderId = Date.now();
    setOrderId(newOrderId);
    setOrderStatus("pending");
    const currentPrice = (selectedProduct.sizeOptions && selectedSize && selectedProduct.sizePrices?.[selectedSize]) 
      ? selectedProduct.sizePrices[selectedSize] 
      : selectedProduct.priceUsd;

    const isSingle = isProductFixedSingleOrder(selectedProduct);

    let message = `🚀 New Order\n🔢 Order ID: ${newOrderId}\n\n📦 Product: ${lang === 'en' && selectedProduct.nameEn ? selectedProduct.nameEn : selectedProduct.name}\n`;
    if (selectedProduct.category === 'credit' || selectedProduct.category === 'server') {
      if (selectedProduct.requiresSN) message += `🆔 SN: ${sn}\n`;
      if (selectedProduct.requiresUsername) message += `👤 Username: ${username}\n`;
      if (selectedProduct.sizeOptions) {
        message += `📏 Size: ${selectedSize}\n🔗 Link: ${downloadLink}\n`;
      } else if (!isSingle) {
        message += `🔢 Qty: ${quantity}\n`;
      }
      if (selectedProduct.category === 'credit' || selectedProduct.requiresEmail || email.trim()) message += `📧 Email: ${email}\n`;
      if (whatsappNumber.trim()) message += `📱 WhatsApp: ${whatsappNumber}\n`;
    }
    message += `💰 Total: ${formatPrice(currentPrice, true, selectedProduct.category !== 'rent')}\n`;
    if (selectedProduct.category === 'rent') {
      if (remoteTool === 'ultra') message += `🖥️ Tool: UltraViewer\n🆔 ID: ${ultraId}\n🔑 Pass: ${ultraPass}\n`;
      else message += `🖥️ Tool: AnyDesk\n🆔 ID: ${anyDeskId}\n`;
    }
    if (paymentType === 'vodafone') message += `📱 Method: Vodafone Cash\n📞 From: ${senderPhone}\n`;
    else if (paymentType === 'binance') message += `🔶 Method: Binance\n🧾 ID: ${binanceTx}\n`;
    else if (paymentType === 'instapay') message += `💸 Method: InstaPay\n📞 From: ${senderPhone}\n`;
    
    const newOrder: Order = {
      id: newOrderId,
      productName: selectedProduct.name,
      productImage: getSafeProductImage(selectedProduct),
      category: selectedProduct.category,
      priceUsd: currentPrice,
      quantity: isSingle ? 1 : quantity,
      totalPrice: formatPrice(currentPrice, true, selectedProduct.category !== 'rent'),
      status: "pending",
      timestamp: Date.now(),
      paymentType: paymentType,
      details: {
        sn: selectedProduct.requiresSN ? sn : undefined,
        username: selectedProduct.requiresUsername ? username : undefined,
        email: (selectedProduct.category === 'credit' || selectedProduct.requiresEmail || email.trim()) ? email : undefined,
        whatsappNumber: (selectedProduct.category === 'server' || whatsappNumber.trim()) ? (whatsappNumber.trim() || undefined) : undefined,
        remoteTool: selectedProduct.category === 'rent' ? remoteTool : undefined,
        ultraId: remoteTool === 'ultra' ? ultraId : undefined,
        anyDeskId: remoteTool === 'anydesk' ? anyDeskId : undefined,
        size: selectedSize || undefined,
      },
      apiProvider: selectedProduct.apiProvider,
      apiServiceId: selectedProduct.apiServiceId,
    };
    setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrderId)]);
    try {
      localStorage.setItem('ws_last_order_id', String(newOrderId));
    } catch {}
    try {
      await saveOrderToDb(newOrder);
    } catch (err) {
      console.error("Error saving order to Firestore:", err);
    }

    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: message,
          reply_markup: {
            inline_keyboard: [[
              { text: "Accept ✅", callback_data: `accept_${newOrderId}` },
              { text: "Reject ❌", callback_data: `reject_${newOrderId}` }
            ]]
          }
        })
      });
      if (!tgRes.ok) {
        console.error("Telegram sendMessage failed:", tgRes.status);
      }
    } catch (e) {
      console.error("Telegram sendMessage network error:", e);
    }
    setTimer(300);
    setOrderSuccess(true);
  };

  const isFormValid = () => {
    if (!selectedProduct) return false;
    if (selectedProduct.requiresSN && !sn.trim()) return false;
    if (selectedProduct.requiresUsername && !username.trim()) return false;
    if (selectedProduct.requiresEmail && (!email.trim() || !email.includes('@'))) return false;
    const isRemoteValid = selectedProduct.category !== 'rent' || (remoteTool === 'ultra' ? (ultraId.trim() && ultraPass.trim()) : anyDeskId.trim());
    const isPaymentValid = paymentType === 'vodafone' 
      ? senderPhone.trim().length >= 11 
      : paymentType === 'instapay' 
        ? senderPhone.trim().length >= 11 
        : binanceTx.trim().length > 0;
    const isSingle = isProductFixedSingleOrder(selectedProduct);
    if (selectedProduct.category === 'credit' || selectedProduct.category === 'server') {
      let isContactValid = true;
      if (selectedProduct.category === 'credit') {
        isContactValid = email.trim().includes('@');
      } else if (selectedProduct.category === 'server') {
        if (!selectedProduct.requiresUsername && !selectedProduct.requiresEmail) {
          isContactValid = whatsappNumber.trim().length >= 11;
        }
      }
      if (selectedProduct.sizeOptions) {
        return isRemoteValid && isPaymentValid && isContactValid && selectedSize !== "" && downloadLink.trim().length > 5;
      }
      return isRemoteValid && isPaymentValid && isContactValid && (isSingle ? true : quantity >= (selectedProduct.minQty || 1));
    }
    return isRemoteValid && isPaymentValid;
  };

  // Product addition and editing handlers
  const openAddProduct = () => {
    setFormNameAr("");
    setFormNameEn("");
    setFormPrice(1);
    setFormDuration("");
    setFormImage("");
    setFormCategory("rent");
    setFormIsAvailable(true);
    setFormRequiresSN(false);
    setFormRequiresUsername(false);
    setFormRequiresEmail(false);
    setFormHideQuantity(false);
    setFormTooltip("");
    setFormApiServiceId("");
    setFormApiServiceType("SERVER");
    setIsAddingProduct(true);
  };

  const openEditProduct = (prod: Product) => {
    setFormNameAr(prod.name);
    setFormNameEn(prod.nameEn || "");
    setFormPrice(prod.priceUsd);
    setFormDuration(prod.duration || "");
    setFormImage(prod.image);
    setFormCategory(prod.category);
    setFormIsAvailable(prod.isAvailable !== false);
    setFormRequiresSN(!!prod.requiresSN);
    setFormRequiresUsername(!!prod.requiresUsername);
    setFormRequiresEmail(!!prod.requiresEmail);
    setFormHideQuantity(!!prod.hideQuantity);
    setFormTooltip(prod.tooltip || "");
    setFormApiServiceId(prod.apiServiceId || "");
    setFormApiServiceType(prod.apiServiceType || "SERVER");
    setEditingProduct(prod);
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNameAr.trim() || !formImage.trim()) return;

    const id = editingProduct ? editingProduct.id : Date.now();
    const cleanApiServiceId = formApiServiceId.trim();
    const savedItem: Product = {
      ...(editingProduct || {}),
      id,
      name: formNameAr.trim(),
      nameEn: formNameEn.trim() || undefined,
      priceUsd: Number(formPrice),
      duration: formDuration.trim() || undefined,
      image: formImage.trim(),
      category: formCategory,
      isAvailable: formIsAvailable,
      requiresSN: formRequiresSN,
      requiresUsername: formRequiresUsername,
      requiresEmail: formRequiresEmail,
      hideQuantity: formHideQuantity,
      tooltip: formTooltip.trim() || undefined,
      apiProvider: cleanApiServiceId ? 'gsmmanager' : undefined,
      apiServiceId: cleanApiServiceId || undefined,
      apiServiceType: cleanApiServiceId ? formApiServiceType : undefined,
    };

    // Optimistic update so admin sees immediate persistence without stale snap reversion
    setProducts(prev => {
      const exists = prev.some(p => p.id === id);
      if (exists) {
        return prev.map(p => p.id === id ? savedItem : p);
      }
      return [savedItem, ...prev];
    });

    try {
      await saveProductToDb(savedItem);
    } catch (err) {
      console.error("Error saving product:", err);
      alert(lang === 'ar' ? "حدث خطأ أثناء حفظ التعديلات في قاعدة البيانات" : "Error saving changes to database");
    }

    setIsAddingProduct(false);
    setEditingProduct(null);
  };

  const handleDeleteProduct = async (id: number) => {
    if (window.confirm(lang === 'ar' ? "هل أنت متأكد من حذف هذه الأداة؟" : "Are you sure you want to delete this tool?")) {
      try {
        await deleteProductFromDb(id);
      } catch (err) {
        console.error("Error deleting product:", err);
      }
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const password = adminPassword.trim();
    if (!password) return;
    setAdminAuthBusy(true);
    setAdminLoginError("");
    try {
      const endpoint = adminNeedsSetup ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.needsFirstTimeSetup) setAdminNeedsSetup(true);
        setAdminLoginError(data.error || t.adminIncorrectPassword);
        return;
      }
      setAdminToken(data.token);
      setAdminNeedsSetup(false);
      setAdminPassword("");
    } catch {
      setAdminLoginError(lang === 'ar' ? 'تعذر الاتصال بالسيرفر' : 'Could not reach server');
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleAdminLogout = async () => {
    if (adminToken) {
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken("");
    setAdminPassword("");
    setAdminLoginError("");
  };

  const handleImportGsmService = async (
    svc: GsmServiceItem,
    sellingPriceUsd: number,
    category: Product['category']
  ) => {
    const numericId = Number(`9${svc.serviceId}`);
    const newProduct: Product = {
      id: Number.isFinite(numericId) ? numericId : Date.now(),
      name: svc.name,
      nameEn: svc.name,
      priceUsd: sellingPriceUsd,
      duration: svc.time || undefined,
      image: './ws-icon.svg',
      category,
      isAvailable: true,
      requiresSN: svc.requiresSN,
      requiresUsername: svc.requiresUsername,
      requiresEmail: svc.requiresEmail,
      hideQuantity: svc.maxQnt <= 1,
      minQty: svc.minQnt > 0 ? svc.minQnt : undefined,
      maxQty: svc.maxQnt > 0 ? svc.maxQnt : undefined,
      tooltip: svc.info || undefined,
      apiProvider: 'gsmmanager',
      apiServiceId: svc.serviceId,
      apiServiceType: svc.serviceType,
      apiCostUsd: svc.priceUsd,
      apiGroupName: svc.groupName,
    };
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === newProduct.id);
      return exists
        ? prev.map((p) => (p.id === newProduct.id ? newProduct : p))
        : [newProduct, ...prev];
    });
    await saveProductToDb(newProduct);
  };

  const handleSendOrderToGsmApi = async (order: Order) => {
    if (!order.apiServiceId || !adminToken) return;
    setApiOrderBusyId(order.id);
    setApiOrderMsg(null);
    try {
      const res = await fetch('/api/gsm/place-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          apiUrl: gsmSettings.apiUrl,
          serviceId: order.apiServiceId,
          imei: order.details.sn || '',
          quantity: order.quantity || 1,
          username: order.details.username || '',
          email: order.details.email || '',
          comments: `Store Order #${order.id}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setApiOrderMsg({ id: order.id, text: data.error || 'Failed to submit order', isError: true });
        return;
      }
      await updateOrderApiFieldsInDb(order.id, {
        apiProvider: 'gsmmanager',
        apiReferenceId: data.referenceId || 'submitted',
        apiStatus: 'pending',
      });
      setApiOrderMsg({
        id: order.id,
        text: lang === 'ar'
          ? `تم الإرسال بنجاح · مرجع #${data.referenceId}`
          : `Sent · Ref #${data.referenceId}`,
      });
    } catch {
      setApiOrderMsg({ id: order.id, text: lang === 'ar' ? 'خطأ اتصال بالسيرفر' : 'Server error', isError: true });
    } finally {
      setApiOrderBusyId(null);
    }
  };

  const handleCheckOrderGsmStatus = async (order: Order) => {
    if (!order.apiReferenceId || !adminToken) return;
    setApiOrderBusyId(order.id);
    setApiOrderMsg(null);
    try {
      const res = await fetch('/api/gsm/order-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          apiUrl: gsmSettings.apiUrl,
          referenceId: order.apiReferenceId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setApiOrderMsg({ id: order.id, text: data.error || 'Status check failed', isError: true });
        return;
      }
      await updateOrderApiFieldsInDb(order.id, {
        apiStatus: data.status,
        apiReply: data.code || undefined,
      });
      setApiOrderMsg({
        id: order.id,
        text: `${data.status}${data.code ? ` · ${data.code}` : ''}`,
      });
    } catch {
      setApiOrderMsg({ id: order.id, text: lang === 'ar' ? 'خطأ اتصال بالسيرفر' : 'Server error', isError: true });
    } finally {
      setApiOrderBusyId(null);
    }
  };

  const handleToggleOrder = async (orderId: number, status: OrderStatus) => {
    try {
      await updateOrderStatusInDb(orderId, status);
    } catch (e) {
      console.error("Error updating order status in Firestore:", e);
    }

    if (status === 'accepted' && gsmSettings.enabled && gsmSettings.autoSubmitOnAccept) {
      const targetOrder = orders.find((o) => o.id === orderId);
      if (targetOrder?.apiServiceId && !targetOrder.apiReferenceId) {
        handleSendOrderToGsmApi(targetOrder).catch(() => {});
      }
    }

    try {
      const actionCmd = status === 'accepted' ? 'accept' : 'reject';
      const actionEmoji = status === 'accepted' ? '✅' : '❌';
      
      // Send a status update command to Telegram so all client browsers polling Telegram get this status change instantly
      await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: `${actionCmd}_${orderId}\n\n🔔 Order #${orderId} was ${status.toUpperCase()} ${actionEmoji} from the Web Admin Panel.`
        })
      });
    } catch (e) {
      console.error("Error sending status sync to Telegram", e);
    }
  };

  const handleOpenProduct = (product: Product) => {
    const available = product.isAvailable !== false;
    if (!available) {
      alert(
        lang === 'ar'
          ? 'هذه الأداة غير متوفرة حالياً، يرجى التواصل مع الدعم الفني لتفعيلها.'
          : 'This tool is currently unavailable. Please contact support to activate it.'
      );
      return;
    }
    setSelectedProduct(product);
    setOrderSuccess(false);
    setQuantity(product.minQty || 1);
    setSelectedSize("");
    setDownloadLink(product.downloadLink || "");
    setSn("");
    setUsername("");
    setEmail("");
  };

  const navItems = [
    { id: 'home' as const, label: lang === 'ar' ? 'المتجر' : 'Store' },
    { id: 'orders' as const, label: lang === 'ar' ? 'طلباتي' : 'Orders' },
    { id: 'support' as const, label: lang === 'ar' ? 'الدعم' : 'Support' },
    ...(isAdminTabVisible || isAdminLoggedIn
      ? [{ id: 'admin' as const, label: lang === 'ar' ? 'الإدارة' : 'Admin' }]
      : []),
  ];

  const sortProducts = (items: Product[]) =>
    [...items].sort((a, b) => {
      const availA = a.isAvailable !== false ? 0 : 1;
      const availB = b.isAvailable !== false ? 0 : 1;
      if (availA !== availB) return availA - availB;
      if (sortBy === 'price_asc') return a.priceUsd - b.priceUsd;
      if (sortBy === 'price_desc') return b.priceUsd - a.priceUsd;
      const orderA = a.sortOrder !== undefined ? a.sortOrder : 9999;
      const orderB = b.sortOrder !== undefined ? b.sortOrder : 9999;
      if (orderA !== orderB) return orderA - orderB;
      if (a.priceUsd !== b.priceUsd) return a.priceUsd - b.priceUsd;
      return a.name.localeCompare(b.name);
    });

  const categoryTabs = [
    { id: 'rent' as const, label: t.rentalsTab, count: products.filter((p) => p.category === 'rent').length },
    { id: 'credit' as const, label: t.creditsTab, count: products.filter((p) => p.category === 'credit').length },
    { id: 'server' as const, label: t.serverTab, count: products.filter((p) => p.category === 'server').length },
  ];

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const isSearching = normalizedSearch.length > 0;

  const matchesSearch = (p: Product) =>
    p.name.toLowerCase().includes(normalizedSearch) ||
    (p.nameEn || '').toLowerCase().includes(normalizedSearch) ||
    (p.duration || '').toLowerCase().includes(normalizedSearch);

  const groupedSearchResults = categoryTabs
    .map((cat) => ({
      ...cat,
      items: sortProducts(products.filter((p) => p.category === cat.id && matchesSearch(p))),
    }))
    .filter((group) => group.items.length > 0);

  const totalSearchMatches = groupedSearchResults.reduce((sum, g) => sum + g.items.length, 0);

  const activeCategoryProducts = sortProducts(products.filter((p) => p.category === homeCategory));

  const isAr = lang === 'ar';
  const SubmitArrow = isAr ? ChevronLeft : ChevronRight;

  return (
    <div
      className="min-h-screen flex flex-col font-sans bg-[#F8FAFC] dark:bg-[#0F1115] text-slate-900 dark:text-slate-100 transition-colors duration-150"
      dir={t.dir}
    >
      {/* Simple Sticky Header */}
      <header className="sticky top-0 z-50 h-15 bg-white/90 dark:bg-[#171A21]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8 min-w-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setSearchQuery("");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="font-bold text-lg tracking-tight text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Walid Sala7
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSearchQuery("");
                    }}
                    className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Controls (Desktop) */}
            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrency(currency === 'USD' ? 'EGP' : 'USD')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                {currency}
              </button>
              <button
                type="button"
                onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                {lang === 'ar' ? 'EN' : 'عربي'}
              </button>
              <button
                type="button"
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDarkMode ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </div>

            <a
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <WhatsAppIcon className="w-3.5 h-3.5" />
              <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
            </a>

            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={isAr ? 'فتح القائمة' : 'Toggle menu'}
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.nav
              initial={{ x: isAr ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: isAr ? '100%' : '-100%' }}
              transition={{ duration: 0.2 }}
              className={`absolute top-0 bottom-0 w-72 bg-white dark:bg-[#171A21] ${
                isAr ? 'right-0 border-l' : 'left-0 border-r'
              } border-slate-200 dark:border-white/10 p-5 flex flex-col justify-between`}
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
                  <span className="font-bold text-lg text-slate-900 dark:text-white">
                    Walid Sala7
                  </span>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-1">
                  {navItems.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setSearchQuery("");
                          setSidebarOpen(false);
                        }}
                        className={`w-full text-start px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-emerald-600 text-white font-semibold'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {isAr ? 'العملة' : 'Currency'}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setCurrency('USD')}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          currency === 'USD'
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        USD
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrency('EGP')}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          currency === 'EGP'
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        EGP
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {isAr ? 'اللغة' : 'Language'}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setLang('ar')}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          lang === 'ar'
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        AR
                      </button>
                      <button
                        type="button"
                        onClick={() => setLang('en')}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          lang === 'en'
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsDarkMode(!isDarkMode)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <span>{isDarkMode ? (isAr ? 'الوضع النهاري' : 'Light Mode') : (isAr ? 'الوضع الليلي' : 'Dark Mode')}</span>
                    {isDarkMode ? <Sun size={15} /> : <Moon size={15} />}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-white/10">
                <a
                  href={WHATSAPP_LINK}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>{isAr ? 'تواصل عبر واتساب' : 'WhatsApp'}</span>
                </a>
                {isAdminLoggedIn && (
                  <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="w-full py-2 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>{t.adminLogoutButton}</span>
                  </button>
                )}
              </div>
            </motion.nav>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-grow max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* TAB: HOME / STOREFRONT */}
        {activeTab === 'home' && (
          <section className="space-y-6">
            {/* Organized 3-Tab Category Bar + Search & Sort */}
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-white/10">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] w-full md:w-auto">
                  {categoryTabs.map((cat) => {
                    const active = !isSearching && homeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setHomeCategory(cat.id);
                          setSearchQuery("");
                        }}
                        className={`px-3 sm:px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5 ${
                          active
                            ? 'bg-white dark:bg-[#171A21] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span className="truncate">{cat.label}</span>
                        <span
                          className={`text-[11px] tabular-nums font-medium ${
                            active
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto md:min-w-[300px]">
                  <div className="relative flex-grow">
                    <Search
                      size={15}
                      className={`absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none`}
                    />
                    <input
                      type="text"
                      placeholder={t.searchPlaceholder}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={`w-full py-2 ${isAr ? 'pr-9 pl-8' : 'pl-9 pr-8'} rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/10 focus:border-emerald-500 outline-none text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition-colors`}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className={`absolute ${isAr ? 'left-2.5' : 'right-2.5'} top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer`}
                        aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="py-2 px-2.5 rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/10 focus:border-emerald-500 outline-none text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    aria-label={isAr ? 'ترتيب المنتجات' : 'Sort packages'}
                  >
                    <option value="featured">{isAr ? 'الترتيب المميز' : 'Featured'}</option>
                    <option value="price_asc">{isAr ? 'الأقل سعراً' : 'Low → High'}</option>
                    <option value="price_desc">{isAr ? 'الأعلى سعراً' : 'High → Low'}</option>
                  </select>
                </div>
              </div>

              {/* Active Section Header */}
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {isSearching
                    ? isAr ? 'نتائج البحث' : 'Search Results'
                    : homeCategory === 'rent'
                      ? t.rentalsTab
                      : homeCategory === 'credit'
                        ? t.creditsTab
                        : t.serverTab}
                </h1>
                <span className="text-xs font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                  {isSearching ? totalSearchMatches : activeCategoryProducts.length} {isAr ? 'باقة' : 'items'}
                </span>
              </div>
            </div>

            {/* Organized Grid */}
            {isSearching ? (
              groupedSearchResults.length === 0 ? (
                <div className="py-16 text-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#171A21] space-y-2.5">
                  <Search size={26} className="mx-auto text-slate-400" />
                  <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                    {isAr ? 'لا توجد نتائج مطابقة' : 'No matching packages'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="mt-1 inline-flex px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    {isAr ? 'مسح البحث' : 'Clear search'}
                  </button>
                </div>
              ) : (
                <div className="space-y-8">
                  {groupedSearchResults.map((group) => (
                    <div key={group.id} className="space-y-3">
                      <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-white/[0.08] pb-2">
                        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          {group.label}
                        </h2>
                        <span className="text-xs text-slate-400 tabular-nums">
                          {group.items.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                        {group.items.map((product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            lang={lang}
                            priceText={formatPrice(product.priceUsd, false, product.category === 'credit')}
                            imageSrc={getSafeProductImage(product)}
                            fallbackSrc={TOOL_PERMANENT_IMAGES[product.id] || './ws-icon.svg'}
                            onSelect={handleOpenProduct}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : activeCategoryProducts.length === 0 ? (
              <div className="py-16 text-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#171A21] space-y-2.5">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {isAr ? 'لا توجد باقات في هذا القسم حالياً' : 'No packages in this category yet'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                {activeCategoryProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    lang={lang}
                    priceText={formatPrice(product.priceUsd, false, product.category === 'credit')}
                    imageSrc={getSafeProductImage(product)}
                    fallbackSrc={TOOL_PERMANENT_IMAGES[product.id] || './ws-icon.svg'}
                    onSelect={handleOpenProduct}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB: ORDERS HISTORY */}
        {activeTab === 'orders' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 max-w-4xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5">
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
                  {isAr ? 'تتبع الطلبات' : 'Order Tracking'}
                </p>
                <h1 className=" font-semibold text-3xl text-neutral-950 dark:text-neutral-50 tracking-tight">
                  {t.ordersTab}
                </h1>
              </div>

              <div className="relative w-full sm:w-80">
                <Hash
                  size={16}
                  className={`absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-neutral-400`}
                />
                <input
                  type="text"
                  placeholder={t.searchOrdersPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full py-2.5 ${isAr ? 'pr-10 pl-4' : 'pl-10 pr-4'} rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/10 focus:border-emerald-500 outline-none font-mono text-xs text-neutral-900 dark:text-neutral-100`}
                />
              </div>
            </div>

            {orders.length === 0 ? (
              <div className="text-center py-20 bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 space-y-2">
                <Smartphone className="mx-auto text-neutral-400 mb-3" size={32} />
                <h3 className=" font-semibold text-lg text-neutral-900 dark:text-neutral-50">
                  {isAr ? 'لا توجد طلبات بعد' : 'No orders yet'}
                </h3>
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  {isAr ? 'ابدأ في طلب الخدمات وستظهر هنا' : 'Place an order and track its status here'}
                </p>
              </div>
            ) : (
              (() => {
                const cleanQuery = searchQuery.trim().replace(/^(id:?|#)\s*/i, '').trim();
                if (!cleanQuery) {
                  return (
                    <div className="text-center py-20 bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 space-y-2">
                      <Hash className="mx-auto text-emerald-500 mb-3" size={32} />
                      <h3 className=" font-semibold text-lg text-neutral-900 dark:text-neutral-50">
                        {isAr ? 'البحث برقم الطلب كاملاً' : 'Search by Full Order ID'}
                      </h3>
                      <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto">
                        {isAr
                          ? 'يرجى كتابة رقم الطلب كاملاً ليظهر طلبك وتتمكن من متابعته واستلام بياناته.'
                          : 'Enter your complete order ID above to view status and claim details.'}
                      </p>
                    </div>
                  );
                }
                const filtered = orders.filter((o) => o.id.toString() === cleanQuery);
                if (filtered.length === 0) {
                  return (
                    <div className="text-center py-20 bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 space-y-2">
                      <Search className="mx-auto text-rose-500 mb-3" size={32} />
                      <h3 className=" font-semibold text-lg text-neutral-900 dark:text-neutral-50">
                        {isAr ? 'لم يتم العثور على هذا الطلب' : 'No Order Found'}
                      </h3>
                      <p className="text-sm text-neutral-500 dark:text-neutral-400">
                        {isAr
                          ? 'يرجى التأكد من كتابة رقم الطلب بالكامل وبشكل صحيح.'
                          : 'Please check that the full order ID was entered correctly.'}
                      </p>
                    </div>
                  );
                }
                return filtered.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white dark:bg-[#171A21] p-6 rounded-xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center gap-5"
                  >
                    <div className="w-16 h-16 bg-slate-100 dark:bg-[#1E222B] rounded-xl overflow-hidden shrink-0 border border-slate-200 dark:border-white/10 flex items-center justify-center p-2">
                      <img
                        src={order.productImage && !order.productImage.includes('i.ibb.co') ? order.productImage : './ws-icon.svg'}
                        alt={order.productName}
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = './ws-icon.svg';
                        }}
                      />
                    </div>
                    <div className="flex-grow space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <span
                          className={`font-semibold ${
                            order.status === 'accepted'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : order.status === 'rejected'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {order.status === 'accepted'
                            ? t.statusAccepted
                            : order.status === 'rejected'
                              ? t.statusRejected
                              : t.statusPending}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">#{order.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(order.timestamp).toLocaleString()}</span>
                      </div>
                      <h4 className=" font-semibold text-neutral-950 dark:text-neutral-50 text-lg">
                        {order.productName}
                      </h4>
                      {(order.details.username || order.details.email || order.details.sn) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs font-mono text-neutral-600 dark:text-neutral-300">
                          {order.details.username && <span>User: {order.details.username}</span>}
                          {order.details.email && <span>Email: {order.details.email}</span>}
                          {order.details.sn && <span>SN: {order.details.sn}</span>}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-semibold text-sm tabular-nums text-neutral-950 dark:text-white px-3 py-1.5">
                        {order.totalPrice}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(order.id.toString(), order.id.toString())}
                        className="px-3 py-2 bg-slate-200/70 dark:bg-white/[0.06] hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg font-mono text-xs font-semibold cursor-pointer"
                      >
                        {copyStatus === order.id.toString() ? t.copied : isAr ? 'نسخ الكود' : 'Copy ID'}
                      </button>
                      {order.status === 'accepted' && (
                        <a
                          href={`https://wa.me/201002240615?text=${encodeURIComponent(
                            `مرحباً أستاذ وليد، تم قبول طلبي بنجاح على الموقع ✅\n🔢 رقم الطلب: #${order.id}\n📦 الخدمة: ${order.productName}\n${order.details.username ? `👤 اسم المستخدم: ${order.details.username}\n` : ''}${order.details.email ? `📧 البريد: ${order.details.email}\n` : ''}أرجو إرسال بيانات التفعيل / التسليم.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5" />
                          <span>{isAr ? 'استلام عبر واتساب' : 'Claim on WhatsApp'}</span>
                        </a>
                      )}
                    </div>
                  </div>
                ));
              })()
            )}
          </motion.div>
        )}

        {/* TAB: TECHNICAL SUPPORT */}
        {activeTab === 'support' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 max-w-4xl mx-auto">
            <div className="space-y-1 border-b border-slate-200 dark:border-white/10 pb-5">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
                {isAr ? 'خدمة العملاء' : 'Direct Channels'}
              </p>
              <h1 className=" font-semibold text-3xl text-neutral-950 dark:text-neutral-50 tracking-tight">
                {t.supportTab}
              </h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <a
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noreferrer"
                className="group p-6 bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 transition-all hover:-translate-y-0.5 space-y-4"
              >
                <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center text-[#25D366]">
                  <WhatsAppIcon className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">WhatsApp Support</p>
                  <p className="font-mono font-semibold text-base tabular-nums text-neutral-950 dark:text-neutral-50 group-hover:text-emerald-600 dark:group-hover:text-emerald-500 transition-colors">
                    {VODAFONE_NUMBER}
                  </p>
                </div>
              </a>

              <a
                href="https://www.facebook.com/Walidsalah0100"
                target="_blank"
                rel="noreferrer"
                className="group p-6 bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 transition-all hover:-translate-y-0.5 space-y-4"
              >
                <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <Facebook size={22} />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Facebook</p>
                  <p className=" font-semibold text-base text-neutral-950 dark:text-neutral-50 group-hover:text-emerald-600 dark:group-hover:text-emerald-500 transition-colors">
                    Walid Salah
                  </p>
                </div>
              </a>

              <a
                href="https://www.instagram.com/waleed_salah_00/"
                target="_blank"
                rel="noreferrer"
                className="group p-6 bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 hover:border-emerald-500 transition-all hover:-translate-y-0.5 space-y-4"
              >
                <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center text-rose-500">
                  <Instagram size={22} />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Instagram</p>
                  <p className="font-mono font-semibold text-base text-neutral-950 dark:text-neutral-50 group-hover:text-emerald-600 dark:group-hover:text-emerald-500 transition-colors">
                    @waleed_salah_00
                  </p>
                </div>
              </a>
            </div>

            <div className="bg-white dark:bg-[#171A21] p-8 rounded-xl border border-slate-200 dark:border-white/10 space-y-4">
              <div className="flex items-center gap-3">
                <Wallet size={20} className="text-emerald-500" />
                <h2 className=" font-semibold text-lg text-neutral-950 dark:text-neutral-50">
                  {t.paymentTitle}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-white/10 text-sm">
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">{t.vodafone}</p>
                  <p className="font-mono font-semibold tabular-nums mt-0.5">{VODAFONE_NUMBER}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">{t.instapay}</p>
                  <p className="font-mono font-semibold tabular-nums mt-0.5">{INSTAPAY_NUMBER}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">{t.binance}</p>
                  <p className="font-mono font-semibold tabular-nums mt-0.5">{BINANCE_ID}</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB: ADMIN PANEL */}
        {activeTab === 'admin' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
            {!isAdminLoggedIn ? (
              <div className="max-w-md mx-auto bg-white dark:bg-[#171A21] p-8 rounded-xl border border-slate-200 dark:border-white/10 text-center space-y-6">
                <div className="w-14 h-14 bg-slate-100 dark:bg-white/[0.06] rounded-xl flex items-center justify-center mx-auto text-emerald-500">
                  <Lock size={24} />
                </div>
                <h2 className="text-xl font-semibold ">
                  {adminNeedsSetup
                    ? isAr ? 'إنشاء كلمة مرور لوحة الإدارة' : 'Set Admin Password'
                    : t.adminLoginTitle}
                </h2>
                {adminNeedsSetup && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isAr
                      ? 'إعداد أول مرة: اختر كلمة مرور (6 أحرف على الأقل) لتأمين لوحة الإدارة وإعدادات الـ API.'
                      : 'First-time setup: choose a password (min 6 chars) to protect Admin and API settings.'}
                  </p>
                )}
                <form onSubmit={handleAdminLogin} className="space-y-4">
                  <div className="relative">
                    <input
                      type={showAdminPassword ? "text" : "password"}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder={adminNeedsSetup ? (isAr ? 'كلمة مرور جديدة...' : 'New password...') : t.adminPasswordPlaceholder}
                      className={`w-full px-4 py-3 bg-slate-50 dark:bg-[#0F1115] rounded-lg border border-slate-200 dark:border-white/10 text-center font-semibold outline-none focus:border-emerald-500 text-neutral-900 dark:text-white ${isAr ? 'pl-11' : 'pr-11'}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                      className={`absolute ${isAr ? 'left-3.5' : 'right-3.5'} top-1/2 -translate-y-1/2 text-neutral-400 hover:text-emerald-500 transition-colors cursor-pointer`}
                      title={showAdminPassword ? "Hide" : "Show"}
                    >
                      {showAdminPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {adminLoginError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{adminLoginError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={adminAuthBusy}
                    className="w-full py-3 bg-neutral-950 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 rounded-lg font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {adminAuthBusy ? '...' : adminNeedsSetup ? (isAr ? 'حفظ والدخول' : 'Save & Login') : t.adminLoginButton}
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5">
                  <div className="flex items-center gap-3">
                    <Unlock className="text-emerald-500" size={22} />
                    <div>
                      <h2 className="text-2xl font-semibold ">{t.adminPanelTitle}</h2>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {isAr ? 'تم التحقق من الجلسة' : 'Session Authenticated'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <div className="flex p-1 rounded-lg bg-slate-200/70 dark:bg-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => setAdminTab('tools')}
                        className={`px-3.5 py-1.5 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                          adminTab === 'tools'
                            ? 'bg-white dark:bg-[#1E222B] text-neutral-950 dark:text-white shadow-xs'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {t.adminManageProducts}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminTab('orders')}
                        className={`px-3.5 py-1.5 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                          adminTab === 'orders'
                            ? 'bg-white dark:bg-[#1E222B] text-neutral-950 dark:text-white shadow-xs'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {t.adminManageOrders} ({orders.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminTab('api')}
                        className={`px-3.5 py-1.5 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                          adminTab === 'api'
                            ? 'bg-white dark:bg-[#1E222B] text-neutral-950 dark:text-white shadow-xs'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        GSM API
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleAdminLogout}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut size={14} />
                      <span>{t.adminLogoutButton}</span>
                    </button>
                  </div>
                </div>

                {/* ADMIN VIEW: TOOLS MANAGER */}
                {adminTab === 'tools' && (
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="relative flex-grow max-w-sm">
                        <Search size={15} className={`absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-neutral-400`} />
                        <input
                          type="text"
                          placeholder={t.searchPlaceholder}
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className={`w-full py-2.5 ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'} rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/10 text-xs outline-none focus:border-emerald-500`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={openAddProduct}
                        className="px-4 py-2.5 bg-neutral-950 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 rounded-lg font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                      >
                        <Plus size={15} />
                        <span>{t.adminAddProduct}</span>
                      </button>
                    </div>

                    <div className="bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden divide-y divide-[#E5E2DB] dark:divide-white/[0.08]">
                      {products
                        .filter((p) => {
                          const q = searchQuery.toLowerCase();
                          return p.name.toLowerCase().includes(q) || (p.nameEn || '').toLowerCase().includes(q);
                        })
                        .sort((a, b) => b.id - a.id)
                        .map((product) => (
                          <div key={product.id} className="p-4 flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-10 bg-slate-100 dark:bg-[#1E222B] rounded-lg overflow-hidden shrink-0 border border-slate-200 dark:border-white/10 flex items-center justify-center p-1">
                                <img
                                  src={getSafeProductImage(product)}
                                  alt=""
                                  className="w-full h-full object-contain"
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = TOOL_PERMANENT_IMAGES[product.id] || './ws-icon.svg';
                                  }}
                                />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100 truncate">
                                  {product.name}
                                </h4>
                                <div className="flex items-center gap-2 mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                                  <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                                    ${product.priceUsd}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{product.category}</span>
                                  {product.duration && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{product.duration}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleProductAvailability(product.id, product.isAvailable)}
                                className={`px-3 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                  product.isAvailable !== false
                                    ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                                    : 'border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                                }`}
                              >
                                {product.isAvailable !== false
                                  ? isAr ? 'متاحة' : 'Available'
                                  : isAr ? 'غير متاحة' : 'Unavailable'}
                              </button>

                              <button
                                type="button"
                                onClick={() => openEditProduct(product)}
                                className="p-2 text-neutral-400 hover:text-emerald-500 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                                title={t.adminEditProduct}
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(product.id)}
                                className="p-2 text-neutral-400 hover:text-rose-500 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                                title={t.adminDeleteProduct}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* ADMIN VIEW: ORDERS MANAGER */}
                {adminTab === 'orders' && (
                  <div className="space-y-6">
                    {orders.length === 0 ? (
                      <div className="text-center py-14 bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10">
                        <p className="text-neutral-500 dark:text-neutral-400 text-sm">
                          {isAr ? 'لا توجد طلبات مسجلة حالياً.' : 'No orders found yet.'}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-white dark:bg-[#171A21] rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden divide-y divide-[#E5E2DB] dark:divide-white/[0.08]">
                        {orders.map((order) => (
                          <div key={order.id} className="p-5 space-y-4">
                            <div className="flex justify-between items-start gap-4 flex-wrap">
                              <div className="flex gap-3 items-center">
                                <div className="w-12 h-10 bg-slate-100 dark:bg-[#1E222B] rounded-lg overflow-hidden shrink-0 border border-slate-200 dark:border-white/10 flex items-center justify-center p-1">
                                  <img
                                    src={order.productImage && !order.productImage.includes('i.ibb.co') ? order.productImage : './ws-icon.svg'}
                                    alt=""
                                    className="w-full h-full object-contain"
                                    onError={(e) => {
                                      e.currentTarget.onerror = null;
                                      e.currentTarget.src = './ws-icon.svg';
                                    }}
                                  />
                                </div>
                                <div>
                                  <h4 className="font-semibold text-sm text-neutral-950 dark:text-neutral-50">
                                    {order.productName}
                                  </h4>
                                  <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                                    {order.paymentType} · #{order.id}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0 text-xs">
                                <span
                                  className={`font-semibold ${
                                    order.status === 'accepted'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : order.status === 'rejected'
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : 'text-emerald-600 dark:text-emerald-400'
                                  }`}
                                >
                                  {order.status === 'accepted'
                                    ? t.statusAccepted
                                    : order.status === 'rejected'
                                      ? t.statusRejected
                                      : t.statusPending}
                                </span>
                                <span aria-hidden="true" className="text-neutral-300 dark:text-white/20">·</span>
                                <span className="font-mono font-semibold tabular-nums text-neutral-950 dark:text-white">
                                  {order.totalPrice}
                                </span>
                              </div>
                            </div>

                            <div className="p-3.5 bg-slate-50 dark:bg-[#0F1115] rounded-lg space-y-1 text-xs text-neutral-600 dark:text-neutral-300 font-mono">
                              {order.details.sn && <p>SN: {order.details.sn}</p>}
                              {order.details.username && <p>Username: {order.details.username}</p>}
                              {order.details.email && <p>Email: {order.details.email}</p>}
                              {order.details.whatsappNumber && <p>WhatsApp: {order.details.whatsappNumber}</p>}
                              {order.details.size && <p>Size: {order.details.size}</p>}
                              {order.details.remoteTool && (
                                <p>
                                  Remote: {order.details.remoteTool.toUpperCase()} ({order.details.ultraId || order.details.anyDeskId})
                                </p>
                              )}
                            </div>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleToggleOrder(order.id, 'accepted')}
                                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                              >
                                {isAr ? 'قبول الطلب' : 'Accept Order'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleOrder(order.id, 'rejected')}
                                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                              >
                                {isAr ? 'رفض الطلب' : 'Reject Order'}
                              </button>
                            </div>

                            {order.apiServiceId && (
                              <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-mono text-slate-500 dark:text-slate-400">
                                    GSM API #{order.apiServiceId}
                                    {order.apiReferenceId ? ` · Ref: ${order.apiReferenceId}` : ''}
                                    {order.apiStatus ? ` · ${order.apiStatus}` : ''}
                                  </span>
                                  {!order.apiReferenceId ? (
                                    <button
                                      type="button"
                                      disabled={apiOrderBusyId === order.id}
                                      onClick={() => handleSendOrderToGsmApi(order)}
                                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      {apiOrderBusyId === order.id
                                        ? '...'
                                        : isAr ? 'إرسال لـ GSM Manager' : 'Send to GSM API'}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={apiOrderBusyId === order.id}
                                      onClick={() => handleCheckOrderGsmStatus(order)}
                                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/20 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      {apiOrderBusyId === order.id
                                        ? '...'
                                        : isAr ? 'تحديث حالة API' : 'Check API Status'}
                                    </button>
                                  )}
                                </div>
                                {order.apiReply && (
                                  <p className="font-mono text-[11px] p-2 rounded bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                    {order.apiReply}
                                  </p>
                                )}
                                {apiOrderMsg?.id === order.id && (
                                  <p
                                    className={`text-[11px] font-medium ${
                                      apiOrderMsg.isError
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : 'text-emerald-600 dark:text-emerald-400'
                                    }`}
                                  >
                                    {apiOrderMsg.text}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ADMIN VIEW: GSM MANAGER API */}
                {adminTab === 'api' && (
                  <GsmApiPanel
                    lang={lang}
                    adminToken={adminToken}
                    settings={gsmSettings}
                    products={products}
                    onSaveSettings={saveGsmSettingsToDb}
                    onImportService={handleImportGsmService}
                    onEditExistingProduct={openEditProduct}
                  />
                )}
              </div>
            )}
          </motion.div>
        )}
      </main>

      {/* Simple Footer */}
      <footer className="border-t border-slate-200 dark:border-white/10 mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900 dark:text-white">Walid Sala7</span>
            <span aria-hidden="true">·</span>
            <span>{isAr ? 'فودافون كاش · إنستا باي · بينانس' : 'Vodafone Cash · InstaPay · Binance'}</span>
          </div>
          <span>{t.rights}</span>
        </div>
      </footer>

      {/* CHECKOUT POPUP MODAL */}
      <AnimatePresence>
        {selectedProduct && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white dark:bg-[#171A21] rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-white/10"
            >
              <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex justify-between items-center bg-white dark:bg-[#171A21] sticky top-0 z-20">
                <h3 className=" font-semibold text-neutral-950 dark:text-neutral-50 text-base">
                  {t.selectPayment}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="p-2 hover:bg-neutral-100 dark:hover:bg-white/10 rounded-lg text-neutral-500 hover:text-neutral-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-grow overflow-y-auto p-6 space-y-6">
                {orderSuccess ? (
                  <div className="text-center py-6 space-y-6">
                    {orderStatus === "pending" ? (
                      <div className="space-y-4">
                        <div className="w-24 h-24 bg-slate-100 dark:bg-white/[0.06] text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/40">
                          <span className="text-xl font-mono font-semibold tabular-nums">
                            {Math.floor(timer / 60)}:{(timer % 60).toString().padStart(2, '0')}
                          </span>
                        </div>
                        <h3 className=" font-semibold text-xl">{t.statusPending}</h3>
                        <div className="bg-slate-50 dark:bg-[#0F1115] p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-2">
                          <p className="text-xs text-neutral-500 dark:text-neutral-400">{t.orderCodeLabel}</p>
                          <span className="text-2xl font-semibold font-mono tabular-nums block text-neutral-950 dark:text-white">
                            {orderId}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(orderId?.toString() || "", 'order_code')}
                            className="mt-2 px-4 py-1.5 bg-white dark:bg-[#1E222B] text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-white/10 hover:border-emerald-500 rounded-lg font-semibold text-xs cursor-pointer"
                          >
                            {copyStatus === 'order_code' ? t.copied : t.copyCode}
                          </button>
                        </div>
                        <p className="text-neutral-500 dark:text-neutral-400 text-xs leading-relaxed max-w-[300px] mx-auto">
                          {timer === 0
                            ? isAr
                              ? 'لا يزال طلبك قيد المراجعة — ابقَ هنا وسيتم تحديث الحالة تلقائياً فور الرد من تيليجرام، أو تابع لاحقاً من صفحة طلباتي برقم الطلب.'
                              : 'Your order is still under review — status will update here automatically as soon as admin responds on Telegram, or check Orders later using your Order ID.'
                            : t.waitOwner}
                        </p>
                      </div>
                    ) : orderStatus === "accepted" ? (
                      <div className="space-y-4 text-start" dir={isAr ? 'rtl' : 'ltr'}>
                        <div className="text-center space-y-2">
                          <div className="w-16 h-16 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
                            <CheckCircle2 size={32} />
                          </div>
                          <h3 className=" font-semibold text-xl text-emerald-600 dark:text-emerald-400">
                            {isAr ? 'تم قبول وتأكيد طلبك بنجاح' : 'Order Confirmed'}
                          </h3>
                          <p className="text-neutral-500 dark:text-neutral-400 text-xs max-w-sm mx-auto leading-relaxed">
                            {isAr
                              ? 'تم تأكيد عملية الدفع واعتماد طلبك من الإدارة. بيانات طلبك جاهزة أدناه ويمكنك استلام التفعيل فوراً.'
                              : 'Payment verified and your order is confirmed. Your activation summary is ready below.'}
                          </p>
                        </div>

                        <div className="bg-slate-50 dark:bg-[#0F1115] p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3.5">
                          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
                            <div>
                              <span className="text-xs text-neutral-500 dark:text-neutral-400 block">
                                {isAr ? 'كود الطلب' : 'Order ID'}
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-lg text-neutral-950 dark:text-white">
                                #{orderId}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopy(orderId?.toString() || "", 'order_code_accepted')}
                              className="px-3 py-1.5 bg-white dark:bg-[#1E222B] text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-white/10 hover:border-emerald-500 rounded-lg font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check size={12} />
                              <span>{copyStatus === 'order_code_accepted' ? t.copied : t.copyCode}</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-white dark:bg-[#1E222B] rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 p-1.5 shrink-0 flex items-center justify-center">
                              <img
                                src={getSafeProductImage(selectedProduct)}
                                alt=""
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-grow">
                              <h4 className="font-semibold text-sm text-neutral-950 dark:text-white truncate">
                                {!isAr && selectedProduct.nameEn ? selectedProduct.nameEn : selectedProduct.name}
                              </h4>
                              <p className="font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                                {formatPrice(
                                  selectedProduct.sizeOptions && selectedSize && selectedProduct.sizePrices?.[selectedSize]
                                    ? selectedProduct.sizePrices[selectedSize]
                                    : selectedProduct.priceUsd,
                                  true,
                                  selectedProduct.category !== 'rent'
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="bg-white dark:bg-[#171A21] p-3 rounded-lg border border-slate-200 dark:border-white/10 space-y-1.5 text-xs text-neutral-700 dark:text-neutral-200">
                            {username && (
                              <div className="flex justify-between items-center py-0.5">
                                <span className="text-neutral-500">{isAr ? 'اسم المستخدم:' : 'Username:'}</span>
                                <span className="font-mono font-semibold">{username}</span>
                              </div>
                            )}
                            {email && (
                              <div className="flex justify-between items-center py-0.5">
                                <span className="text-neutral-500">{isAr ? 'البريد الإلكتروني:' : 'Email:'}</span>
                                <span className="font-mono font-semibold">{email}</span>
                              </div>
                            )}
                            {sn && (
                              <div className="flex justify-between items-center py-0.5">
                                <span className="text-neutral-500">{isAr ? 'السيريال:' : 'SN:'}</span>
                                <span className="font-mono font-semibold">{sn}</span>
                              </div>
                            )}
                            {selectedProduct.category === 'rent' && (
                              <p className="text-emerald-600 dark:text-emerald-400 font-medium pt-1">
                                {isAr
                                  ? `سيتم الدخول عبر ${remoteTool === 'ultra' ? 'UltraViewer' : 'AnyDesk'} والبدء على جهازك.`
                                  : `Technician will connect via ${remoteTool === 'ultra' ? 'UltraViewer' : 'AnyDesk'} shortly.`}
                              </p>
                            )}
                            {selectedProduct.category === 'server' && (
                              <p className="text-emerald-600 dark:text-emerald-400 font-medium pt-1">
                                {isAr
                                  ? `جاري تفعيل الباقة لحسابك. مدة التسليم: ${selectedProduct.duration || '1-6 ساعات'}.`
                                  : `Activation in progress. Delivery: ${selectedProduct.duration || '1-6 Hours'}.`}
                              </p>
                            )}
                          </div>

                          {selectedProduct.downloadLink && (
                            <a
                              href={selectedProduct.downloadLink}
                              target="_blank"
                              rel="noreferrer"
                              className="w-full py-2.5 bg-neutral-900 dark:bg-white/10 hover:bg-neutral-800 text-white rounded-lg font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
                            >
                              <Download size={14} />
                              <span>{isAr ? 'تحميل برنامج الأداة المباشر' : 'Download Tool Software'}</span>
                            </a>
                          )}
                        </div>

                        <a
                          href={`https://wa.me/201002240615?text=${encodeURIComponent(
                            `مرحباً أستاذ وليد، تم قبول طلبي بنجاح على الموقع ✅\n🔢 رقم الطلب: #${orderId}\n📦 الخدمة: ${selectedProduct.name}\n${username ? `👤 اسم المستخدم: ${username}\n` : ''}${email ? `📧 البريد: ${email}\n` : ''}${sn ? `🆔 SN: ${sn}\n` : ''}أرجو إرسال بيانات التفعيل / التسليم.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
                        >
                          <WhatsAppIcon className="w-4 h-4" />
                          <span>{isAr ? 'استلام بيانات التفعيل عبر واتساب فوراً' : 'Claim Activation Details via WhatsApp'}</span>
                        </a>

                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProduct(null);
                              setActiveTab('orders');
                              setSearchQuery(orderId ? orderId.toString() : '');
                            }}
                            className="flex-1 py-2.5 bg-slate-200/70 dark:bg-white/[0.06] text-neutral-800 dark:text-neutral-200 rounded-lg font-semibold text-xs cursor-pointer"
                          >
                            {isAr ? 'عرض في سجل الطلبات' : 'View in Orders'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(null)}
                            className="flex-1 py-2.5 bg-neutral-950 dark:bg-emerald-600 text-white dark:text-slate-950 rounded-lg font-semibold text-xs cursor-pointer"
                          >
                            {t.close}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <XCircle className="mx-auto text-rose-500" size={48} />
                        <h3 className=" font-semibold text-xl">{t.rejected}</h3>
                        <p className="text-neutral-500 dark:text-neutral-400 text-xs">{t.rejectedMsg}</p>
                        <button
                          type="button"
                          onClick={() => setOrderSuccess(false)}
                          className="w-full py-3 bg-slate-200/70 dark:bg-white/[0.06] rounded-lg font-semibold text-sm cursor-pointer"
                        >
                          {t.backToStore}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Summary */}
                    <div className="bg-slate-50 dark:bg-[#0F1115] p-4 rounded-xl border border-slate-200 dark:border-white/10 flex items-center gap-4">
                      <div className="w-14 h-14 bg-white dark:bg-[#1E222B] rounded-lg flex items-center justify-center border border-slate-200 dark:border-white/10 shrink-0 overflow-hidden p-2">
                        <img
                          src={getSafeProductImage(selectedProduct)}
                          className="w-full h-full object-contain"
                          alt=""
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = TOOL_PERMANENT_IMAGES[selectedProduct.id] || './ws-icon.svg';
                          }}
                        />
                      </div>
                      <div className="flex-grow min-w-0">
                        <h4 className=" font-semibold text-sm text-neutral-950 dark:text-neutral-50 truncate">
                          {!isAr && selectedProduct.nameEn ? selectedProduct.nameEn : selectedProduct.name}
                        </h4>
                        <span className="font-mono font-semibold text-sm tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                          {formatPrice(
                            selectedProduct.sizeOptions && selectedSize && selectedProduct.sizePrices?.[selectedSize]
                              ? selectedProduct.sizePrices[selectedSize]
                              : selectedProduct.priceUsd,
                            true,
                            selectedProduct.category !== 'rent'
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Step 2: Configuration inputs */}
                    <div className="space-y-4">
                      {selectedProduct.sizeOptions && (
                        <div className="space-y-2">
                          <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                            {isAr ? 'اختر الحجم:' : 'Select Size:'}
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            {selectedProduct.sizeOptions.map((option) => (
                              <button
                                key={option}
                                type="button"
                                onClick={() => setSelectedSize(option)}
                                className={`p-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                  selectedSize === option
                                    ? 'border-emerald-500 bg-emerald-600/10 text-emerald-600 dark:text-white'
                                    : 'border-slate-200 dark:border-white/10 text-neutral-600 dark:text-neutral-300'
                                }`}
                              >
                                {option}
                              </button>
                            ))}
                          </div>
                          <div className="pt-2">
                            <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block mb-1">
                              {isAr ? 'رابط الملف:' : 'File Link:'}
                            </label>
                            <input
                              type="text"
                              value={downloadLink}
                              onChange={(e) => setDownloadLink(e.target.value)}
                              placeholder="https://halabtech.com/..."
                              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {!isProductFixedSingleOrder(selectedProduct) && selectedProduct.category !== 'rent' && (
                        <div>
                          <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block mb-1">
                            {t.quantityLabel}
                          </label>
                          <input
                            type="number"
                            value={quantity}
                            onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 focus:border-emerald-500 outline-none font-mono font-semibold text-center tabular-nums"
                          />
                        </div>
                      )}

                      {selectedProduct.category === 'rent' && (
                        <div className="space-y-3">
                          <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block">
                            {t.remoteMethod}
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setRemoteTool('ultra')}
                              className={`py-2.5 rounded-lg font-semibold text-xs border transition-colors cursor-pointer ${
                                remoteTool === 'ultra'
                                  ? 'border-emerald-500 bg-emerald-600/10 text-emerald-600 dark:text-white'
                                  : 'border-slate-200 dark:border-white/10 text-neutral-600 dark:text-neutral-300'
                              }`}
                            >
                              UltraViewer
                            </button>
                            <button
                              type="button"
                              onClick={() => setRemoteTool('anydesk')}
                              className={`py-2.5 rounded-lg font-semibold text-xs border transition-colors cursor-pointer ${
                                remoteTool === 'anydesk'
                                  ? 'border-emerald-500 bg-emerald-600/10 text-emerald-600 dark:text-white'
                                  : 'border-slate-200 dark:border-white/10 text-neutral-600 dark:text-neutral-300'
                              }`}
                            >
                              AnyDesk
                            </button>
                          </div>
                          {remoteTool === 'ultra' ? (
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder={t.ultraId}
                                value={ultraId}
                                onChange={(e) => setUltraId(e.target.value)}
                                className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 outline-none font-mono"
                              />
                              <input
                                type="text"
                                placeholder={t.ultraPass}
                                value={ultraPass}
                                onChange={(e) => setUltraPass(e.target.value)}
                                className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 outline-none font-mono"
                              />
                            </div>
                          ) : (
                            <input
                              type="text"
                              placeholder={t.anyDeskId}
                              value={anyDeskId}
                              onChange={(e) => setAnyDeskId(e.target.value)}
                              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 outline-none font-mono"
                            />
                          )}
                        </div>
                      )}

                      {selectedProduct.requiresSN && (
                        <div>
                          <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block mb-1">
                            {t.snLabel}
                          </label>
                          <input
                            type="text"
                            placeholder="Serial Number (SN)"
                            value={sn}
                            onChange={(e) => setSn(e.target.value)}
                            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 outline-none font-mono"
                          />
                        </div>
                      )}

                      {selectedProduct.requiresUsername && (
                        <div>
                          <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block mb-1">
                            {isAr ? 'اسم المستخدم (Enter Username)' : 'Enter Username'}
                          </label>
                          <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Username"
                            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 outline-none font-mono"
                          />
                        </div>
                      )}

                      {(selectedProduct.requiresEmail || selectedProduct.category === 'credit') && (
                        <div>
                          <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block mb-1">
                            {isAr ? 'البريد الإلكتروني (Enter Email)' : 'Enter Email'}
                          </label>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Enter Email"
                            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 outline-none font-mono"
                          />
                        </div>
                      )}

                      {selectedProduct.category === 'server' && (
                        <div>
                          <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block mb-1">
                            {t.whatsappNumberLabel}{' '}
                            {selectedProduct.requiresEmail && (
                              <span className="opacity-70">({isAr ? 'اختياري' : 'Optional'})</span>
                            )}
                          </label>
                          <input
                            type="text"
                            value={whatsappNumber}
                            onChange={(e) => setWhatsappNumber(e.target.value)}
                            placeholder="01xxxxxxxxx"
                            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 outline-none font-mono"
                          />
                        </div>
                      )}
                    </div>

                    {/* Step 3: Payment */}
                    <div className="space-y-3">
                      <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block">
                        {t.paymentMethod}
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['vodafone', 'instapay', 'binance'] as const).map((pt) => (
                          <button
                            key={pt}
                            type="button"
                            onClick={() => setPaymentType(pt)}
                            className={`p-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              paymentType === pt
                                ? 'border-emerald-500 bg-emerald-600/10 text-emerald-600 dark:text-white'
                                : 'border-slate-200 dark:border-white/10 text-neutral-600 dark:text-neutral-300'
                            }`}
                          >
                            {pt === 'vodafone' ? (isAr ? 'فودافون' : 'Vodafone') : pt === 'instapay' ? 'InstaPay' : 'Binance'}
                          </button>
                        ))}
                      </div>

                      <div className="p-4 bg-slate-50 dark:bg-[#0F1115] rounded-xl border border-slate-200 dark:border-white/10 text-xs space-y-3">
                        {paymentType === 'vodafone' && (
                          <div className="text-center space-y-1.5">
                            <p className="text-neutral-500 dark:text-neutral-400">{t.vodafoneNumberLabel}</p>
                            <span className="text-xl font-mono font-semibold tabular-nums text-emerald-600 dark:text-white block">
                              {VODAFONE_NUMBER}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(VODAFONE_NUMBER, 'cp_v')}
                              className="px-3 py-1 bg-white dark:bg-[#1E222B] border border-slate-200 dark:border-white/10 rounded-md font-semibold text-xs cursor-pointer"
                            >
                              {copyStatus === 'cp_v' ? t.copied : t.copy}
                            </button>
                            <p className="text-[11px] text-neutral-500">{t.instructionVodafone}</p>
                          </div>
                        )}
                        {paymentType === 'instapay' && (
                          <div className="text-center space-y-1.5">
                            <p className="text-neutral-500 dark:text-neutral-400">InstaPay Address / Number</p>
                            <span className="text-xl font-mono font-semibold tabular-nums text-emerald-600 dark:text-white block">
                              {INSTAPAY_NUMBER}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(INSTAPAY_NUMBER, 'cp_i')}
                              className="px-3 py-1 bg-white dark:bg-[#1E222B] border border-slate-200 dark:border-white/10 rounded-md font-semibold text-xs cursor-pointer"
                            >
                              {copyStatus === 'cp_i' ? t.copied : t.copy}
                            </button>
                            <p className="text-[11px] text-neutral-500">{t.instructionInstapay}</p>
                          </div>
                        )}
                        {paymentType === 'binance' && (
                          <div className="text-center space-y-1.5">
                            <p className="text-neutral-500 dark:text-neutral-400">{t.binanceIdLabel}</p>
                            <span className="text-xl font-mono font-semibold tabular-nums text-emerald-600 dark:text-white block">
                              {BINANCE_ID}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(BINANCE_ID, 'cp_b')}
                              className="px-3 py-1 bg-white dark:bg-[#1E222B] border border-slate-200 dark:border-white/10 rounded-md font-semibold text-xs cursor-pointer"
                            >
                              {copyStatus === 'cp_b' ? t.copied : t.copy}
                            </button>
                            <p className="text-[11px] text-neutral-500">{t.instructionBinance}</p>
                          </div>
                        )}

                        <input
                          type="text"
                          value={paymentType === 'binance' ? binanceTx : senderPhone}
                          onChange={(e) =>
                            paymentType === 'binance' ? setBinanceTx(e.target.value) : setSenderPhone(e.target.value)
                          }
                          placeholder={paymentType === 'binance' ? t.binanceTxPlaceholder : t.senderPhonePlaceholder}
                          className="w-full p-3 bg-white dark:bg-[#1E222B] border border-slate-200 dark:border-white/10 rounded-lg text-xs font-mono outline-none text-center focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleFinalOrder}
                      disabled={!isFormValid()}
                      className={`w-full py-3.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                        isFormValid()
                          ? 'bg-neutral-950 dark:bg-emerald-600 text-white dark:text-slate-950 hover:bg-neutral-800 dark:hover:bg-emerald-400 cursor-pointer'
                          : 'bg-slate-200/70 dark:bg-white/[0.06] text-neutral-400 dark:text-neutral-600 cursor-not-allowed'
                      }`}
                    >
                      <span>{t.confirmOrder}</span>
                      <SubmitArrow size={17} />
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADMIN POPUP: ADD / EDIT PRODUCT */}
      <AnimatePresence>
        {(isAddingProduct || editingProduct) && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white dark:bg-[#171A21] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200 dark:border-white/10"
            >
              <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex justify-between items-center">
                <h3 className=" font-semibold text-neutral-950 dark:text-neutral-50 text-base">
                  {editingProduct ? t.adminEditProduct : t.adminAddProduct}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingProduct(false);
                    setEditingProduct(null);
                  }}
                  className="p-1.5 hover:bg-neutral-100 dark:hover:bg-white/10 rounded-lg cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveProductForm} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
                <div>
                  <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                    {t.adminProductNameAr} *
                  </label>
                  <input
                    type="text"
                    required
                    value={formNameAr}
                    onChange={(e) => setFormNameAr(e.target.value)}
                    className="w-full p-3 bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 rounded-lg outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                    {t.adminProductNameEn}
                  </label>
                  <input
                    type="text"
                    value={formNameEn}
                    onChange={(e) => setFormNameEn(e.target.value)}
                    className="w-full p-3 bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 rounded-lg outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                      {t.adminProductPrice} *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formPrice}
                      onChange={(e) => setFormPrice(Number(e.target.value) || 0)}
                      className="w-full p-3 bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 rounded-lg font-mono outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                      {t.adminProductDuration}
                    </label>
                    <input
                      type="text"
                      value={formDuration}
                      onChange={(e) => setFormDuration(e.target.value)}
                      placeholder="6 hours"
                      className="w-full p-3 bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 rounded-lg outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                    {t.adminProductImage} *
                  </label>
                  <input
                    type="text"
                    required
                    value={formImage}
                    onChange={(e) => setFormImage(e.target.value)}
                    className="w-full p-3 bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 rounded-lg outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                    {t.adminProductCategory}
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as any)}
                    className="w-full p-3 bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 rounded-lg outline-none focus:border-emerald-500"
                  >
                    <option value="rent">{t.rentalsTab}</option>
                    <option value="credit">{t.creditsTab}</option>
                    <option value="server">{t.serverTab}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                    Tooltip / Description
                  </label>
                  <textarea
                    value={formTooltip}
                    onChange={(e) => setFormTooltip(e.target.value)}
                    className="w-full p-3 bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10 rounded-lg h-16 resize-none outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200 dark:border-white/10">
                  <div>
                    <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                      {isAr ? 'رقم خدمة GSM API (اختياري)' : 'GSM API Service ID (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={formApiServiceId}
                      onChange={(e) => setFormApiServiceId(e.target.value)}
                      placeholder="123"
                      className="w-full p-2.5 bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/10 rounded-lg font-mono outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-500 dark:text-neutral-400 font-medium mb-1">
                      {isAr ? 'نوع خدمة API' : 'API Service Type'}
                    </label>
                    <select
                      value={formApiServiceType}
                      onChange={(e) => setFormApiServiceType(e.target.value as 'IMEI' | 'SERVER' | 'REMOTE')}
                      className="w-full p-2.5 bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/10 rounded-lg outline-none focus:border-emerald-500"
                    >
                      <option value="SERVER">SERVER</option>
                      <option value="IMEI">IMEI</option>
                      <option value="REMOTE">REMOTE</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  {[
                    { label: t.adminProductAvailable, checked: formIsAvailable, onChange: setFormIsAvailable },
                    { label: 'Requires SN (Serial Number)', checked: formRequiresSN, onChange: setFormRequiresSN },
                    { label: isAr ? 'طلب اسم المستخدم (Username)' : 'Requires Username', checked: formRequiresUsername, onChange: setFormRequiresUsername },
                    { label: isAr ? 'طلب البريد الإلكتروني (Email)' : 'Requires Email', checked: formRequiresEmail, onChange: setFormRequiresEmail },
                    { label: isAr ? 'إخفاء حقل الكمية (طلب فردي ثابت)' : 'Hide Quantity Field (Fixed Single Order)', checked: formHideQuantity, onChange: setFormHideQuantity },
                  ].map((toggle) => (
                    <label
                      key={toggle.label}
                      className="flex justify-between items-center p-3 bg-slate-50 dark:bg-[#0F1115] rounded-lg border border-slate-200 dark:border-white/10 cursor-pointer"
                    >
                      <span className="font-medium text-neutral-600 dark:text-neutral-300">{toggle.label}</span>
                      <input
                        type="checkbox"
                        checked={toggle.checked}
                        onChange={(e) => toggle.onChange(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingProduct(false);
                      setEditingProduct(null);
                    }}
                    className="flex-1 py-3 bg-slate-200/70 dark:bg-white/[0.06] text-neutral-700 dark:text-neutral-200 rounded-lg font-semibold cursor-pointer"
                  >
                    {t.adminCancelButton}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-neutral-950 dark:bg-emerald-600 text-white dark:text-slate-950 rounded-lg font-semibold cursor-pointer"
                  >
                    {t.adminSaveButton}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
