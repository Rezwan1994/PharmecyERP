import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, PlusCircle, Eye, Edit3, Trash2, Truck, Phone, Mail, MapPin, User, X, Package, CheckCircle2
} from 'lucide-react';

const EMPTY_FORM = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
};

export default function SuppliersView({ t, api, showToast, handleFail }) {
  const [suppliers, setSuppliers] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [formModal, setFormModal] = useState(null); // null | { mode: 'add' | 'edit', id?: number }
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [viewItem, setViewItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const list = await api('suppliers');
      setSuppliers(list);
    } catch (e) {
      handleFail(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      s.name.toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q) ||
      (s.contactPerson || '').toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q)
    );
  }, [suppliers, query]);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setFormModal({ mode: 'add' });
  };

  const openEdit = (s) => {
    setForm({
      name: s.name || '',
      contactPerson: s.contactPerson || '',
      phone: s.phone || '',
      email: s.email || '',
      address: s.address || '',
      notes: s.notes || '',
    });
    setFormModal({ mode: 'edit', id: s.id });
  };

  const submitForm = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (formModal.mode === 'add') {
        await api('suppliers', 'POST', form);
        showToast(t('নতুন সরবরাহকারী যোগ হয়েছে', 'Supplier added'));
      } else {
        await api(`suppliers/${formModal.id}`, 'PUT', form);
        showToast(t('সরবরাহকারী আপডেট হয়েছে', 'Supplier updated'));
      }
      setFormModal(null);
      load();
    } catch (err) {
      handleFail(err);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api(`suppliers/${deleteTarget.id}`, 'DELETE');
      showToast(t('সরবরাহকারী মুছে ফেলা হয়েছে', 'Supplier deleted'));
      setDeleteTarget(null);
      if (viewItem?.id === deleteTarget.id) setViewItem(null);
      load();
    } catch (err) {
      handleFail(err);
    }
  };

  const totalBatches = suppliers.reduce((acc, s) => acc + (s.batchCount || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#163376] uppercase tracking-wider">
            {t('মাস্টার ডেটা · সরবরাহকারী', 'MASTER DATA · SUPPLIERS')}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            {t('সরবরাহকারী তালিকা', 'Suppliers Directory')}
          </h1>
        </div>
        <button
          onClick={openAdd}
          className="px-4 py-2.5 rounded-xl bg-[#163376] hover:bg-blue-900 text-white text-sm font-bold flex items-center gap-2 shadow-xs transition"
        >
          <PlusCircle className="w-4 h-4" />
          {t('নতুন সরবরাহকারী', 'Add Supplier')}
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">{t('মোট সরবরাহকারী', 'Total Suppliers')}</div>
            <div className="text-2xl font-extrabold text-[#163376] mt-1">{suppliers.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#163376] flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">{t('ফোন নম্বরসহ', 'With Phone Contact')}</div>
            <div className="text-2xl font-extrabold text-teal-600 mt-1">
              {suppliers.filter((s) => Boolean(s.phone)).length}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <Phone className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500">{t('সংযুক্ত ক্রয় ব্যাচ', 'Linked Stock Batches')}</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{totalBatches}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('সরবরাহকারীর নাম, ফোন বা প্রতিনিধির নাম দিয়ে খুঁজুন...', 'Search by supplier name, phone, email, or contact person...')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#163376]"
          />
        </div>
      </div>

      {/* Suppliers Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm">{t('লোড হচ্ছে...', 'Loading suppliers...')}</div>
        ) : !filtered.length ? (
          <div className="p-12 text-center text-slate-400 text-sm space-y-3">
            <Truck className="w-10 h-10 mx-auto opacity-30" />
            <p>{t('কোনো সরবরাহকারী পাওয়া যায়নি', 'No suppliers found')}</p>
            {suppliers.length === 0 && (
              <button
                onClick={openAdd}
                className="px-4 py-2 rounded-xl bg-[#163376] text-white text-xs font-bold hover:bg-blue-900 transition"
              >
                + {t('প্রথম সরবরাহকারী যোগ করুন', 'Add Your First Supplier')}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-3 px-4">{t('সরবরাহকারীর নাম', 'Supplier Name')}</th>
                  <th className="py-3 px-4">{t('প্রতিনিধি', 'Contact Person')}</th>
                  <th className="py-3 px-4">{t('ফোন ও ইমেইল', 'Phone & Email')}</th>
                  <th className="py-3 px-4 text-center">{t('ব্যাচ', 'Batches')}</th>
                  <th className="py-3 px-4 text-right">{t('অ্যাকশন', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-blue-50/40 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{s.name}</div>
                      {s.address && <div className="text-xs text-slate-400 truncate max-w-[260px]">{s.address}</div>}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{s.contactPerson || '—'}</td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-800 font-medium">{s.phone || '—'}</div>
                      {s.email && <div className="text-xs text-slate-400">{s.email}</div>}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#163376]">
                        {s.batchCount || 0}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setViewItem(s)}
                          title={t('বিস্তারিত দেখুন', 'View')}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#163376] hover:text-[#163376] text-xs font-bold inline-flex items-center gap-1 transition"
                        >
                          <Eye className="w-3.5 h-3.5" /> {t('দেখুন', 'View')}
                        </button>
                        <button
                          onClick={() => openEdit(s)}
                          title={t('এডিট', 'Edit')}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-teal-600 hover:text-teal-700 text-xs font-bold inline-flex items-center gap-1 transition"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> {t('এডিট', 'Edit')}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(s)}
                          title={t('মুছুন', 'Delete')}
                          className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1 transition"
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

      {/* Add / Edit Supplier Modal */}
      {formModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
          onClick={(e) => { if (e.target === e.currentTarget) setFormModal(null); }}
        >
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-[#163376] text-white flex items-center justify-between">
              <div className="font-extrabold text-sm flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-300" />
                {formModal.mode === 'add' ? t('নতুন সরবরাহকারী যোগ', 'Add New Supplier') : t('সরবরাহকারী তথ্য এডিট', 'Edit Supplier')}
              </div>
              <button onClick={() => setFormModal(null)} className="p-1 rounded-lg hover:bg-white/15">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={submitForm} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('সরবরাহকারীর নাম', 'Supplier Name')} *</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Beximco Pharmaceuticals Ltd."
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#163376]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">{t('প্রতিনিধির নাম', 'Contact Person')}</label>
                  <input
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    placeholder="e.g. Md. Karim"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#163376]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">{t('ফোন নম্বর', 'Phone')}</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#163376]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">{t('ইমেইল', 'Email')}</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="orders@supplier.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#163376]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">{t('ঠিকানা', 'Address')}</label>
                  <input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Dhaka, Bangladesh"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#163376]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('নোট (ঐচ্ছিক)', 'Notes (Optional)')}</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder={t('পেমেন্ট শর্ত বা অতিরিক্ত তথ্য...', 'Payment terms, delivery schedule, etc.')}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#163376]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setFormModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-50"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#163376] hover:bg-blue-900 disabled:opacity-60 text-white font-bold text-sm flex items-center gap-1.5 transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {formModal.mode === 'add' ? t('যোগ করুন', 'Save Supplier') : t('আপডেট করুন', 'Update Supplier')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Supplier Modal */}
      {viewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
          onClick={(e) => { if (e.target === e.currentTarget) setViewItem(null); }}
        >
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-[#163376] text-white flex items-center justify-between">
              <div className="font-extrabold text-sm flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-300" />
                {t('সরবরাহকারীর বিস্তারিত', 'Supplier Details')}
              </div>
              <button onClick={() => setViewItem(null)} className="p-1 rounded-lg hover:bg-white/15">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{viewItem.name}</h3>
                <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#163376] text-xs font-bold">
                  <Package className="w-3.5 h-3.5" /> {viewItem.batchCount || 0} {t('টি ক্রয় ব্যাচ', 'purchase batches')}
                </span>
              </div>

              <div className="space-y-2.5 text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2.5 text-slate-700">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{viewItem.contactPerson || t('প্রতিনিধি নির্ধারিত নেই', 'No contact person')}</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{viewItem.phone || '—'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{viewItem.email || '—'}</span>
                </div>
                <div className="flex items-start gap-2.5 text-slate-700">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>{viewItem.address || '—'}</span>
                </div>
              </div>

              {viewItem.notes && (
                <div className="text-xs text-slate-600 bg-amber-50/70 border border-amber-100 p-3 rounded-xl">
                  <div className="font-bold text-amber-800 mb-0.5">{t('নোট', 'Notes')}</div>
                  {viewItem.notes}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  onClick={() => { const s = viewItem; setViewItem(null); openEdit(s); }}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" /> {t('এডিট করুন', 'Edit')}
                </button>
                <button
                  onClick={() => setViewItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
                >
                  {t('বন্ধ করুন', 'Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Supplier Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
          onClick={(e) => { if (e.target === e.currentTarget) setDeleteTarget(null); }}
        >
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900">{t('সরবরাহকারী মুছবেন?', 'Delete Supplier?')}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {t('আপনি কি নিশ্চিত যে', 'Are you sure you want to delete')}{' '}
                  <b className="text-slate-800">{deleteTarget.name}</b>?{' '}
                  {t('পূর্বের স্টক ব্যাচগুলোর তথ্য সংরক্ষিত থাকবে।', 'Existing stock batches will retain their historical name.')}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
              >
                {t('বাতিল', 'Cancel')}
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs"
              >
                {t('মুছে ফেলুন', 'Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
