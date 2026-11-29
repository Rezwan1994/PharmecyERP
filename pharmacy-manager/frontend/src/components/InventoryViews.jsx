import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search, Edit3, Archive, RotateCcw, PlusCircle, Package, AlertTriangle, Trash2, CheckCircle2, ArrowLeft, ChevronDown, X, Truck
} from 'lucide-react';
import { money } from '../utils/format';

export function BuyView({ t, api, showToast, handleFail, onOpenSuppliers }) {
  const [meds, setMeds] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [supOpen, setSupOpen] = useState(false);
  const [supQuery, setSupQuery] = useState('');
  const supRef = useRef(null);
  const [form, setForm] = useState({ name: '', generic: '', batchNo: '', expiry: '', qty: '', cost: '', price: '', supplierId: '', supplier: '' });

  useEffect(() => {
    api('meds').then(setMeds).catch(() => {});
    api('suppliers').then(setSuppliers).catch(() => {});
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      if (supRef.current && !supRef.current.contains(e.target)) setSupOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const filteredSuppliers = useMemo(() => {
    const q = supQuery.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      s.name.toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q) ||
      (s.contactPerson || '').toLowerCase().includes(q)
    );
  }, [suppliers, supQuery]);

  const selectedSupplier = suppliers.find((s) => String(s.id) === String(form.supplierId));

  const qtyNum = Number(form.qty) || 0;
  const costNum = Number(form.cost) || 0;
  const priceNum = Number(form.price) || 0;
  const totalCost = qtyNum * costNum;
  const totalSale = qtyNum * priceNum;
  const estProfit = totalSale - totalCost;
  const marginPct = costNum > 0 ? Math.round(((priceNum - costNum) / costNum) * 100) : 0;

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api('purchases', 'POST', {
        ...form,
        supplierId: form.supplierId ? Number(form.supplierId) : null,
        qty: qtyNum,
        cost: costNum,
        price: priceNum,
      });
      showToast(t('স্টকে যোগ হয়েছে', 'Added to stock'));
      setForm({ name: '', generic: '', batchNo: '', expiry: '', qty: '', cost: '', price: '', supplierId: '', supplier: '' });
      setSupQuery('');
      api('meds').then(setMeds);
    } catch (err) {
      handleFail(err);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div>
        <div className="text-xs font-bold text-[#163376] uppercase tracking-wider">
          {t('ক্রয় ও স্টক এন্ট্রি', 'PURCHASE & STOCK ENTRY')}
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
          {t('নতুন স্টক যোগ করুন', 'Add Medicine Purchase')}
        </h1>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
            <h2 className="font-extrabold text-base text-slate-900 border-b border-slate-100 pb-3">
              {t('ওষুধ ও ব্যাচের তথ্য', 'Product & Batch Details')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('ওষুধের নাম', 'Medicine Name')} *</label>
                <input
                  list="medlist"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Napa 500mg"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#163376]"
                />
                <datalist id="medlist">
                  {meds.map((m) => <option key={m.id} value={m.name} />)}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('জেনেরিক নাম (ঐচ্ছিক)', 'Generic Name (Optional)')}</label>
                <input
                  value={form.generic}
                  onChange={(e) => setForm({ ...form, generic: e.target.value })}
                  placeholder="e.g. Paracetamol"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#163376]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('ব্যাচ নম্বর', 'Batch No.')}</label>
                <input
                  value={form.batchNo}
                  onChange={(e) => setForm({ ...form, batchNo: e.target.value })}
                  placeholder="BN-001"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#163376]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('মেয়াদ শেষের তারিখ', 'Expiry Date')} *</label>
                <input
                  type="date"
                  value={form.expiry}
                  onChange={(e) => setForm({ ...form, expiry: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#163376]"
                />
              </div>
              <div ref={supRef} className="relative">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('সরবরাহকারী', 'Supplier')}</label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSupOpen(!supOpen)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-left text-sm flex items-center justify-between gap-2 focus:outline-none focus:border-[#163376]"
                  >
                    <span className={`truncate ${selectedSupplier ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>
                      {selectedSupplier ? selectedSupplier.name : t('সরবরাহকারী নির্বাচন করুন...', 'Select supplier...')}
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      {selectedSupplier && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            setForm({ ...form, supplierId: '', supplier: '' });
                          }}
                          className="p-0.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    </span>
                  </button>

                  {supOpen && (
                    <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 z-30 overflow-hidden">
                      <div className="p-2 border-b border-slate-100 bg-slate-50">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            autoFocus
                            value={supQuery}
                            onChange={(e) => setSupQuery(e.target.value)}
                            placeholder={t('সরবরাহকারী খুঁজুন...', 'Search supplier...')}
                            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#163376]"
                          />
                        </div>
                      </div>
                      <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                        {!filteredSuppliers.length ? (
                          <div className="p-4 text-center text-xs text-slate-400 space-y-2">
                            <div>{t('কোনো সরবরাহকারী পাওয়া যায়নি', 'No matching suppliers')}</div>
                            {onOpenSuppliers && (
                              <button
                                type="button"
                                onClick={() => { setSupOpen(false); onOpenSuppliers(); }}
                                className="inline-flex items-center gap-1 text-[#163376] font-bold hover:underline"
                              >
                                <Truck className="w-3.5 h-3.5" /> {t('মাস্টার ডেটা থেকে যোগ করুন', 'Manage in Master Data')}
                              </button>
                            )}
                          </div>
                        ) : (
                          filteredSuppliers.map((s) => {
                            const active = String(s.id) === String(form.supplierId);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setForm({ ...form, supplierId: String(s.id), supplier: s.name });
                                  setSupOpen(false);
                                }}
                                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-blue-50/70 transition ${
                                  active ? 'bg-blue-50 text-[#163376] font-bold' : 'text-slate-700'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-semibold">{s.name}</div>
                                  {(s.phone || s.contactPerson) && (
                                    <div className="text-[11px] text-slate-400 truncate">
                                      {[s.contactPerson, s.phone].filter(Boolean).join(' · ')}
                                    </div>
                                  )}
                                </div>
                                {active && <CheckCircle2 className="w-4 h-4 text-[#163376] shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
            <h2 className="font-extrabold text-base text-slate-900 border-b border-slate-100 pb-3">
              {t('পরিমাণ ও মূল্য নির্ধারণ', 'Quantity & Pricing')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('পরিমাণ (পিস)', 'Quantity')} *</label>
                <input
                  type="number"
                  min="1"
                  value={form.qty}
                  onChange={(e) => setForm({ ...form, qty: e.target.value })}
                  placeholder="100"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-[#163376]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('কেনা দাম (প্রতিটি)', 'Cost Each')} *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.cost}
                  onChange={(e) => setForm({ ...form, cost: e.target.value })}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-[#163376]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('বিক্রির দাম (প্রতিটি)', 'Sell Price Each')} *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-[#163376]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Live Purchase Summary Card */}
        <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
          <h3 className="font-extrabold text-base text-slate-900">{t('ক্রয় সারসংক্ষেপ', 'Purchase Preview')}</h3>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{t('মোট ক্রয় মূল্য', 'Total Cost')}</span>
              <span className="font-bold text-slate-900">{money(totalCost)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{t('সম্ভাব্য বিক্রি', 'Potential Sales')}</span>
              <span className="font-bold text-slate-900">{money(totalSale)}</span>
            </div>
            <div className="flex justify-between text-slate-600 pt-2 border-t border-slate-100">
              <span>{t('আনুমানিক লাভ', 'Est. Profit')}</span>
              <span className={`font-extrabold ${estProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {money(estProfit)} ({marginPct}%)
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-sm rounded-xl shadow-sm transition flex items-center justify-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            {t('স্টকে যোগ করুন', 'Add to Stock')}
          </button>
        </div>
      </form>
    </div>
  );
}

export function StockView({ t, api, go, onEdit, showToast, handleFail, initialFilter = 'all' }) {
  const [meds, setMeds] = useState([]);
  const [archivedMeds, setArchivedMeds] = useState([]);
  const [filterText, setFilterText] = useState('');
  const [tab, setTab] = useState(initialFilter);

  const load = async () => {
    try {
      const [active, archived] = await Promise.all([
        api('meds'),
        api('meds?archived=true'),
      ]);
      setMeds(active);
      setArchivedMeds(archived);
    } catch {}
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { setTab(initialFilter); }, [initialFilter]);

  const restore = async (id) => {
    try {
      await api(`meds/${id}/restore`, 'POST');
      showToast(t('ফিরিয়ে আনা হয়েছে', 'Restored'));
      load();
    } catch (e) { handleFail(e); }
  };

  const counts = useMemo(() => ({
    all: meds.length,
    healthy: meds.filter((m) => m.stock > m.reorderLevel).length,
    low: meds.filter((m) => m.stock > 0 && m.stock <= m.reorderLevel).length,
    out: meds.filter((m) => m.stock === 0).length,
    archived: archivedMeds.length,
  }), [meds, archivedMeds]);

  const displayed = useMemo(() => {
    const source = tab === 'archived' ? archivedMeds : meds;
    const q = filterText.trim().toLowerCase();
    return source
      .filter((m) => {
        if (tab === 'healthy') return m.stock > m.reorderLevel;
        if (tab === 'low') return m.stock > 0 && m.stock <= m.reorderLevel;
        if (tab === 'out') return m.stock === 0;
        return true;
      })
      .filter((m) => !q || m.name.toLowerCase().includes(q) || (m.generic || '').toLowerCase().includes(q));
  }, [meds, archivedMeds, tab, filterText]);

  const tabs = [
    ['all', t('সব ওষুধ', 'All Products'), counts.all],
    ['healthy', t('স্বাভাবিক', 'Healthy'), counts.healthy],
    ['low', t('কম স্টক', 'Low Stock'), counts.low],
    ['out', t('স্টক শেষ', 'Out of Stock'), counts.out],
    ['archived', t('সরানো ওষুধ', 'Archived'), counts.archived],
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#163376] uppercase tracking-wider">{t('ইনভেন্টরি ব্যবস্থাপনা', 'INVENTORY')}</div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">{t('স্টক ও ওষুধ তালিকা', 'Inventory Stock')}</h1>
        </div>
        <button
          onClick={() => go('buy')}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold flex items-center gap-2 shadow-xs transition"
        >
          <PlusCircle className="w-4 h-4" /> {t('নতুন স্টক যোগ', 'Add Stock')}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={t('ওষুধ বা জেনেরিক নাম দিয়ে খুঁজুন...', 'Search by medicine or generic name...')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#163376]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map(([id, label, count]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                tab === id
                  ? 'bg-[#163376] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>{label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                tab === id ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
              }`}>{count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {!displayed.length ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            <Package className="w-9 h-9 mx-auto mb-2 opacity-30" />
            {t('কোনো ওষুধ পাওয়া যায়নি', 'No medicines found in this category')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-3 px-4">{t('ওষুধের নাম', 'Product')}</th>
                  <th className="py-3 px-4">{t('জেনেরিক', 'Generic')}</th>
                  <th className="py-3 px-4 text-center">{t('সতর্ক সীমা', 'Reorder Level')}</th>
                  <th className="py-3 px-4 text-center">{t('বর্তমান স্টক', 'Stock Status')}</th>
                  <th className="py-3 px-4 text-right">{t('অ্যাকশন', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayed.map((m) => (
                  <tr key={m.id} className="hover:bg-blue-50/40 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{m.name}</td>
                    <td className="py-3.5 px-4 text-slate-500">{m.generic || '—'}</td>
                    <td className="py-3.5 px-4 text-center text-slate-600 font-semibold">{m.reorderLevel}</td>
                    <td className="py-3.5 px-4 text-center">
                      {tab === 'archived' ? (
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
                          {t('আর্কাইভড', 'Archived')}
                        </span>
                      ) : (
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                          m.stock === 0
                            ? 'bg-red-100 text-red-700'
                            : m.stock <= m.reorderLevel
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {m.stock === 0 ? t('শেষ (0)', 'Out (0)') : m.stock <= m.reorderLevel ? `${t('কম', 'Low')}: ${m.stock}` : `${m.stock} ${t('টি', 'pcs')}`}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {tab === 'archived' ? (
                        <button
                          onClick={() => restore(m.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> {t('ফিরিয়ে আনুন', 'Restore')}
                        </button>
                      ) : (
                        <button
                          onClick={() => onEdit(m.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#163376] hover:text-[#163376] font-bold text-xs transition"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> {t('ব্যাচ ও এডিট', 'Batches / Edit')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function EditMedView({ t, api, medId, go, showToast, handleFail }) {
  const [med, setMed] = useState(null);

  const load = () => api(`meds/${medId}`).then(setMed).catch(handleFail);
  useEffect(() => { if (medId) load(); }, [medId]);

  if (!med) return null;

  const saveMed = async () => {
    try {
      await api(`meds/${medId}`, 'PUT', { name: med.name, generic: med.generic, reorderLevel: med.reorderLevel });
      showToast(t('সেভ হয়েছে', 'Saved'));
    } catch (e) { handleFail(e); }
  };

  const saveBatch = async (b) => {
    try {
      await api(`batches/${b.id}`, 'PUT', {
        batchNo: b.batchNo, expiry: b.expiry, qty: Number(b.qty),
        cost: Number(b.cost), price: Number(b.price), reason: b.reason || 'correction'
      });
      showToast(t('ব্যাচ আপডেট হয়েছে', 'Batch updated'));
      load();
    } catch (e) { handleFail(e); }
  };

  const archive = async () => {
    if (!confirm(t('এই ওষুধ তালিকা থেকে সরাবেন?', 'Archive this medicine?'))) return;
    await api(`meds/${medId}/archive`, 'POST');
    showToast(t('সরানো হয়েছে', 'Archived'));
    go('stock');
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <button
        onClick={() => go('stock')}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#163376] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" /> {t('স্টক তালিকায় ফিরুন', 'Back to Inventory')}
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
            <h2 className="font-extrabold text-base text-slate-900">{t('ওষুধের তথ্য', 'Medicine Details')}</h2>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t('ওষুধের নাম', 'Medicine Name')}</label>
              <input value={med.name} onChange={(e) => setMed({ ...med, name: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t('জেনেরিক নাম', 'Generic Name')}</label>
              <input value={med.generic || ''} onChange={(e) => setMed({ ...med, generic: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t('সতর্ক সীমা (Reorder Level)', 'Reorder Warning Level')}</label>
              <input type="number" value={med.reorderLevel} onChange={(e) => setMed({ ...med, reorderLevel: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300" />
            </div>
            <button onClick={saveMed} className="w-full py-2.5 bg-[#163376] hover:bg-blue-900 text-white font-bold rounded-xl text-sm transition">
              {t('তথ্য সেভ করুন', 'Save Details')}
            </button>
          </div>

          <div className="bg-red-50 p-4 rounded-2xl border border-red-200 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-red-800">{t('তালিকা থেকে আড়াল করতে চান?', 'Hide from active inventory?')}</span>
            <button onClick={archive} className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shrink-0">
              <Archive className="w-3.5 h-3.5" /> {t('আর্কাইভ', 'Archive')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h3 className="font-extrabold text-base text-slate-900">{t('সক্রিয় ব্যাচসমূহ', 'Active Batches')} ({med.batches.length})</h3>
          {!med.batches.length ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400 text-sm">
              {t('কোনো সক্রিয় ব্যাচ নেই', 'No active batches with remaining stock')}
            </div>
          ) : med.batches.map((b, idx) => (
            <div key={b.id} className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">{t('ব্যাচ', 'Batch')}</label>
                  <input value={b.batchNo} onChange={(e) => {
                    const copy = [...med.batches]; copy[idx].batchNo = e.target.value; setMed({ ...med, batches: copy });
                  }} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">{t('মেয়াদ', 'Expiry')}</label>
                  <input type="date" value={b.expiry} onChange={(e) => {
                    const copy = [...med.batches]; copy[idx].expiry = e.target.value; setMed({ ...med, batches: copy });
                  }} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">{t('পরিমাণ', 'Qty')}</label>
                  <input type="number" value={b.qty} onChange={(e) => {
                    const copy = [...med.batches]; copy[idx].qty = e.target.value; setMed({ ...med, batches: copy });
                  }} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">{t('কেনা দাম', 'Cost')}</label>
                  <input type="number" step="0.01" value={b.cost} onChange={(e) => {
                    const copy = [...med.batches]; copy[idx].cost = e.target.value; setMed({ ...med, batches: copy });
                  }} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">{t('বিক্রি দাম', 'Price')}</label>
                  <input type="number" step="0.01" value={b.price} onChange={(e) => {
                    const copy = [...med.batches]; copy[idx].price = e.target.value; setMed({ ...med, batches: copy });
                  }} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold" />
                </div>
              </div>
              <div className="flex justify-end">
                <button onClick={() => saveBatch(b)} className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs transition">
                  {t('ব্যাচ আপডেট করুন', 'Save Batch')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ExpiryView({ t, api, showToast, handleFail, initialFilter = 'all' }) {
  const [batches, setBatches] = useState([]);
  const [tab, setTab] = useState(initialFilter);

  const load = () => api('batches').then(setBatches).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => { setTab(initialFilter); }, [initialFilter]);

  const writeOff = async (id) => {
    if (!confirm(t('মেয়াদোত্তীর্ণ ব্যাচ স্টক থেকে বাদ দেবেন?', 'Remove expired batch from stock?'))) return;
    try {
      await api(`batches/${id}/writeoff`, 'POST');
      showToast(t('ব্যাচ বাদ দেওয়া হয়েছে', 'Expired batch written off'));
      load();
    } catch (e) { handleFail(e); }
  };

  const counts = useMemo(() => ({
    all: batches.length,
    expired: batches.filter((b) => b.daysLeft < 0).length,
    critical: batches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 30).length,
    soon: batches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 90).length,
    healthy: batches.filter((b) => b.daysLeft > 90).length,
  }), [batches]);

  const filtered = useMemo(() => {
    if (tab === 'expired') return batches.filter((b) => b.daysLeft < 0);
    if (tab === 'critical') return batches.filter((b) => b.daysLeft <= 30);
    if (tab === 'soon') return batches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 90);
    if (tab === 'healthy') return batches.filter((b) => b.daysLeft > 90);
    return batches;
  }, [batches, tab]);

  const tabs = [
    ['all', t('সব ব্যাচ', 'All Batches'), counts.all],
    ['expired', t('মেয়াদ শেষ', 'Expired'), counts.expired],
    ['critical', t('৩০ দিনের মধ্যে', '≤ 30 Days'), counts.critical + counts.expired],
    ['soon', t('৯০ দিনের মধ্যে', '≤ 90 Days'), counts.soon],
    ['healthy', t('নিরাপদ (>৯০ দিন)', 'Healthy (>90d)'), counts.healthy],
  ];

  return (
    <div className="space-y-5">
      <div>
        <div className="text-xs font-bold text-[#163376] uppercase tracking-wider">{t('মেয়াদ ও FEFO পর্যবেক্ষণ', 'EXPIRY & QUARANTINE')}</div>
        <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">{t('মেয়াদ ট্র্যাকার', 'Expiry Tracker')}</h1>
      </div>

      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-wrap gap-2">
        {tabs.map(([id, label, count]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              tab === id ? 'bg-[#163376] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>{label}</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${tab === id ? 'bg-white/20 text-white' : 'bg-white text-slate-700'}`}>
              {count}
            </span>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {!filtered.length ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            <CheckCircle2 className="w-9 h-9 mx-auto mb-2 opacity-30 text-emerald-500" />
            {t('এই বিভাগে কোনো ব্যাচ নেই', 'No batches in this category')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((b) => {
              const d = b.daysLeft;
              const stripe = d < 0 ? 'border-l-4 border-l-red-500' : d <= 90 ? 'border-l-4 border-l-amber-400' : 'border-l-4 border-l-emerald-500';
              const statusClass = d < 0 ? 'bg-red-100 text-red-700' : d <= 90 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800';
              const statusText = d < 0 ? t('মেয়াদ শেষ', 'Expired') : d <= 90 ? `${d} ${t('দিন বাকি', 'days left')}` : `${d} ${t('দিন', 'days')}`;
              return (
                <div key={b.id} className={`${stripe} p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/80 transition`}>
                  <div>
                    <div className="font-bold text-slate-900">{b.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {t('ব্যাচ', 'Batch')}: <span className="font-mono font-semibold">{b.batchNo || '—'}</span> · {t('মেয়াদ', 'Exp')}: <b>{b.expiry}</b> · {b.qty} {t('টি', 'pcs')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${statusClass}`}>{statusText}</span>
                    {d < 0 && (
                      <button
                        onClick={() => writeOff(b.id)}
                        className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> {t('বাদ দিন', 'Write Off')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
