import React, { useState, useEffect } from 'react';
import { X, Settings, Lock, Save, Download, CheckCircle2 } from 'lucide-react';
import { ERR_MAP } from '../utils/format';

export default function SettingsModal({ t, open, onClose, cfg, user, api, onSaved, showToast, handleFail }) {
  const [tab, setTab] = useState('general'); // 'general' | 'password'
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passSaving, setPassSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      ShopName: cfg.ShopName || 'হলিস্টিক হারবাল মেডিকেল সেন্টার',
      Address: cfg.Address || '',
      Phone: cfg.Phone || '',
      LicenseNo: cfg.LicenseNo || '',
      GoogleClientId: cfg.GoogleClientId || '',
      BackupTime: cfg.BackupTime || '21:30',
      BackupTo: cfg.BackupTo || '',
      SmtpHost: cfg.SmtpHost || '',
      SmtpPort: cfg.SmtpPort || '587',
      SmtpUser: cfg.SmtpUser || '',
      SmtpPass: '',
    });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  }, [open, cfg]);

  if (!open) return null;

  const saveGeneral = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('settings', 'PUT', form);
      showToast(t('সেটিংস সংরক্ষণ করা হয়েছে', 'Settings saved'));
      await onSaved?.();
      onClose();
    } catch (err) {
      handleFail(err);
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast(t(...ERR_MAP.passwords_mismatch), true);
      return;
    }
    setPassSaving(true);
    try {
      await api('auth/change-password', 'POST', {
        currentPassword: user?.hasPassword ? currentPassword : '',
        newPassword,
      });
      showToast(t('পাসওয়ার্ড পরিবর্তন করা হয়েছে', 'Password updated'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      handleFail(err);
    } finally {
      setPassSaving(false);
    }
  };

  const runManualBackup = async () => {
    try {
      await api('backup/run', 'POST');
      showToast(t('ব্যাকআপ সম্পন্ন হয়েছে', 'Backup completed'));
      await onSaved?.();
    } catch (err) {
      handleFail(err);
    }
  };

  return (
    <div
      className="noprint fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-3.5 bg-[#163376] text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Settings className="w-4 h-4 text-emerald-300" />
            <span>{t('সেটিংস ও অ্যাকাউন্ট', 'Settings & Account')}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 text-blue-100 hover:text-white transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-slate-200 flex gap-2 bg-slate-50">
          <button
            type="button"
            onClick={() => setTab('general')}
            className={`px-3.5 py-2 rounded-t-xl text-xs font-extrabold border-b-2 transition ${
              tab === 'general' ? 'border-[#163376] text-[#163376] bg-white' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t('প্রতিষ্ঠান ও Google Auth', 'Shop & Google Auth')}
          </button>
          <button
            type="button"
            onClick={() => setTab('password')}
            className={`px-3.5 py-2 rounded-t-xl text-xs font-extrabold border-b-2 transition ${
              tab === 'password' ? 'border-[#163376] text-[#163376] bg-white' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {user?.hasPassword ? t('পাসওয়ার্ড পরিবর্তন', 'Change Password') : t('পাসওয়ার্ড সেট করুন', 'Set Password')}
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'general' ? (
            <form onSubmit={saveGeneral} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t('ফার্মেসির নাম', 'Shop Name')}</label>
                  <input
                    value={form.ShopName || ''}
                    onChange={(e) => setForm({ ...form, ShopName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t('ফোন', 'Phone')}</label>
                  <input
                    value={form.Phone || ''}
                    onChange={(e) => setForm({ ...form, Phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t('লাইসেন্স নং', 'License No')}</label>
                  <input
                    value={form.LicenseNo || ''}
                    onChange={(e) => setForm({ ...form, LicenseNo: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t('ঠিকানা', 'Address')}</label>
                  <input
                    value={form.Address || ''}
                    onChange={(e) => setForm({ ...form, Address: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('Google OAuth Client ID (Google লগইনের জন্য)', 'Google OAuth Client ID (for Google Sign-In)')}
                </label>
                <input
                  value={form.GoogleClientId || ''}
                  onChange={(e) => setForm({ ...form, GoogleClientId: e.target.value })}
                  placeholder="xxxxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {t('সার্ভারে GOOGLE_CLIENT_ID সেট করা না থাকলে এখান থেকেও সেভ করতে পারবেন।', 'Used if GOOGLE_CLIENT_ID is not set in backend/.env.')}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t('দৈনিক ব্যাকআপ সময়', 'Daily Backup Time')}</label>
                  <input
                    type="time"
                    value={form.BackupTime || '21:30'}
                    onChange={(e) => setForm({ ...form, BackupTime: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t('ব্যাকআপ ইমেইল', 'Backup Email To')}</label>
                  <input
                    type="email"
                    value={form.BackupTo || ''}
                    onChange={(e) => setForm({ ...form, BackupTo: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">SMTP Host</label>
                  <input
                    value={form.SmtpHost || ''}
                    onChange={(e) => setForm({ ...form, SmtpHost: e.target.value })}
                    placeholder="smtp.gmail.com"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">SMTP Port</label>
                  <input
                    value={form.SmtpPort || '587'}
                    onChange={(e) => setForm({ ...form, SmtpPort: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">SMTP User</label>
                  <input
                    value={form.SmtpUser || ''}
                    onChange={(e) => setForm({ ...form, SmtpUser: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">SMTP Password</label>
                  <input
                    type="password"
                    value={form.SmtpPass || ''}
                    onChange={(e) => setForm({ ...form, SmtpPass: e.target.value })}
                    placeholder={cfg.HasSmtpPass === '1' ? '•••••••• (saved)' : ''}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={runManualBackup}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> {t('এখনই ব্যাকআপ নিন', 'Run Backup Now')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#163376] hover:bg-blue-900 disabled:opacity-60 text-white font-extrabold text-xs inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" /> {saving ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('সংরক্ষণ করুন', 'Save Settings')}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={savePassword} className="space-y-4">
              {user?.hasPassword && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('বর্তমান পাসওয়ার্ড', 'Current Password')}</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('নতুন পাসওয়ার্ড', 'New Password')}</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{t('নতুন পাসওয়ার্ড নিশ্চিত করুন', 'Confirm New Password')}</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={passSaving}
                className="w-full py-2.5 rounded-xl bg-[#163376] hover:bg-blue-900 disabled:opacity-60 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {passSaving ? t('আপডেট হচ্ছে...', 'Updating...') : t('পাসওয়ার্ড সংরক্ষণ করুন', 'Update Password')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
