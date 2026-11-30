import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mail, Lock, User, Eye, EyeOff, ArrowRight, ShieldCheck,
  KeyRound, CheckCircle2, AlertCircle, ArrowLeft
} from 'lucide-react';
import { ERR_MAP } from '../utils/format';

function GoogleLogoIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function AuthView({ t, lang, toggleLang, shopName, googleClientId, onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetStep, setResetStep] = useState('request'); // 'request' | 'verify'
  const [devCodeHint, setDevCodeHint] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const googleBtnRef = useRef(null);

  const displayShopName = shopName || 'হলিস্টিক হারবাল মেডিকেল সেন্টার';

  const translateErr = useCallback((code) => {
    const pair = ERR_MAP[code];
    return pair ? t(...pair) : (code || t('সমস্যা হয়েছে, আবার চেষ্টা করুন', 'Something went wrong'));
  }, [t]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setInfo('');
    setPassword('');
    setConfirmPassword('');
    setResetCode('');
    setResetStep('request');
    setDevCodeHint('');
  };

  const postAuth = async (endpoint, payload) => {
    const res = await fetch(`/api/auth/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      throw new Error(data.error || 'error');
    }
    return data;
  };

  const handleGoogleCredential = useCallback(async (response) => {
    if (!response?.credential) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const data = await postAuth('google', { credential: response.credential });
      onAuthSuccess(data.token, data.user);
    } catch (err) {
      setError(translateErr(err.message));
    } finally {
      setLoading(false);
    }
  }, [onAuthSuccess, translateErr]);

  useEffect(() => {
    if (!googleClientId || mode === 'forgot') {
      setGoogleReady(false);
      return;
    }

    let cancelled = false;

    const initGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;
      try {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleCredential,
        });
        googleBtnRef.current.innerHTML = '';
        const width = Math.min(380, Math.max(260, googleBtnRef.current.parentElement?.clientWidth || 340));
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          width,
          text: mode === 'register' ? 'signup_with' : 'continue_with',
          locale: lang === 'bn' ? 'bn' : 'en',
        });
        setGoogleReady(true);
      } catch {
        setGoogleReady(false);
      }
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return () => { cancelled = true; };
    }

    const existingScript = document.querySelector('script[data-gsi-client="1"]');
    if (existingScript) {
      existingScript.addEventListener('load', initGoogleButton);
      return () => {
        cancelled = true;
        existingScript.removeEventListener('load', initGoogleButton);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.gsiClient = '1';
    script.onload = initGoogleButton;
    script.onerror = () => { if (!cancelled) setGoogleReady(false); };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [googleClientId, mode, lang, handleGoogleCredential]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const data = await postAuth('login', { email, password });
      onAuthSuccess(data.token, data.user);
    } catch (err) {
      setError(translateErr(err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (password !== confirmPassword) {
      setError(translateErr('passwords_mismatch'));
      return;
    }
    setLoading(true);
    try {
      const data = await postAuth('register', { name, email, password });
      onAuthSuccess(data.token, data.user);
    } catch (err) {
      setError(translateErr(err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotRequest = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setDevCodeHint('');
    setLoading(true);
    try {
      const data = await postAuth('forgot-password', { email });
      setResetStep('verify');
      if (data.delivery === 'dev_preview' && data.devCode) {
        setDevCodeHint(data.devCode);
        setInfo(t('ইমেইল সার্ভার সেটআপ না থাকায় ডেভেলপমেন্ট কোড নিচে দেখানো হয়েছে।', 'SMTP not configured; development reset code shown below.'));
      } else {
        setInfo(t('আপনার ইমেইলে ৬ সংখ্যার রিসেট কোড পাঠানো হয়েছে।', 'A 6-digit reset code has been sent to your email.'));
      }
    } catch (err) {
      setError(translateErr(err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (password !== confirmPassword) {
      setError(translateErr('passwords_mismatch'));
      return;
    }
    setLoading(true);
    try {
      await postAuth('reset-password', { email, code: resetCode, newPassword: password });
      switchMode('login');
      setInfo(t('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে, এখন লগইন করুন।', 'Password reset successful. Please sign in.'));
    } catch (err) {
      setError(translateErr(err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleFallbackGoogleClick = () => {
    if (!googleClientId) {
      setError(
        t(
          'Google লগইন চালু করতে সার্ভারের .env ফাইলে GOOGLE_CLIENT_ID যোগ করুন অথবা অ্যাডমিন সেটিংস থেকে Google Client ID দিন।',
          'To enable Google Sign-In, set GOOGLE_CLIENT_ID in backend/.env or configure it in Admin Settings.'
        )
      );
      return;
    }
    setError(
      t(
        'Google সাইন-ইন স্ক্রিপ্ট লোড হতে পারেনি। অনুগ্রহ করে ইন্টারনেট সংযোগ বা অ্যাড-ব্লকার পরীক্ষা করুন।',
        'Could not load Google Sign-In script. Please check your internet connection or ad-blocker.'
      )
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#eef4ea] via-[#f4f7fb] to-[#e4ecf8] flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between py-1">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo-emblem.png"
            alt={displayShopName}
            className="w-9 h-9 rounded-full object-contain bg-white p-0.5 shadow-sm border border-emerald-200"
          />
          <span className="font-extrabold text-sm sm:text-base text-[#163376] truncate">
            {displayShopName}
          </span>
        </div>

        <div className="flex items-center bg-white p-0.5 rounded-xl border border-slate-200 shadow-xs">
          <button
            type="button"
            onClick={() => { if (lang !== 'en') toggleLang(); }}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${lang === 'en' ? 'bg-[#163376] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            ENG
          </button>
          <button
            type="button"
            onClick={() => { if (lang !== 'bn') toggleLang(); }}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${lang === 'bn' ? 'bg-[#163376] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            BAN
          </button>
        </div>
      </div>

      {/* Main Auth Card */}
      <div className="max-w-4xl w-full mx-auto my-6 bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden grid md:grid-cols-12">
        {/* Left Brand Showcase */}
        <div className="md:col-span-5 bg-[#f6f8ea] p-6 sm:p-8 flex flex-col items-center justify-center text-center border-b md:border-b-0 md:border-r border-emerald-100">
          <div className="w-full max-w-[300px] rounded-2xl overflow-hidden mb-5">
            <img
              src="/logo.png"
              alt={displayShopName}
              className="w-full h-auto object-contain mx-auto"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            {t('নিরাপদ ফার্মেসি ERP ও POS', 'Secure Pharmacy ERP & POS')}
          </div>
          <p className="text-xs text-slate-600 mt-3 leading-relaxed max-w-xs">
            {t(
              'স্টক, মেয়াদ ট্র্যাকিং, FEFO বিলিং ও দৈনিক লাভ-ক্ষতির হিসাব পরিচালনা করতে লগইন বা নিবন্ধন করুন।',
              'Sign in or create an account to manage FEFO inventory, expiry alerts, POS billing, and daily reports.'
            )}
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          {mode !== 'forgot' ? (
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2.5 rounded-xl text-sm font-extrabold transition ${
                  mode === 'login'
                    ? 'bg-[#163376] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('লগইন', 'Sign In')}
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2.5 rounded-xl text-sm font-extrabold transition ${
                  mode === 'register'
                    ? 'bg-[#163376] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('নিবন্ধন করুন', 'Create Account')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#163376] hover:underline mb-4 self-start"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('লগইনে ফিরে যান', 'Back to Sign In')}
            </button>
          )}

          <div className="mb-5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {mode === 'login' && t('অ্যাকাউন্টে প্রবেশ করুন', 'Welcome Back')}
              {mode === 'register' && t('নতুন অ্যাকাউন্ট তৈরি করুন', 'Register New Account')}
              {mode === 'forgot' && t('পাসওয়ার্ড রিসেট করুন', 'Reset Your Password')}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login' && t('আপনার ইমেইল ও পাসওয়ার্ড অথবা Google ব্যবহার করুন', 'Use your email and password or continue with Google')}
              {mode === 'register' && t('প্রথম নিবন্ধিত ব্যবহারকারী স্বয়ংক্রিয়ভাবে অ্যাডমিন হবেন', 'Self-register with email or sign up instantly with Google')}
              {mode === 'forgot' && t('নিবন্ধিত ইমেইলে ৬ সংখ্যার ভেরিফিকেশন কোড পান', 'Receive a 6-digit verification code for your registered email')}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span>{info}</span>
                {devCodeHint && (
                  <div className="mt-1 font-mono font-extrabold text-sm tracking-widest text-emerald-900">
                    CODE: {devCodeHint}
                  </div>
                )}
              </div>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('ইমেইল ঠিকানা', 'Email Address')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    {t('পাসওয়ার্ড', 'Password')}
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-bold text-[#163376] hover:underline"
                  >
                    {t('পাসওয়ার্ড ভুলে গেছেন?', 'Forgot password?')}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#163376] hover:bg-blue-900 disabled:opacity-60 text-white font-extrabold text-sm shadow-sm transition flex items-center justify-center gap-2"
              >
                <span>{loading ? t('অপেক্ষা করুন...', 'Signing in...') : t('লগইন করুন', 'Sign In')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('পূর্ণ নাম', 'Full Name')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('আপনার নাম লিখুন', 'Enter your name')}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t('ইমেইল ঠিকানা', 'Email Address')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('পাসওয়ার্ড', 'Password')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('পাসওয়ার্ড নিশ্চিত করুন', 'Confirm Password')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-extrabold text-sm shadow-sm transition flex items-center justify-center gap-2"
              >
                <span>{loading ? t('অ্যাকাউন্ট তৈরি হচ্ছে...', 'Creating account...') : t('অ্যাকাউন্ট তৈরি করুন', 'Create Account')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            resetStep === 'request' ? (
              <form onSubmit={handleForgotRequest} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('নিবন্ধিত ইমেইল', 'Registered Email')}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#163376] hover:bg-blue-900 disabled:opacity-60 text-white font-extrabold text-sm shadow-sm transition"
                >
                  {loading ? t('পাঠানো হচ্ছে...', 'Sending code...') : t('রিসেট কোড পাঠান', 'Send Reset Code')}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('৬ সংখ্যার রিসেট কোড', '6-Digit Reset Code')}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('নতুন পাসওয়ার্ড', 'New Password')}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t('নতুন পাসওয়ার্ড নিশ্চিত করুন', 'Confirm New Password')}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#163376]/25 focus:border-[#163376]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-extrabold text-sm shadow-sm transition"
                >
                  {loading ? t('পরিবর্তন হচ্ছে...', 'Updating...') : t('পাসওয়ার্ড পরিবর্তন করুন', 'Update Password')}
                </button>
              </form>
            )
          )}

          {/* Google Sign-In Section */}
          {mode !== 'forgot' && (
            <div className="mt-5">
              <div className="relative flex items-center justify-center my-4">
                <div className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {t('অথবা', 'OR')}
                </span>
                <div className="border-t border-slate-200 w-full" />
              </div>

              {googleClientId && (
                <div
                  ref={googleBtnRef}
                  className={`flex justify-center ${googleReady ? '' : 'hidden'}`}
                />
              )}

              {(!googleClientId || !googleReady) && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleFallbackGoogleClick}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm transition flex items-center justify-center gap-2.5 shadow-xs"
                >
                  <GoogleLogoIcon />
                  <span>
                    {mode === 'register'
                      ? t('Google দিয়ে সাইন আপ করুন', 'Sign up with Google')
                      : t('Google দিয়ে লগইন করুন', 'Continue with Google')}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-xs text-slate-500 py-1">
        © {new Date().getFullYear()} {displayShopName}
      </div>
    </div>
  );
}
