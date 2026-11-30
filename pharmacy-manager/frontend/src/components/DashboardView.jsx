import React, { useState, useEffect, useMemo } from 'react';
import {
  ShoppingCart, PlusCircle, AlertTriangle, FileText, Package,
  ShieldAlert, Hourglass, Wallet, Receipt, TrendingUp, PackageX,
  ArrowRight, Sparkles, CheckCircle2, Trash2
} from 'lucide-react';
import { money, compactMoney, isoDate, offsetIsoDate, getGreeting } from '../utils/format';

export default function DashboardView({
  t, lang, api, cfg, go, showToast, handleFail, onViewReceipt, onStatsSync
}) {
  const [stats, setStats] = useState(null);
  const [meds, setMeds] = useState([]);
  const [batches, setBatches] = useState([]);
  const [todaySales, setTodaySales] = useState([]);
  const [rangeTab, setRangeTab] = useState('7d');
  const [salesReport, setSalesReport] = useState(null);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rep, medList, batchList, salesToday] = await Promise.all([
        api('report'),
        api('meds'),
        api('batches'),
        api('sales/today'),
      ]);
      setStats(rep);
      setMeds(medList);
      setBatches(batchList);
      setTodaySales(salesToday);

      const lowStockCount = medList.filter((m) => m.stock <= m.reorderLevel).length;
      const expiringCount = batchList.filter((b) => b.daysLeft <= 90).length;
      onStatsSync?.({ lowStockCount, expiringCount });
    } catch {}
    setLoading(false);
  };

  useEffect(() => { loadAll(); }, []);

  useEffect(() => {
    const loadTrend = async () => {
      const to = isoDate();
      const from = rangeTab === 'today' ? to : rangeTab === '7d' ? offsetIsoDate(-6) : offsetIsoDate(-29);
      try {
        const res = await api(`reports/sales?from=${from}&to=${to}`);
        setSalesReport(res);
      } catch {}
    };
    loadTrend();
  }, [rangeTab]);

  const addDemo = async () => {
    try {
      await api('demo', 'POST');
      showToast(t('নমুনা ডেটা যোগ হয়েছে', 'Sample data added'));
      loadAll();
    } catch (e) { handleFail(e); }
  };

  const writeOffBatch = async (id) => {
    if (!confirm(t('মেয়াদোত্তীর্ণ ব্যাচ স্টক থেকে বাদ দেবেন?', 'Remove expired batch from stock?'))) return;
    try {
      await api(`batches/${id}/writeoff`, 'POST');
      showToast(t('ব্যাচ বাদ দেওয়া হয়েছে', 'Expired batch written off'));
      loadAll();
    } catch (e) { handleFail(e); }
  };

  const metrics = useMemo(() => {
    const totalProducts = meds.length;
    const outOfStock = meds.filter((m) => m.stock === 0).length;
    const lowStock = meds.filter((m) => m.stock > 0 && m.stock <= m.reorderLevel).length;
    const healthyStock = Math.max(0, totalProducts - outOfStock - lowStock);

    const expiredBatches = batches.filter((b) => b.daysLeft < 0);
    const under30 = batches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 30);
    const d30to60 = batches.filter((b) => b.daysLeft > 30 && b.daysLeft <= 60);
    const d60to90 = batches.filter((b) => b.daysLeft > 60 && b.daysLeft <= 90);
    const nearExpiry = batches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 90);
    const urgentBatches = batches.filter((b) => b.daysLeft <= 90).slice(0, 6);

    return {
      totalProducts, outOfStock, lowStock, healthyStock,
      expiredCount: expiredBatches.length,
      nearExpiryCount: nearExpiry.length,
      under30Count: under30.length,
      d30to60Count: d30to60.length,
      d60to90Count: d60to90.length,
      urgentBatches,
    };
  }, [meds, batches]);

  const kpiCards = [
    {
      label: t('মোট ওষুধ', 'Products'),
      sub: t('সক্রিয় আইটেম', 'Total Active Products'),
      value: metrics.totalProducts,
      icon: Package,
      color: 'text-[#163376]',
      iconColor: 'text-[#163376]',
      onClick: () => go('stock', { stockFilter: 'all' }),
    },
    {
      label: t('কম স্টক', 'Low Stock'),
      sub: t('সতর্ক সীমার নিচে', 'Below Reorder Level'),
      value: metrics.lowStock,
      icon: AlertTriangle,
      color: 'text-amber-600',
      iconColor: 'text-amber-500',
      onClick: () => go('stock', { stockFilter: 'low' }),
    },
    {
      label: t('স্টক শেষ', 'Out of Stock'),
      sub: t('বর্তমানে নেই', 'Currently Unavailable'),
      value: metrics.outOfStock,
      icon: PackageX,
      color: 'text-red-600',
      iconColor: 'text-red-500',
      onClick: () => go('stock', { stockFilter: 'out' }),
    },
    {
      label: t('মেয়াদ প্রায় শেষ', 'Near-Expiry Items'),
      sub: t('৯০ দিনের মধ্যে', 'Within 90 Days'),
      value: metrics.nearExpiryCount,
      icon: Hourglass,
      color: 'text-amber-600',
      iconColor: 'text-amber-500',
      onClick: () => go('expiry', { expiryFilter: 'soon' }),
    },
    {
      label: t('মেয়াদোত্তীর্ণ', 'Expired Items'),
      sub: t('স্টক থেকে বাদ দিন', 'Needs Write-off'),
      value: metrics.expiredCount,
      icon: ShieldAlert,
      color: metrics.expiredCount > 0 ? 'text-white' : 'text-red-600',
      iconColor: metrics.expiredCount > 0 ? 'text-white' : 'text-red-500',
      highlight: metrics.expiredCount > 0,
      onClick: () => go('expiry', { expiryFilter: 'expired' }),
    },
    {
      label: t('স্টক মূল্য', 'Stock Valuation'),
      sub: t('কেনা মূল্যে', 'Stock at Cost'),
      value: compactMoney(stats?.stockValue || 0),
      icon: Wallet,
      color: 'text-[#163376]',
      iconColor: 'text-[#163376]',
      onClick: () => go('reports'),
    },
    {
      label: t('আজকের বিক্রি', 'Gross Sales'),
      sub: `${stats?.salesCount || 0} ${t('টি রসিদ', 'orders today')}`,
      value: compactMoney(stats?.revenue || 0),
      icon: Receipt,
      color: 'text-emerald-600',
      iconColor: 'text-emerald-600',
      onClick: () => go('report'),
    },
    {
      label: t('আজকের লাভ', 'Gross Profit'),
      sub: t('আজকের নিট মার্জিন', 'Earned Today'),
      value: compactMoney(stats?.profit || 0),
      icon: TrendingUp,
      color: 'text-emerald-600',
      iconColor: 'text-emerald-600',
      onClick: () => go('reports'),
    },
  ];

  // Build chart series
  const chartDays = useMemo(() => {
    const raw = salesReport?.days || [];
    if (raw.length > 0) return raw;
    return [{ date: isoDate(), count: 0, revenue: 0, profit: 0 }];
  }, [salesReport]);

  const maxRev = Math.max(100, ...chartDays.map((d) => d.revenue));
  const formattedDate = new Date().toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  const healthTotal = Math.max(1, metrics.totalProducts);
  const healthRows = [
    {
      label: t('স্বাভাবিক স্টক', 'Healthy Stock'),
      count: metrics.healthyStock,
      pct: Math.round((metrics.healthyStock / healthTotal) * 100),
      bar: 'bg-emerald-500',
      dot: 'bg-emerald-500',
      action: () => go('stock', { stockFilter: 'healthy' }),
    },
    {
      label: t('কম স্টক', 'Low Stock'),
      count: metrics.lowStock,
      pct: Math.round((metrics.lowStock / healthTotal) * 100),
      bar: 'bg-amber-500',
      dot: 'bg-amber-500',
      action: () => go('stock', { stockFilter: 'low' }),
    },
    {
      label: t('স্টক শেষ', 'Out of Stock'),
      count: metrics.outOfStock,
      pct: Math.round((metrics.outOfStock / healthTotal) * 100),
      bar: 'bg-red-500',
      dot: 'bg-red-500',
      action: () => go('stock', { stockFilter: 'out' }),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Greeting & Quick Action Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-[#eaf1fc] via-[#f2f6fd] to-[#e6eefb] border border-blue-100 p-5 sm:p-7 shadow-xs relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-blue-200/30 pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#163376] tracking-tight">
                {getGreeting(t)} <span aria-hidden="true">👋</span>
              </h1>
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                {t('এক নজরে', 'Comprehensive overview of')}{' '}
                <span className="font-bold text-amber-600">{cfg.ShopName || 'হোলিস্টিক হারবাল মেডিকেল সেন্টার'}</span>
                {t(' — আজকের বিক্রি, স্টক ও মেয়াদ পরিস্থিতি।', ', including live POS sales, FEFO inventory, and expiry alerts.')}{' '}
                <span className="font-semibold text-amber-600">{formattedDate}</span>.
              </p>
            </div>
            <img
              src="/logo-emblem.png"
              alt={cfg.ShopName || 'হোলিস্টিক হারবাল মেডিকেল সেন্টার'}
              className="hidden sm:block w-16 h-16 rounded-full object-contain bg-white p-0.5 shadow-sm border border-emerald-200 shrink-0"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => go('sale')}
              className="px-4 py-2.5 rounded-xl bg-[#163376] hover:bg-blue-900 text-white text-sm font-bold shadow-sm transition flex items-center gap-2"
            >
              <ShoppingCart className="w-4 h-4" />
              {t('নতুন বিক্রি (POS)', 'New Sale')}
            </button>
            <button
              onClick={() => go('buy')}
              className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm transition flex items-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              {t('স্টক যোগ করুন', 'Add Medicine')}
            </button>
            <button
              onClick={() => go('expiry')}
              className="px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-600 text-white text-sm font-bold shadow-sm transition flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4" />
              {t('মেয়াদ সতর্কতা', 'Expiry Alerts')}
            </button>
            <button
              onClick={() => go('reports')}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold shadow-sm transition flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              {t('রিপোর্ট ও PDF', 'Reports & PDF')}
            </button>
          </div>
        </div>
      </section>

      {/* Sample Data Banner if Empty */}
      {!loading && stats && stats.medicineCount === 0 && (
        <div className="bg-white border-2 border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <h3 className="font-extrabold text-base text-slate-900">{t('শুরু করতে চান?', 'Ready to explore with sample pharmacy data?')}</h3>
            <p className="text-slate-600 text-sm mt-0.5">
              {t('“স্টক যোগ করুন” থেকে প্রথম ওষুধ লিখুন, অথবা নমুনা ডেটা লোড করে সব ফিচার দেখুন।', 'Add your first medicine from “Add Medicine”, or load sample batches to test POS and alerts.')}
            </p>
          </div>
          <button
            onClick={addDemo}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center gap-2 shrink-0 shadow-sm transition"
          >
            <Sparkles className="w-4 h-4" />
            {t('নমুনা ডেটা যোগ করুন', 'Load Sample Data')}
          </button>
        </div>
      )}

      {/* Clickable PharmaZ-Style KPI Bento Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={card.onClick}
              className={`text-left rounded-2xl p-4 sm:p-5 border transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md flex flex-col justify-between min-h-[116px] ${
                card.highlight
                  ? 'bg-amber-500 border-amber-500 text-white shadow-md shadow-amber-500/20'
                  : 'bg-white border-slate-200/90 hover:border-blue-300 shadow-xs'
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <Icon className={`w-6 h-6 shrink-0 ${card.iconColor}`} />
                <span className={`text-2xl sm:text-[26px] font-extrabold leading-none tracking-tight ${card.color}`}>
                  {card.value}
                </span>
              </div>
              <div className="mt-4">
                <div className={`text-sm font-bold ${card.highlight ? 'text-white' : 'text-slate-800'}`}>
                  {card.label}
                </div>
                <div className={`text-xs mt-0.5 ${card.highlight ? 'text-amber-50' : 'text-slate-400'}`}>
                  {card.sub}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Analytics & Stock Health Split Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sales & Revenue Overview Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {t('বিক্রি ও লাভের চিত্র', 'Sales & Revenue Overview')}
            </h2>
            <div className="flex items-center bg-slate-100 p-1 rounded-xl">
              {[
                ['today', t('আজ', 'Today')],
                ['7d', t('৭ দিন', '7 Days')],
                ['30d', t('৩০ দিন', '30 Days')],
              ].map(([id, lbl]) => (
                <button
                  key={id}
                  onClick={() => setRangeTab(id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    rangeTab === id ? 'bg-[#163376] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-3 gap-3 mt-4 pb-4 border-b border-slate-100">
            <div className="border-l-4 border-[#163376] pl-3">
              <div className="text-xs text-slate-500 font-medium">{t('মোট বিক্রি', 'Sales Revenue')}</div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900">{money(salesReport?.revenue || 0)}</div>
            </div>
            <div className="border-l-4 border-emerald-500 pl-3">
              <div className="text-xs text-slate-500 font-medium">{t('মোট লাভ', 'Gross Profit')}</div>
              <div className="text-base sm:text-lg font-extrabold text-emerald-600">{money(salesReport?.profit || 0)}</div>
            </div>
            <div className="border-l-4 border-teal-500 pl-3">
              <div className="text-xs text-slate-500 font-medium">{t('মোট অর্ডার', 'Receipts')}</div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900">{salesReport?.count || 0}</div>
            </div>
          </div>

          {/* Interactive Bar Chart */}
          <div className="mt-5 relative">
            <div className="absolute inset-x-0 top-0 h-[145px] flex flex-col justify-between pointer-events-none">
              <div className="border-b border-dashed border-slate-100" />
              <div className="border-b border-dashed border-slate-100" />
              <div className="border-b border-dashed border-slate-100" />
              <div className="border-b border-slate-200" />
            </div>
            <div className="h-44 flex items-end gap-1.5 sm:gap-2 px-1 relative z-10">
              {chartDays.map((d, idx) => {
                const revH = Math.max(6, Math.round((d.revenue / maxRev) * 145));
                const profH = Math.max(0, Math.round((Math.max(0, d.profit) / maxRev) * 145));
                const isHover = hoveredIdx === idx;
                return (
                  <div
                    key={d.date + idx}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="flex-1 flex flex-col items-center justify-end h-full relative group cursor-pointer"
                  >
                    {isHover && (
                      <div className="absolute -top-12 z-20 bg-slate-900 text-white text-[11px] px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap pointer-events-none">
                        <div className="font-bold">{d.date}</div>
                        <div>{t('বিক্রি', 'Rev')}: {money(d.revenue)} · {t('লাভ', 'Profit')}: {money(d.profit)}</div>
                      </div>
                    )}
                    <div className="w-full max-w-[34px] flex items-end justify-center gap-0.5 h-[145px]">
                      <div
                        style={{ height: `${revH}px` }}
                        className={`flex-1 rounded-t-md transition-all ${isHover ? 'bg-blue-600' : 'bg-[#163376]'}`}
                      />
                      {profH > 0 && (
                        <div
                          style={{ height: `${profH}px` }}
                          className={`flex-1 rounded-t-md transition-all ${isHover ? 'bg-emerald-400' : 'bg-emerald-500'}`}
                        />
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium mt-1.5 truncate max-w-full">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Inventory Health Breakdown (PharmaZ Payment Collections style) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {t('স্টক স্বাস্থ্য বিশ্লেষণ', 'Inventory Health')}
              </h2>
              <button
                onClick={() => go('stock')}
                className="text-xs font-bold text-[#163376] hover:underline flex items-center gap-1"
              >
                {t('সব দেখুন', 'Manage')} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('ক্লিক করে সরাসরি ফিল্টার করা তালিকায় যান', 'Click any bar to inspect those medicines')}
            </p>

            <div className="mt-5 space-y-4">
              {healthRows.map((row) => (
                <button
                  key={row.label}
                  onClick={row.action}
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className="flex items-center gap-2 text-slate-700 group-hover:text-[#163376]">
                      <span className={`w-2.5 h-2.5 rounded-full ${row.dot}`} />
                      {row.label}
                    </span>
                    <span className="text-slate-900">
                      {row.count} <span className="text-slate-400 font-semibold ml-1">{row.pct}%</span>
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${row.pct}%` }}
                      className={`h-full rounded-full ${row.bar} transition-all duration-300`}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-600">{t('মোট সক্রিয় ওষুধ', 'Total Active Products')}</span>
            <span className="text-xl font-extrabold text-[#163376]">{metrics.totalProducts}</span>
          </div>
        </div>
      </section>

      {/* Bottom Split Tables: Recent Sales Orders & Near-Expiry Stock */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Sales Orders */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {t('সাম্প্রতিক বিক্রি', 'Recent Sales Orders')}
              </h2>
              <button
                onClick={() => go('report')}
                className="px-3.5 py-1.5 rounded-xl bg-[#163376] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1.5 transition"
              >
                {t('সব অর্ডার দেখুন', 'View All Orders')} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!todaySales.length ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                {t('আজ এখনো কোনো বিক্রি হয়নি', 'No sales orders recorded today')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-bold text-slate-400">
                      <th className="py-2.5 pr-2">{t('রসিদ নং', 'Order ID')}</th>
                      <th className="py-2.5 px-2">{t('আইটেম', 'Items')}</th>
                      <th className="py-2.5 px-2">{t('পরিমাণ', 'Amount')}</th>
                      <th className="py-2.5 px-2">{t('অবস্থা', 'Status')}</th>
                      <th className="py-2.5 pl-2 text-right">{t('সময়', 'Time')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {todaySales.slice(0, 5).map((s) => (
                      <tr
                        key={s.id}
                        onClick={() => onViewReceipt(s.id)}
                        className="hover:bg-blue-50/50 cursor-pointer transition"
                      >
                        <td className="py-3 pr-2 font-bold text-[#163376]">POS-{s.id}</td>
                        <td className="py-3 px-2 text-slate-600">{s.items.length} {t('টি', 'items')}</td>
                        <td className="py-3 px-2 font-extrabold text-slate-900">{money(s.total)}</td>
                        <td className="py-3 px-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                            <CheckCircle2 className="w-3 h-3" /> {t('পরিশোধিত', 'Paid')}
                          </span>
                        </td>
                        <td className="py-3 pl-2 text-right text-xs text-slate-500">
                          {new Date(s.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-400">
            {t(`আজকের মোট ${todaySales.length}টি রসিদ দেখানো হচ্ছে`, `Showing ${Math.min(5, todaySales.length)} of ${todaySales.length} today's orders`)}
          </div>
        </div>

        {/* Near-Expiry Stock Table */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {t('মেয়াদ-আসন্ন ও মেয়াদোত্তীর্ণ স্টক', 'Near-Expiry Stock')}
              </h2>
              <button
                onClick={() => go('expiry')}
                className="text-xs font-bold text-[#163376] hover:underline flex items-center gap-1"
              >
                {t('পূর্ণ তালিকা', 'Open Tracker')} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!metrics.urgentBatches.length ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                {t('৯০ দিনের মধ্যে মেয়াদ শেষ হবে এমন কোনো ব্যাচ নেই', 'All active batches are healthy (>90 days)')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-bold text-slate-400">
                      <th className="py-2.5 pl-3 pr-2">{t('ওষুধ', 'Product')}</th>
                      <th className="py-2.5 px-2">{t('ব্যাচ', 'Batch')}</th>
                      <th className="py-2.5 px-2">{t('স্টক', 'Qty')}</th>
                      <th className="py-2.5 px-2">{t('মেয়াদ', 'Expires')}</th>
                      <th className="py-2.5 pl-2 text-right">{t('অবস্থা', 'Urgency')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {metrics.urgentBatches.map((b) => {
                      const isExpired = b.daysLeft < 0;
                      const isCritical = b.daysLeft >= 0 && b.daysLeft <= 30;
                      const stripe = isExpired || isCritical ? 'border-l-4 border-l-red-500' : 'border-l-4 border-l-amber-400';
                      return (
                        <tr key={b.id} className={`${stripe} hover:bg-slate-50 transition`}>
                          <td className="py-2.5 pl-2.5 pr-2 font-bold text-slate-800">{b.name}</td>
                          <td className="py-2.5 px-2 text-xs text-slate-500 font-mono">{b.batchNo || '—'}</td>
                          <td className="py-2.5 px-2 font-semibold text-slate-700">{b.qty}</td>
                          <td className="py-2.5 px-2 text-xs text-slate-500">{b.expiry}</td>
                          <td className="py-2.5 pl-2 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                isExpired ? 'bg-red-100 text-red-700' : isCritical ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'
                              }`}>
                                {isExpired ? t('মেয়াদ শেষ', 'Expired') : `${b.daysLeft} ${t('দিন', 'days')}`}
                              </span>
                              {isExpired && (
                                <button
                                  onClick={() => writeOffBatch(b.id)}
                                  title={t('বাদ দিন', 'Write Off')}
                                  className="p-1 rounded-lg bg-red-600 hover:bg-red-700 text-white transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Urgency Bucket Summary Pills */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700">
              &lt; 30d: {metrics.under30Count}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">
              30-60d: {metrics.d30to60Count}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
              60-90d: {metrics.d60to90Count}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
