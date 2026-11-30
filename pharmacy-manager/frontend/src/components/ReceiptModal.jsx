import React, { useEffect } from 'react';
import { Printer, X, Receipt } from 'lucide-react';
import { money } from '../utils/format';

export default function ReceiptModal({ t, receipt, cfg, onClose }) {
  useEffect(() => {
    if (!receipt) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receipt, onClose]);

  if (!receipt) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs print:static print:bg-transparent print:p-0 print:block"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-0 print:max-w-none print:rounded-none">
        {/* Modal Header (hidden when printing) */}
        <div className="noprint px-5 py-3.5 bg-[#163376] text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Receipt className="w-4 h-4 text-emerald-300" />
            <span>{t('রসিদ প্রিভিউ', 'Receipt Preview')} · POS-{receipt.id}</span>
          </div>
          <button
            onClick={onClose}
            aria-label={t('বন্ধ করুন', 'Close')}
            className="p-1.5 rounded-lg hover:bg-white/15 text-blue-100 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 font-mono text-sm max-h-[70vh] overflow-y-auto print:max-h-none print:overflow-visible">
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

        {/* Modal Footer Actions (hidden when printing) */}
        <div className="noprint px-5 py-4 bg-slate-50 border-t border-slate-100 flex items-center gap-3">
          <button
            onClick={() => window.print()}
            className="flex-1 py-2.5 bg-[#163376] hover:bg-blue-900 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition"
          >
            <Printer className="w-4 h-4" />
            {t('রসিদ প্রিন্ট', 'Print Receipt')}
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-sm rounded-xl transition"
          >
            {t('বন্ধ করুন', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
}
