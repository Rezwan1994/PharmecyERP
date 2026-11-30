import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import LayoutShell from './components/LayoutShell';
import DashboardView from './components/DashboardView';
import SalePosView from './components/SalePosView';
import { BuyView, StockView, EditMedView, ExpiryView } from './components/InventoryViews';
import { ReceiptView, TodayReportView, ReportsCenterView } from './components/ReportsViews';
import SuppliersView from './components/SuppliersView';
import ReceiptModal from './components/ReceiptModal';
import { ERR_MAP } from './utils/format';

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('pharmacy_lang') || 'bn');
  const [view, setView] = useState('home');
  const [stockFilter, setStockFilter] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState('all');
  const [cfg, setCfg] = useState({ ShopName: 'হোলিস্টিক হারবাল মেডিকেল সেন্টার' });
  const [toastMsg, setToastMsg] = useState(null);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [modalReceipt, setModalReceipt] = useState(null);
  const [editMedId, setEditMedId] = useState(null);
  const [alertSummary, setAlertSummary] = useState({ lowStockCount: 0, expiringCount: 0 });

  const t = useCallback((bn, en) => (lang === 'bn' ? bn : en), [lang]);

  const showToast = (msg, isError = false) => {
    setToastMsg({ msg, isError });
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleFail = (err) => {
    const pair = ERR_MAP[err.message];
    showToast(pair ? t(...pair) : t('সমস্যা হয়েছে, আবার চেষ্টা করুন', 'Something went wrong'), true);
  };

  const api = async (path, method = 'GET', body) => {
    const res = await fetch('/api/' + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) throw new Error((data && data.error) || 'error');
    return data;
  };

  const loadCfg = async () => {
    try {
      const data = await api('settings');
      setCfg(data);
    } catch {}
  };

  const refreshAlerts = async () => {
    try {
      const [medList, batchList] = await Promise.all([api('meds'), api('batches')]);
      setAlertSummary({
        lowStockCount: medList.filter((m) => m.stock <= m.reorderLevel).length,
        expiringCount: batchList.filter((b) => b.daysLeft <= 90).length,
      });
    } catch {}
  };

  useEffect(() => {
    loadCfg();
    refreshAlerts();
  }, []);

  useEffect(() => {
    document.title = cfg.ShopName || 'হোলিস্টিক হারবাল মেডিকেল সেন্টার';
  }, [cfg.ShopName]);

  const toggleLang = () => {
    const next = lang === 'bn' ? 'en' : 'bn';
    setLang(next);
    localStorage.setItem('pharmacy_lang', next);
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

  return (
    <>
      <div className={modalReceipt ? 'noprint' : ''}>
        <LayoutShell
          t={t}
          lang={lang}
          toggleLang={toggleLang}
          view={view}
          go={go}
          cfg={cfg}
          api={api}
          alertSummary={alertSummary}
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
