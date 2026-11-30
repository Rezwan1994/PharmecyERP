import React, { useState, useEffect } from 'react';
import { Printer, Receipt, Trash2, Eye } from 'lucide-react';
import { money, isoDate } from '../utils/format';

export function ReceiptView({ t, receipt, cfg, go }) {
  if (!receipt) return null;
  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 font-mono text-sm shadow-sm">
        <div className="text-center space-y-1">
          <img
            src="/logo-emblem.png"
            alt={cfg.ShopName || 'হোলিস্টিক হারবাল মেডিকেল সেন্টার'}
            className="w-14 h-14 mx-auto rounded-full object-contain mb-1.5"
          />
          <div className="text-lg font-extrabold text-slate-900">{cfg.ShopName || 'হোলিস্টিক হারবাল মেডিকেল সেন্টার'}</div>
          {cfg.Address && <div className="text-xs text-slate-600">{cfg.Address}</div>}
          {cfg.Phone && <div className="text-xs text-slate-600">{cfg.Phone}</div>}
          {cfg.LicenseNo && <div className="text-[11px] text-slate-500">License: {cfg.LicenseNo}</div>}
          <div className="pt-2 font-bold text-[#163376]">{t('রসিদ', 'Receipt')} #{receipt.id}</div>
          <div className="text-xs text-slate-500">{new Date(receipt.date).toLocaleString()}</div>
        </div>

        <hr className="my-3.5 border-dashed border-slate-300" />
        <div className="space-y-1.5">
          {receipt.items.map((x, idx) => (
            <div key={idx} className="flex justify-between gap-2">
              <span className="truncate">{x.medicineName} × {x.qty}</span>
              <span className="shrink-0 font-semibold">{money(x.qty * x.unitPrice)}</span>
            </div>
          ))}
        </div>
        <hr className="my-3.5 border-dashed border-slate-300" />

        {receipt.discount > 0 && (
          <div className="flex justify-between text-slate-600 text-xs mb-1">
            <span>{t('ছাড়', 'Discount')}</span>
            <span>−{money(receipt.discount)}</span>
          </div>
        )}
        <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1">
          <span>{t('সর্বমোট', 'Total')}</span>
          <span>{money(receipt.total)}</span>
        </div>
        <p className="text-center text-xs mt-4 text-slate-500">{t('ধন্যবাদ, আবার আসবেন', 'Thank you for visiting')}</p>
      </div>

      <div className="noprint flex gap-3">
        <button
          onClick={() => window.print()}
          className="flex-1 py-3 bg-[#163376] hover:bg-blue-900 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition"
        >
          <Printer className="w-4 h-4" /> {t('রসিদ প্রিন্ট', 'Print Receipt')}
        </button>
        <button
          onClick={() => go('sale')}
          className="flex-1 py-3 bg-white border border-slate-300 hover:bg-slate-50 font-bold rounded-xl transition"
        >
          {t('নতুন বিক্রি', 'New Sale')}
        </button>
      </div>
    </div>
  );
}

