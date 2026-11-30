import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import LayoutShell from './components/LayoutShell';
import DashboardView from './components/DashboardView';
import SalePosView from './components/SalePosView';
import { BuyView, StockView, EditMedView, ExpiryView } from './components/InventoryViews';
import { ReceiptView, TodayReportView, ReportsCenterView } from './components/ReportsViews';
import SuppliersView from './components/SuppliersView';
import ReceiptModal from './components/ReceiptModal';
import AuthView from './components/AuthView';
import SettingsModal from './components/SettingsModal';
import { ERR_MAP } from './utils/format';

const TOKEN_KEY = 'pharmacy_auth_token';

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('pharmacy_lang') || 'bn');
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  const [view, setView] = useState('home');
  const [stockFilter, setStockFilter] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState('all');
  const [cfg, setCfg] = useState({ ShopName: 'হলিস্টিক হারবাল মেডিকেল সেন্টার' });
  const [googleClientId, setGoogleClientId] = useState('');
  const [toastMsg, setToastMsg] = useState(null);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [modalReceipt, setModalReceipt] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editMedId, setEditMedId] = useState(null);
  const [alertSummary, setAlertSummary] = useState({ lowStockCount: 0, expiringCount: 0 });

  const t = useCallback((bn, en) => (lang === 'bn' ? bn : en), [lang]);

  const showToast = useCallback((msg, isError = false) => {
    setToastMsg({ msg, isError });
    setTimeout(() => setToastMsg(null), 3000);
  }, []);

  const logout = useCallback((expired = false) => {
    localStorage.removeItem(TOKEN_KEY);
    setToken('');
    setUser(null);
    setView('home');
    setModalReceipt(null);
    setSettingsOpen(false);
    if (expired) {
      showToast(t(...ERR_MAP.unauthorized), true);
    }
  }, [t, showToast]);

  const handleFail = (err) => {
    const pair = ERR_MAP[err.message];
    showToast(pair ? t(...pair) : t('সমস্যা হয়েছে, আবার চেষ্টা করুন', 'Something went wrong'), true);
  };

  const api = useCallback(async (path, method = 'GET', body) => {
    const headers = { 'Content-Type': 'application/json' };
    const activeToken = token || localStorage.getItem(TOKEN_KEY) || '';
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }

    const res = await fetch('/api/' + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch {}
    if (res.status === 401 && !path.startsWith('auth/login') && !path.startsWith('auth/change-password')) {
      logout(true);
      throw new Error('unauthorized');
    }
    if (!res.ok) throw new Error((data && data.error) || 'error');
    return data;
  }, [token, logout]);

  const loadBranding = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/branding');
      if (!res.ok) return;
      const d = await res.json();
      if (d?.ShopName) setCfg((prev) => ({ ...prev, ShopName: d.ShopName }));
      if (typeof d?.googleClientId === 'string') setGoogleClientId(d.googleClientId);
    } catch {}
  }, []);

  const loadCfg = useCallback(async () => {
    try {
      const data = await api('settings');
      setCfg(data);
      if (typeof data?.GoogleClientId === 'string' && data.GoogleClientId) {
        setGoogleClientId(data.GoogleClientId);
      }
    } catch {}
  }, [api]);

  const refreshAlerts = useCallback(async () => {
    try {
      const [medList, batchList] = await Promise.all([api('meds'), api('batches')]);
      setAlertSummary({
        lowStockCount: medList.filter((m) => m.stock <= m.reorderLevel).length,
        expiringCount: batchList.filter((b) => b.daysLeft <= 90).length,
      });
    } catch {}
  }, [api]);

  useEffect(() => {
    loadBranding();
  }, [loadBranding]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setAuthChecking(false);
      return;
    }

    let cancelled = false;
    setAuthChecking(true);
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('unauthorized');
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setUser(data.user);
        setAuthChecking(false);
      })
      .catch(() => {
        if (cancelled) return;
        localStorage.removeItem(TOKEN_KEY);
        setToken('');
        setUser(null);
        setAuthChecking(false);
      });

    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    if (!user) return;
    loadCfg();
    refreshAlerts();
  }, [user, loadCfg, refreshAlerts]);

  useEffect(() => {
    document.title = cfg.ShopName || 'হলিস্টিক হারবাল মেডিকেল সেন্টার';
  }, [cfg.ShopName]);

  const toggleLang = () => {
    const next = lang === 'bn' ? 'en' : 'bn';
    setLang(next);
    localStorage.setItem('pharmacy_lang', next);
  };

  const handleAuthSuccess = (newToken, newUser) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    setView('home');
  };

  const go = (nextView, opts = {}) => {
    setStockFilter(opts.stockFilter || 'all');
    setExpiryFilter(opts.expiryFilter || 'all');
    setView(nextView);
    window.scrollTo(0, 0);
  };

  const openReceiptModal = async (id) => {
    try {
      const rec = await api(`sales/${id}`);
      setModalReceipt(rec);
    } catch (e) {
      handleFail(e);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#f3f6fb] flex flex-col items-center justify-center p-6">
        <img
          src="/logo-emblem.png"
          alt={cfg.ShopName || 'হলিস্টিক হারবাল মেডিকেল সেন্টার'}
          className="w-20 h-20 rounded-full object-contain bg-white p-1 shadow-md border border-emerald-200 animate-pulse mb-4"
        />
        <p className="text-sm font-bold text-[#163376]">
          {t('অ্যাকাউন্ট যাচাই করা হচ্ছে...', 'Verifying your session...')}
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        t={t}
        lang={lang}
        toggleLang={toggleLang}
        shopName={cfg.ShopName}
        googleClientId={googleClientId}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <>
      <div className={modalReceipt || settingsOpen ? 'noprint' : ''}>
        <LayoutShell
          t={t}
          lang={lang}
          toggleLang={toggleLang}
          view={view}
          go={go}
          cfg={cfg}
          api={api}
          alertSummary={alertSummary}
          user={user}
          onLogout={() => { logout(false); loadBranding(); }}
          onOpenSettings={() => setSettingsOpen(true)}
          onQuickEditMed={(id) => {
            setEditMedId(id);
            go('med');
          }}
        >
          {view === 'home' && (
            <DashboardView
              t={t}
              lang={lang}
              api={api}
              cfg={cfg}
              go={go}
              showToast={showToast}
              handleFail={handleFail}
              onViewReceipt={openReceiptModal}
              onStatsSync={setAlertSummary}
            />
          )}

          {view === 'sale' && (
            <SalePosView
              t={t}
              api={api}
              showToast={showToast}
              handleFail={handleFail}
              onComplete={(r) => {
                setLastReceipt(r);
                refreshAlerts();
                go('receipt');
              }}
            />
          )}

          {view === 'receipt' && (
            <ReceiptView t={t} receipt={lastReceipt} cfg={cfg} go={go} />
          )}

          {view === 'buy' && (
            <BuyView
              t={t}
              api={api}
              showToast={(msg) => { showToast(msg); refreshAlerts(); }}
              handleFail={handleFail}
              onOpenSuppliers={() => go('suppliers')}
            />
          )}

          {view === 'stock' && (
            <StockView
              t={t}
              api={api}
              go={go}
              initialFilter={stockFilter}
              showToast={(msg) => { showToast(msg); refreshAlerts(); }}
              handleFail={handleFail}
              onEdit={(id) => {
                setEditMedId(id);
                go('med');
              }}
            />
          )}

          {view === 'med' && (
            <EditMedView
              t={t}
              api={api}
              medId={editMedId}
              go={go}
              showToast={(msg) => { showToast(msg); refreshAlerts(); }}
              handleFail={handleFail}
            />
          )}

          {view === 'expiry' && (
            <ExpiryView
              t={t}
              api={api}
              initialFilter={expiryFilter}
              showToast={(msg) => { showToast(msg); refreshAlerts(); }}
              handleFail={handleFail}
            />
          )}

          {view === 'report' && (
            <TodayReportView
              t={t}
              api={api}
              onViewReceiptModal={openReceiptModal}
              showToast={showToast}
              handleFail={handleFail}
              onSaleDeleted={refreshAlerts}
            />
          )}

          {view === 'reports' && (
            <ReportsCenterView
              t={t}
              api={api}
              cfg={cfg}
              onViewReceiptModal={openReceiptModal}
              showToast={showToast}
              handleFail={handleFail}
              onSaleDeleted={refreshAlerts}
            />
          )}

          {view === 'suppliers' && (
            <SuppliersView
              t={t}
              api={api}
              showToast={showToast}
              handleFail={handleFail}
            />
          )}
        </LayoutShell>
      </div>

      <ReceiptModal
        t={t}
        receipt={modalReceipt}
        cfg={cfg}
        onClose={() => setModalReceipt(null)}
      />

      <SettingsModal
        t={t}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        cfg={cfg}
        user={user}
        api={api}
        onSaved={async () => { await loadCfg(); await loadBranding(); }}
        showToast={showToast}
        handleFail={handleFail}
      />

      {toastMsg && (
        <div
          className={`noprint fixed bottom-20 lg:bottom-6 right-5 z-50 px-5 py-3 rounded-2xl shadow-xl font-bold text-sm text-white flex items-center gap-2 transition-all ${
            toastMsg.isError ? 'bg-red-600' : 'bg-[#163376]'
          }`}
        >
          {toastMsg.isError ? <AlertCircle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5 text-emerald-300" />}
          <span>{toastMsg.msg}</span>
        </div>
      )}
    </>
  );
}
