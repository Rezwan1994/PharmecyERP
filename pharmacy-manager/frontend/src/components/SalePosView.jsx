import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search, ShoppingCart, Trash2, Plus, Minus, CheckCircle2, Sparkles, Banknote
} from 'lucide-react';
import { money, ERR_MAP } from '../utils/format';

export default function SalePosView({ t, api, showToast, handleFail, onComplete }) {
  const [query, setQuery] = useState('');
  const [allMeds, setAllMeds] = useState([]);
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [cart, setCart] = useState([]);
  const [subtotal, setSubtotal] = useState(0);
  const [discount, setDiscount] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    api('meds').then(setAllMeds).catch(() => {});
  }, []);

  const filteredMeds = useMemo(() => {
    const clean = query.trim().replace(/\s*\*\s*\d*$/, '').toLowerCase();
    return allMeds
      .filter((m) => (!onlyInStock || m.stock > 0))
      .filter((m) =>
        !clean ||
        m.name.toLowerCase().includes(clean) ||
        (m.generic || '').toLowerCase().includes(clean)
      )
      .slice(0, 18);
  }, [allMeds, query, onlyInStock]);

  const syncCartWithServer = async (nextCart) => {
    if (!nextCart.length) {
      setCart([]);
      setSubtotal(0);
      return;
    }
    const preview = await api('sales/preview', 'POST', {
      items: nextCart.map((c) => ({ medicineId: c.medId, qty: c.qty })),
      discount: 0,
    });
    const updated = nextCart.map((c) => {
      const line = preview.lines.find((x) => x.medicineId === c.medId);
      return { ...c, total: line ? line.total : 0 };
    });
    setCart(updated);
    setSubtotal(preview.subtotal);
  };

  const addToCart = async (med, addQty = 1) => {
    const existing = cart.find((c) => c.medId === med.id);
    const nextCart = existing
      ? cart.map((c) => (c.medId === med.id ? { ...c, qty: c.qty + addQty } : c))
      : [...cart, { medId: med.id, name: med.name, generic: med.generic, stock: med.stock, qty: addQty, total: 0 }];

    try {
      await syncCartWithServer(nextCart);
      inputRef.current?.focus();
    } catch (e) {
      handleFail(e);
    }
  };

  const updateQty = async (medId, newQty) => {
    if (!newQty || newQty < 1) {
      const next = cart.filter((c) => c.medId !== medId);
      return syncCartWithServer(next);
    }
    const next = cart.map((c) => (c.medId === medId ? { ...c, qty: newQty } : c));
    try {
      await syncCartWithServer(next);
    } catch (e) {
      handleFail(e);
    }
  };

  const handleQuickEnter = async (e) => {
    if (e.key !== 'Enter') return;
    const match = query.trim().match(/^(.*?)\s*\*\s*(\d+)$/);
    const name = match ? match[1] : query.trim();
    const qty = match ? Math.max(1, Number(match[2])) : 1;
    if (!name) return;
    try {
      const list = await api('meds?q=' + encodeURIComponent(name));
      const found = list.find((x) => x.stock > 0);
      if (!found) return showToast(t('ওষুধ পাওয়া যায়নি বা স্টক নেই', 'Not found or out of stock'), true);
      await addToCart(found, qty);
      setQuery('');
    } catch (err) {
      handleFail(err);
    }
  };

  const completeSale = async () => {
    if (!cart.length) return showToast(t(...ERR_MAP.empty_cart), true);
    setSubmitting(true);
    try {
      const sale = await api('sales', 'POST', {
        items: cart.map((c) => ({ medicineId: c.medId, qty: c.qty })),
        discount: Number(discount) || 0,
      });
      onComplete(sale);
    } catch (e) {
      handleFail(e);
    } finally {
      setSubmitting(false);
    }
  };

  const cleanDiscount = Math.max(0, Number(discount) || 0);
  const grandTotal = Math.max(0, subtotal - cleanDiscount);
  const cashVal = Number(cashReceived);
  const hasCashInput = cashReceived !== '' && !Number.isNaN(cashVal);
  const changeDue = hasCashInput ? cashVal - grandTotal : 0;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#163376] uppercase tracking-wider">
            {t('পয়েন্ট অব সেল (FEFO)', 'POINT OF SALE · FEFO ENABLED')}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            {t('নতুন বিক্রি ও বিলিং', 'New Sales Order')}
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> {t('শর্টকাট: napa*10 + Enter', 'Shortcut: napa*10 + Enter')}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Quick Search + Interactive Medicine Grid */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleQuickEnter}
                  placeholder={t('ওষুধের নাম লিখুন (যেমন: napa*10)...', 'Search medicine or type napa*10 + Enter...')}
                  className="w-full pl-11 pr-4 py-3 text-sm sm:text-base rounded-xl border border-slate-300 focus:outline-none focus:border-[#163376] focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <button
                type="button"
                onClick={() => setOnlyInStock(!onlyInStock)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition shrink-0 ${
                  onlyInStock
                    ? 'bg-[#163376] text-white border-[#163376]'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {onlyInStock ? t('শুধু স্টকে থাকা', 'In Stock Only') : t('সব ওষুধ', 'All Items')}
              </button>
            </div>

            {/* Quick-Pick Medicine Catalog Cards */}
            {!filteredMeds.length ? (
              <div className="py-10 text-center text-slate-400 text-sm">
                {t('কোনো ওষুধ পাওয়া যায়নি', 'No matching medicines found')}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 pt-1">
                {filteredMeds.map((m) => {
                  const inCart = cart.find((c) => c.medId === m.id);
                  const disabled = m.stock <= 0;
                  return (
                    <button
                      key={m.id}
                      disabled={disabled}
                      onClick={() => addToCart(m, 1)}
                      className={`text-left p-3.5 rounded-xl border transition-all relative flex flex-col justify-between min-h-[92px] ${
                        disabled
                          ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed'
                          : inCart
                            ? 'bg-blue-50/70 border-[#163376] shadow-xs'
                            : 'bg-white border-slate-200 hover:border-[#163376] hover:bg-blue-50/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">{m.name}</div>
                          <div className="text-[11px] text-slate-500 truncate">{m.generic || '—'}</div>
                        </div>
                        {inCart && (
                          <span className="px-2 py-0.5 rounded-full bg-[#163376] text-white text-[11px] font-extrabold shrink-0">
                            ×{inCart.qty}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          m.stock === 0
                            ? 'bg-red-100 text-red-700'
                            : m.stock <= m.reorderLevel
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {m.stock === 0 ? t('শেষ', 'Out') : `${t('স্টক', 'Stock')}: ${m.stock}`}
                        </span>
                        {!disabled && (
                          <span className="text-xs font-bold text-[#163376] flex items-center gap-0.5">
                            <Plus className="w-3.5 h-3.5" /> {t('যোগ', 'Add')}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Sticky Live Bill & Payment Summary */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          {/* Line Items Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-[#163376]" />
                {t('বিলের তালিকা', 'Line Items')}
              </h2>
              {cart.length > 0 && (
                <button
                  onClick={() => syncCartWithServer([])}
                  className="text-xs font-bold text-red-600 hover:underline"
                >
                  {t('সব মুছুন', 'Clear All')}
                </button>
              )}
            </div>

            {!cart.length ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400 text-sm">
                <ShoppingCart className="w-9 h-9 mb-2 opacity-30" />
                <p>{t('বাম পাশ থেকে ওষুধ সিলেক্ট করুন', 'Click any medicine on the left to add')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto pr-1">
                {cart.map((c) => (
                  <div key={c.medId} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm text-slate-900 truncate">{c.name}</div>
                      <div className="text-xs text-slate-500">{money(c.total / c.qty)} × {c.qty}</div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => updateQty(c.medId, c.qty - 1)}
                        className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={c.qty}
                        onChange={(e) => updateQty(c.medId, Math.floor(Number(e.target.value)))}
                        className="w-12 h-8 text-center font-extrabold text-sm border border-slate-200 rounded-lg"
                      />
                      <button
                        onClick={() => updateQty(c.medId, c.qty + 1)}
                        className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="font-extrabold text-sm text-slate-900 w-20 text-right shrink-0">
                      {money(c.total)}
                    </div>
                    <button
                      onClick={() => updateQty(c.medId, 0)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Order Summary & Payment Calculator */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">{t('সাবটোটাল', 'Subtotal')}</label>
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800">
                  {money(subtotal)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">{t('ছাড় (৳)', 'Discount (৳)')}</label>
                <input
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-900 focus:outline-none focus:border-[#163376]"
                />
              </div>
            </div>

            {/* Quick Discount Chips */}
            <div className="flex flex-wrap gap-1.5">
              {[0, 5, 10, 20, 50].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiscount(d === 0 ? '' : String(d))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                    (Number(discount) || 0) === d
                      ? 'bg-[#163376] text-white border-[#163376]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {d === 0 ? t('ছাড় নেই', 'No Discount') : `−৳${d}`}
                </button>
              ))}
            </div>

            {/* Cash Received & Change Helper */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1 flex items-center gap-1">
                  <Banknote className="w-3.5 h-3.5" /> {t('জমা নগদ (৳)', 'Cash Received')}
                </label>
                <input
                  type="number"
                  min="0"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder={String(grandTotal)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-900 focus:outline-none focus:border-[#163376]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  {changeDue < 0 ? t('বাকি', 'Short') : t('ফেরত (Change)', 'Change Due')}
                </label>
                <div className={`px-3.5 py-2.5 rounded-xl border font-extrabold ${
                  !hasCashInput
                    ? 'bg-slate-50 border-slate-200 text-slate-400'
                    : changeDue >= 0
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}>
                  {hasCashInput ? money(Math.abs(changeDue)) : '৳0'}
                </div>
              </div>
            </div>

            {/* Grand Total Display */}
            <div className="p-4 rounded-2xl bg-[#163376] text-white flex items-center justify-between">
              <div>
                <div className="text-xs text-blue-200 font-semibold">{t('সর্বমোট বিল', 'Grand Total')}</div>
                <div className="text-3xl font-extrabold tracking-tight mt-0.5">{money(grandTotal)}</div>
              </div>
              <button
                onClick={completeSale}
                disabled={submitting}
                className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white font-extrabold text-sm shadow-lg transition flex items-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                {t('বিক্রি সম্পন্ন', 'Confirm Order')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