function DeleteSaleModal({ t, sale, onCancel, onConfirm, deleting }) {
  if (!sale) return null;
  return (
    <div
      className="noprint fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      onClick={(e) => { if (e.target === e.currentTarget && !deleting) onCancel(); }}
    >
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-base text-slate-900">
              {t('বিক্রি মুছে ফেলবেন?', 'Delete Sale')} POS-{sale.id}?
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {t(
                'এই বিক্রিটি মুছে দিলে এর সব ওষুধের স্টক পরিমাণ ও ইনভেন্টরি মূল্য স্বয়ংক্রিয়ভাবে আগের অবস্থায় ফিরে যাবে।',
                'Deleting this sale will automatically restore all sold batch quantities and reverse inventory & sales values.'
              )}
            </p>
            <div className="mt-2 text-xs font-bold text-slate-700">
              {t('মোট বিল', 'Amount')}: {money(sale.total)}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
          >
            {t('বাতিল', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-xs"
          >
            {deleting ? t('মুছছে...', 'Deleting...') : t('মুছুন ও স্টক ফেরত দিন', 'Delete & Restore Stock')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function TodayReportView({ t, api, onViewReceiptModal, showToast, handleFail, onSaleDeleted }) {
  const [sales, setSales] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => api('sales/today').then(setSales).catch(() => {});
  useEffect(() => { load(); }, []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`sales/${deleteTarget.id}`, 'DELETE');
      showToast?.(t('বিক্রি মুছে ফেলা হয়েছে এবং স্টক পুনরুদ্ধার হয়েছে', 'Sale deleted and stock restored'));
      setDeleteTarget(null);
      await load();
      onSaleDeleted?.();
    } catch (e) {
      handleFail?.(e);
    } finally {
      setDeleting(false);
    }
  };

  const totalRev = sales.reduce((s, x) => s + x.total, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#163376] uppercase tracking-wider">{t('দৈনিক বিক্রয় হিসাব', 'DAILY SALES')}</div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">{t('আজকের রসিদসমূহ', 'Today’s Sales Orders')}</h1>
        </div>
        <div className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700">
          {t('আজকের মোট', 'Today Total')}: <span className="text-emerald-600 font-extrabold ml-1">{money(totalRev)}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {!sales.length ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            <Receipt className="w-9 h-9 mx-auto mb-2 opacity-30" />
            {t('আজ এখনো বিক্রি হয়নি', 'No sales today')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-3 px-4">{t('রসিদ নং', 'Order ID')}</th>
                  <th className="py-3 px-4">{t('সময়', 'Time')}</th>
                  <th className="py-3 px-4">{t('আইটেম', 'Items')}</th>
                  <th className="py-3 px-4">{t('ছাড়', 'Discount')}</th>
                  <th className="py-3 px-4">{t('মোট বিল', 'Total')}</th>
                  <th className="py-3 px-4 text-right">{t('অ্যাকশন', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-blue-50/40 transition">
                    <td className="py-3.5 px-4 font-bold text-[#163376]">POS-{s.id}</td>
                    <td className="py-3.5 px-4 text-slate-500">{new Date(s.date).toLocaleTimeString()}</td>
                    <td className="py-3.5 px-4 text-slate-700">{s.items.length} {t('টি', 'items')}</td>
                    <td className="py-3.5 px-4 text-slate-500">{money(s.discount)}</td>
                    <td className="py-3.5 px-4 font-extrabold text-slate-900">{money(s.total)}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => onViewReceiptModal(s.id)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#163376] hover:text-white font-bold text-xs inline-flex items-center gap-1.5 transition"
                        >
                          <Eye className="w-3.5 h-3.5" /> {t('দেখুন / প্রিন্ট', 'View / Print')}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(s)}
                          className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs inline-flex items-center gap-1 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {t('মুছুন', 'Delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DeleteSaleModal
        t={t}
        sale={deleteTarget}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export function ReportsCenterView({ t, api, cfg, onViewReceiptModal, showToast, handleFail, onSaleDeleted }) {
  const today = isoDate();
  const [tab, setTab] = useState('sales');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    if (tab === 'sales') setData(await api(`reports/sales?from=${from}&to=${to}`));
    else if (tab === 'stock' || tab === 'low') setData(await api('reports/stock'));
    else if (tab === 'expiry') setData((await api('batches')).filter((b) => b.daysLeft <= 90));
    else if (tab === 'adj') setData(await api(`reports/adjustments?from=${from}&to=${to}`));
  };

  useEffect(() => {
    load().catch(() => {});
  }, [tab, from, to]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`sales/${deleteTarget.id}`, 'DELETE');
      showToast?.(t('বিক্রি মুছে ফেলা হয়েছে এবং স্টক পুনরুদ্ধার হয়েছে', 'Sale deleted and stock restored'));
      setDeleteTarget(null);
      await load();
      onSaleDeleted?.();
    } catch (e) {
      handleFail?.(e);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="noprint flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#163376] uppercase tracking-wider">{t('রিপোর্ট ও বিশ্লেষণ', 'REPORTS & PDF')}</div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">{t('বিক্রি, স্টক ও মেয়াদ রিপোর্ট', 'Reports Center')}</h1>
        </div>
        <button
          onClick={() => window.print()}
          className="px-4 py-2.5 bg-[#163376] hover:bg-blue-900 text-white font-bold text-sm rounded-xl flex items-center gap-2 shadow-xs transition"
        >
          <Printer className="w-4 h-4" /> {t('প্রিন্ট / PDF', 'Print / Save PDF')}
        </button>
      </div>

      <div className="noprint bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            ['sales', t('বিক্রির রিপোর্ট', 'Sales')],
            ['stock', t('স্টক ও মূল্য', 'Stock Value')],
            ['expiry', t('মেয়াদ সতর্কতা', 'Expiry')],
            ['low', t('কম স্টক', 'Low Stock')],
            ['adj', t('সংশোধন লগ', 'Adjustments')],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs transition ${
                tab === k ? 'bg-[#163376] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(tab === 'sales' || tab === 'adj') && (
          <div className="flex flex-wrap gap-2 items-center text-xs">
            <label className="font-bold text-slate-500">{t('থেকে', 'From')}</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-xl" />
            <label className="font-bold text-slate-500">{t('পর্যন্ত', 'To')}</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-3 py-1.5 border border-slate-300 rounded-xl" />
          </div>
        )}
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="text-center mb-6 pb-4 border-b border-slate-100">
          <img
            src="/logo-emblem.png"
            alt={cfg.ShopName || 'হোলিস্টিক হারবাল মেডিকেল সেন্টার'}
            className="w-12 h-12 mx-auto rounded-full object-contain mb-2"
          />
          <h2 className="text-xl font-extrabold text-slate-900">{cfg.ShopName || 'হোলিস্টিক হারবাল মেডিকেল সেন্টার'}</h2>
          <div className="text-xs text-slate-500 mt-0.5">{cfg.Address} {cfg.Phone && `| ${cfg.Phone}`}</div>
        </div>

        {tab === 'sales' && data?.days && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl text-sm">
              <div><span className="text-slate-500">{t('রসিদ', 'Receipts')}:</span> <b className="ml-1">{data.count}</b></div>
              <div><span className="text-slate-500">{t('বিক্রি', 'Sales')}:</span> <b className="ml-1">{money(data.revenue)}</b></div>
              <div><span className="text-slate-500">{t('লাভ', 'Profit')}:</span> <b className="ml-1 text-emerald-700">{money(data.profit)}</b></div>
            </div>

            <table className="w-full text-sm text-left border-collapse">
              <thead><tr className="border-b text-xs text-slate-500"><th className="py-2">{t('তারিখ', 'Date')}</th><th className="text-right">{t('রসিদ', 'Count')}</th><th className="text-right">{t('বিক্রি', 'Revenue')}</th><th className="text-right">{t('লাভ', 'Profit')}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.days.map((d) => (
                  <tr key={d.date}><td className="py-2.5">{d.date}</td><td className="text-right">{d.count}</td><td className="text-right font-semibold">{money(d.revenue)}</td><td className="text-right font-bold text-emerald-700">{money(d.profit)}</td></tr>
                ))}
              </tbody>
            </table>

            {/* Individual Completed Sales Orders in Date Range (with View/Print Modal & Delete) */}
            {Array.isArray(data.sales) && data.sales.length > 0 && (
              <div className="noprint pt-4 border-t border-slate-100 space-y-3">
                <h3 className="font-extrabold text-sm text-slate-900">
                  {t('সম্পন্ন বিক্রির তালিকা', 'Completed Sales Orders')} ({data.sales.length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                        <th className="py-2.5 px-3">{t('রসিদ নং', 'Order ID')}</th>
                        <th className="py-2.5 px-3">{t('তারিখ ও সময়', 'Date & Time')}</th>
                        <th className="py-2.5 px-3">{t('আইটেম', 'Items')}</th>
                        <th className="py-2.5 px-3">{t('মোট বিল', 'Total')}</th>
                        <th className="py-2.5 px-3 text-right">{t('অ্যাকশন', 'Actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.sales.map((s) => (
                        <tr key={s.id} className="hover:bg-blue-50/40 transition">
                          <td className="py-2.5 px-3 font-bold text-[#163376]">POS-{s.id}</td>
                          <td className="py-2.5 px-3 text-xs text-slate-500">{new Date(s.date).toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-slate-700">{s.items} {t('টি', 'items')}</td>
                          <td className="py-2.5 px-3 font-extrabold text-slate-900">{money(s.total)}</td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                onClick={() => onViewReceiptModal(s.id)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#163376] hover:text-white font-bold text-xs inline-flex items-center gap-1 transition"
                              >
                                <Eye className="w-3.5 h-3.5" /> {t('দেখুন', 'View')}
                              </button>
                              <button
                                onClick={() => setDeleteTarget(s)}
                                className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs inline-flex items-center gap-1 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> {t('মুছুন', 'Delete')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'stock' && data?.rows && (
          <table className="w-full text-sm text-left border-collapse">
            <thead><tr className="border-b text-xs text-slate-500"><th className="py-2">{t('ওষুধ', 'Medicine')}</th><th className="text-right">{t('পরিমাণ', 'Qty')}</th><th className="text-right">{t('কেনা মূল্য', 'Cost Value')}</th><th className="text-right">{t('বিক্রি মূল্য', 'Sale Value')}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((r, i) => (
                <tr key={i}><td className="py-2.5 font-semibold">{r.name}</td><td className="text-right">{r.qty}</td><td className="text-right">{money(r.costValue)}</td><td className="text-right">{money(r.saleValue)}</td></tr>
              ))}
            </tbody>
            <tfoot><tr className="font-extrabold border-t-2 border-slate-200"><td className="py-3" colSpan="2">{t('মোট', 'Total')}</td><td className="text-right">{money(data.costTotal)}</td><td className="text-right text-[#163376]">{money(data.saleTotal)}</td></tr></tfoot>
          </table>
        )}

        {tab === 'low' && data?.rows && (
          <table className="w-full text-sm text-left border-collapse">
            <thead><tr className="border-b text-xs text-slate-500"><th className="py-2">{t('ওষুধ', 'Medicine')}</th><th className="text-right">{t('আছে', 'In Stock')}</th><th className="text-right">{t('সতর্ক সীমা', 'Reorder Level')}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.filter((r) => r.qty <= r.reorderLevel).map((r, i) => (
                <tr key={i}><td className="py-2.5 font-semibold">{r.name}</td><td className="text-right text-red-600 font-bold">{r.qty}</td><td className="text-right">{r.reorderLevel}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'expiry' && Array.isArray(data) && (
          <table className="w-full text-sm text-left border-collapse">
            <thead><tr className="border-b text-xs text-slate-500"><th className="py-2">{t('ওষুধ', 'Medicine')}</th><th>{t('ব্যাচ', 'Batch')}</th><th>{t('মেয়াদ', 'Expiry')}</th><th className="text-right">{t('পরিমাণ', 'Qty')}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((b) => (
                <tr key={b.id}><td className="py-2.5 font-semibold">{b.name}</td><td>{b.batchNo}</td><td>{b.expiry}</td><td className="text-right">{b.qty}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'adj' && data?.rows && (
          <table className="w-full text-sm text-left border-collapse">
            <thead><tr className="border-b text-xs text-slate-500"><th className="py-2">{t('সময়', 'Time')}</th><th>{t('ওষুধ', 'Medicine')}</th><th className="text-right">{t('আগে', 'Before')}</th><th className="text-right">{t('পরে', 'After')}</th><th>{t('কারণ', 'Reason')}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((r, i) => (
                <tr key={i}><td className="py-2.5 text-xs">{new Date(r.date).toLocaleString()}</td><td className="font-semibold">{r.name}</td><td className="text-right">{r.oldQty}</td><td className="text-right">{r.newQty}</td><td>{r.reason}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <DeleteSaleModal
        t={t}
        sale={deleteTarget}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
