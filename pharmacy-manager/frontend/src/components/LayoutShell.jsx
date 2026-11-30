import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard, ShoppingCart, PlusCircle, Package, AlertTriangle,
  BarChart3, FileText, Bell, Search, Menu, X, Building2,
  PanelLeftClose, PanelLeftOpen, ChevronRight, ChevronDown, Database, Truck,
  LogOut, Settings, User
} from 'lucide-react';

export default function LayoutShell({
  t, lang, toggleLang, view, go, cfg, api, alertSummary, onQuickEditMed, user, onLogout, onOpenSettings, children
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [masterDataOpen, setMasterDataOpen] = useState(true);
  const [bellOpen, setBellOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdResults, setCmdResults] = useState([]);
  const [cmdOpen, setCmdOpen] = useState(false);
  const searchRef = useRef(null);
  const bellRef = useRef(null);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'k')) && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
        setBellOpen(false);
        setUserMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    const q = cmdQuery.trim();
    if (!q) { setCmdResults([]); return; }
    const timer = setTimeout(async () => {
      try {
        const list = await api('meds?q=' + encodeURIComponent(q));
        setCmdResults(list.slice(0, 6));
        setCmdOpen(true);
      } catch {}
    }, 150);
    return () => clearTimeout(timer);
  }, [cmdQuery]);

  const navGroups = [
    {
      label: t('মূল মেনু', 'WORKSPACE'),
      items: [
        { id: 'home', label: t('ড্যাশবোর্ড', 'Dashboard'), icon: LayoutDashboard },
        { id: 'sale', label: t('বিক্রি (POS)', 'Point of Sale'), icon: ShoppingCart, accent: 'emerald' },
        { id: 'buy', label: t('নতুন স্টক কেনা', 'Buy Stock'), icon: PlusCircle },
      ],
    },
    {
      label: t('ইনভেন্টরি', 'INVENTORY'),
      items: [
        { id: 'stock', label: t('স্টক ও ব্যাচ', 'Inventory Stock'), icon: Package, badge: alertSummary?.lowStockCount || 0, badgeTone: 'amber' },
        { id: 'expiry', label: t('মেয়াদ ট্র্যাকার', 'Expiry Tracker'), icon: AlertTriangle, badge: alertSummary?.expiringCount || 0, badgeTone: 'red' },
      ],
    },
    {
      label: t('হিসাব ও রিপোর্ট', 'ANALYTICS'),
      items: [
        { id: 'report', label: t('আজকের বিক্রি', 'Today’s Sales'), icon: BarChart3 },
        { id: 'reports', label: t('রিপোর্ট ও PDF', 'Reports & PDF'), icon: FileText },
      ],
    },
  ];

  const isNavActive = (id) => {
    if (id === 'stock' && (view === 'med' || view === 'archived')) return true;
    if (id === 'sale' && view === 'receipt') return true;
    return view === id;
  };

  const totalAlerts = (alertSummary?.expiringCount || 0) + (alertSummary?.lowStockCount || 0);
  const shopName = cfg.ShopName || 'হলিস্টিক হারবাল মেডিকেল সেন্টার';
  const userInitial = (user?.name || user?.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-[#f3f6fb]">
      {/* Top Cobalt-Navy Utility Bar */}
      <header className="noprint sticky top-0 z-40 h-16 bg-[#163376] text-white shadow-md border-b border-white/10">
        <div className="h-full px-3 sm:px-5 flex items-center justify-between gap-3">
          {/* Left: Menu + Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-white/10 transition"
              aria-label="Toggle Menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex p-2 rounded-lg hover:bg-white/10 transition text-blue-100 hover:text-white"
              title={collapsed ? t('মেনু বড় করুন', 'Expand Sidebar') : t('মেনু ছোট করুন', 'Collapse Sidebar')}
            >
              {collapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
            </button>

            <button onClick={() => go('home')} className="flex items-center gap-2.5 text-left group min-w-0">
              <div className="w-10 h-10 rounded-full bg-white p-0.5 flex items-center justify-center shadow-sm shrink-0 overflow-hidden">
                <img
                  src="/logo-emblem.png"
                  alt={shopName}
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-extrabold text-base sm:text-lg tracking-tight truncate">
                  {shopName}
                </span>
              </div>
            </button>
          </div>

          {/* Center: Interactive Command Search */}
          <div className="hidden md:block relative flex-1 max-w-md mx-2">
            <div className="relative">
              <Search className="w-4 h-4 text-blue-200 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onFocus={() => { if (cmdResults.length) setCmdOpen(true); }}
                placeholder={t('ওষুধ খুঁজুন বা POS-এ যান... ( / )', 'Quick search medicine or jump... ( / )')}
                className="w-full pl-10 pr-12 py-2 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder-blue-200/80 focus:bg-white focus:text-slate-900 focus:placeholder-slate-400 focus:outline-none transition"
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-bold rounded bg-white/15 text-blue-100 pointer-events-none">
                /
              </kbd>
            </div>

            {cmdOpen && cmdResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-2 bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex justify-between">
                  <span>{t('ওষুধের তালিকা', 'Medicines')}</span>
                  <button onClick={() => setCmdOpen(false)} className="text-slate-500 hover:text-slate-800">Esc</button>
                </div>
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {cmdResults.map((m) => (
                    <div key={m.id} className="px-3.5 py-2.5 flex items-center justify-between hover:bg-blue-50/60 transition">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">{m.name}</div>
                        <div className="text-xs text-slate-500 truncate">
                          {m.generic || t('জেনেরিক নেই', 'No generic')} · {t('স্টক', 'Stock')}: <b className={m.stock <= m.reorderLevel ? 'text-amber-600' : 'text-emerald-700'}>{m.stock}</b>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <button
                          onClick={() => { setCmdOpen(false); setCmdQuery(''); onQuickEditMed(m.id); }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-white"
                        >
                          {t('এডিট', 'Edit')}
                        </button>
                        <button
                          onClick={() => { setCmdOpen(false); setCmdQuery(''); go('sale'); }}
                          className="px-2.5 py-1 rounded-lg bg-[#163376] text-white text-xs font-semibold hover:bg-blue-800"
                        >
                          POS
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Language Pill, Branch Chip, Alerts Bell, Account Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="flex items-center bg-[#0f2559] p-0.5 rounded-lg border border-white/15">
              <button
                onClick={() => { if (lang !== 'en') toggleLang(); }}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${lang === 'en' ? 'bg-white text-[#163376] shadow-sm' : 'text-blue-100 hover:text-white'}`}
              >
                ENG
              </button>
              <button
                onClick={() => { if (lang !== 'bn') toggleLang(); }}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${lang === 'bn' ? 'bg-white text-[#163376] shadow-sm' : 'text-blue-100 hover:text-white'}`}
              >
                BAN
              </button>
            </div>

            <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold max-w-[200px]">
              <Building2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="truncate">{shopName}</span>
            </div>

            {/* Interactive Notification Bell */}
            <div className="relative" ref={bellRef}>
              <button
                onClick={() => setBellOpen(!bellOpen)}
                className="relative w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
                aria-label="Alerts"
              >
                <Bell className="w-4 h-4" />
                {totalAlerts > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-[#163376]">
                    {totalAlerts}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-800">{t('সতর্কতা কেন্দ্র', 'Alert Center')}</span>
                    <span className="text-xs font-bold text-[#163376]">{totalAlerts} {t('টি', 'alerts')}</span>
                  </div>
                  <div className="p-2 space-y-1">
                    <button
                      onClick={() => { setBellOpen(false); go('expiry', { expiryFilter: 'critical' }); }}
                      className="w-full p-2.5 rounded-xl hover:bg-red-50 flex items-center justify-between text-left transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
                          <AlertTriangle className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="text-xs font-bold text-slate-800">{t('মেয়াদ সতর্কতা', 'Expiry Alerts')}</div>
                          <div className="text-[11px] text-slate-500">{t('৯০ দিনের মধ্যে বা মেয়াদোত্তীর্ণ', 'Within 90d or expired')}</div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-extrabold">
                        {alertSummary?.expiringCount || 0}
                      </span>
                    </button>

                    <button
                      onClick={() => { setBellOpen(false); go('stock', { stockFilter: 'low' }); }}
                      className="w-full p-2.5 rounded-xl hover:bg-amber-50 flex items-center justify-between text-left transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
                          <Package className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="text-xs font-bold text-slate-800">{t('কম স্টক', 'Low / Out of Stock')}</div>
                          <div className="text-[11px] text-slate-500">{t('সতর্ক সীমার নিচে', 'Below reorder level')}</div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs font-extrabold">
                        {alertSummary?.lowStockCount || 0}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Account Menu */}
            {user && (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 transition"
                  aria-label="Account Menu"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover shrink-0 border border-white/30"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {userInitial}
                    </span>
                  )}
                  <span className="hidden sm:inline text-xs font-bold max-w-[110px] truncate">{user.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-blue-200 hidden sm:inline" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
                      <div className="text-sm font-extrabold text-slate-900 truncate">{user.name}</div>
                      <div className="text-xs text-slate-500 truncate">{user.email}</div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-blue-100 text-[#163376] text-[10px] font-extrabold uppercase">
                        {user.role || 'staff'}
                      </span>
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button
                        onClick={() => { setUserMenuOpen(false); onOpenSettings(); }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 text-sm font-semibold text-slate-700 flex items-center gap-2.5 text-left transition"
                      >
                        <Settings className="w-4 h-4 text-[#163376]" />
                        <span>{t('সেটিংস ও পাসওয়ার্ড', 'Settings & Password')}</span>
                      </button>
                      <button
                        onClick={() => { setUserMenuOpen(false); onLogout(); }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-red-50 text-sm font-semibold text-red-600 flex items-center gap-2.5 text-left transition"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{t('লগআউট', 'Sign Out')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Body with Persistent Collapsible Left Rail */}
      <div className="flex-1 flex relative">
        {/* Desktop Sidebar Rail */}
        <aside
          className={`noprint hidden lg:flex flex-col shrink-0 bg-white border-r border-slate-200/80 transition-all duration-200 ${
            collapsed ? 'w-[76px]' : 'w-64'
          }`}
        >
          <div className="flex-1 py-4 px-3 space-y-5 overflow-y-auto">
            {navGroups.map((group) => (
              <div key={group.label}>
                {!collapsed && (
                  <div className="px-3 mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    {group.label}
                  </div>
                )}
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isNavActive(item.id);
                    return (
                      <button
                        key={item.id}
                        onClick={() => go(item.id)}
                        title={collapsed ? item.label : undefined}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all relative ${
                          active
                            ? 'bg-[#163376] text-white shadow-sm shadow-blue-900/20'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        } ${collapsed ? 'justify-center' : ''}`}
                      >
                        <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-white' : item.accent === 'emerald' ? 'text-emerald-600' : 'text-slate-500'}`} />
                        {!collapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
                        {!collapsed && item.badge > 0 && (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                            active
                              ? 'bg-white/20 text-white'
                              : item.badgeTone === 'red'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}>
                            {item.badge}
                          </span>
                        )}
                        {collapsed && item.badge > 0 && (
                          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Master Data Main Menu with Suppliers Submenu */}
            <div>
              {!collapsed && (
                <div className="px-3 mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  {t('ডিরেক্টরি', 'DIRECTORY')}
                </div>
              )}
              <div className="space-y-1">
                <button
                  onClick={() => {
                    if (collapsed) {
                      setCollapsed(false);
                      setMasterDataOpen(true);
                      go('suppliers');
                    } else {
                      setMasterDataOpen(!masterDataOpen);
                    }
                  }}
                  title={collapsed ? t('মাস্টার ডেটা', 'Master Data') : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all ${
                    view === 'suppliers' && collapsed
                      ? 'bg-[#163376] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100'
                  } ${collapsed ? 'justify-center' : ''}`}
                >
                  <Database className={`w-5 h-5 shrink-0 ${view === 'suppliers' ? 'text-[#163376]' : 'text-slate-500'} ${view === 'suppliers' && collapsed ? '!text-white' : ''}`} />
                  {!collapsed && (
                    <>
                      <span className="truncate flex-1 text-left">{t('মাস্টার ডেটা', 'Master Data')}</span>
                      {masterDataOpen ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                    </>
                  )}
                </button>

                {!collapsed && masterDataOpen && (
                  <div className="pl-4 ml-3 border-l-2 border-slate-100 space-y-1">
                    <button
                      onClick={() => go('suppliers')}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl font-semibold text-sm transition-all ${
                        view === 'suppliers'
                          ? 'bg-[#163376] text-white shadow-sm shadow-blue-900/20'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Truck className={`w-4 h-4 shrink-0 ${view === 'suppliers' ? 'text-white' : 'text-slate-500'}`} />
                      <span className="truncate">{t('সরবরাহকারী', 'Suppliers')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {!collapsed && (
            <div className="p-3 m-3 rounded-2xl bg-gradient-to-br from-blue-50 to-emerald-50 border border-blue-100">
              <div className="text-xs font-extrabold text-[#163376]">{t('FEFO বিলিং সক্রিয়', 'FEFO Engine Active')}</div>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                {t('সবচেয়ে কাছের মেয়াদের ব্যাচ থেকে স্বয়ংক্রিয়ভাবে বিক্রি হয়।', 'Automatically allocates earliest expiring valid batch on sale.')}
              </p>
              <button
                onClick={() => go('sale')}
                className="mt-2.5 w-full py-1.5 px-3 rounded-lg bg-[#163376] text-white text-xs font-bold hover:bg-blue-900 transition flex items-center justify-center gap-1"
              >
                <ShoppingCart className="w-3.5 h-3.5" /> {t('দ্রুত বিক্রি শুরু', 'Open POS')}
              </button>
            </div>
          )}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="noprint lg:hidden fixed inset-0 z-50 flex">
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setMobileNavOpen(false)} />
            <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl p-4 flex flex-col z-10 overflow-y-auto">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/logo-emblem.png"
                    alt={shopName}
                    className="w-8 h-8 rounded-full object-contain shrink-0 border border-emerald-200 bg-white"
                  />
                  <span className="font-extrabold text-sm text-[#163376] truncate">
                    {shopName}
                  </span>
                </div>
                <button onClick={() => setMobileNavOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 shrink-0">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                {navGroups.map((group) => (
                  <div key={group.label}>
                    <div className="px-2 mb-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">{group.label}</div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isNavActive(item.id);
                        return (
                          <button
                            key={item.id}
                            onClick={() => { go(item.id); setMobileNavOpen(false); }}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold ${
                              active ? 'bg-[#163376] text-white' : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Icon className="w-4 h-4" />
                              {item.label}
                            </span>
                            {item.badge > 0 ? (
                              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${active ? 'bg-white/20 text-white' : 'bg-red-100 text-red-700'}`}>
                                {item.badge}
                              </span>
                            ) : (
                              <ChevronRight className="w-4 h-4 opacity-40" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Mobile Master Data -> Suppliers */}
                <div>
                  <div className="px-2 mb-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    {t('ডিরেক্টরি', 'DIRECTORY')}
                  </div>
                  <button
                    onClick={() => setMasterDataOpen(!masterDataOpen)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <span className="flex items-center gap-2.5">
                      <Database className="w-4 h-4 text-slate-500" />
                      {t('মাস্টার ডেটা', 'Master Data')}
                    </span>
                    {masterDataOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                  {masterDataOpen && (
                    <div className="pl-4 ml-3 mt-1 border-l-2 border-slate-100">
                      <button
                        onClick={() => { go('suppliers'); setMobileNavOpen(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold ${
                          view === 'suppliers' ? 'bg-[#163376] text-white' : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Truck className="w-4 h-4" />
                        {t('সরবরাহকারী', 'Suppliers')}
                      </button>
                    </div>
                  )}
                </div>

                {user && (
                  <div className="pt-3 mt-3 border-t border-slate-100 space-y-1.5">
                    <div className="px-2 pb-1 flex items-center gap-2 text-xs text-slate-500">
                      <User className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate font-semibold text-slate-700">{user.email}</span>
                    </div>
                    <button
                      onClick={() => { setMobileNavOpen(false); onOpenSettings(); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Settings className="w-4 h-4" />
                      {t('সেটিংস ও পাসওয়ার্ড', 'Settings & Password')}
                    </button>
                    <button
                      onClick={() => { setMobileNavOpen(false); onLogout(); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="w-4 h-4" />
                      {t('লগআউট', 'Sign Out')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Quick Nav */}
      <nav className="noprint lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 flex justify-around">
        {[
          { id: 'home', label: t('হোম', 'Home'), icon: LayoutDashboard },
          { id: 'sale', label: t('বিক্রি', 'POS'), icon: ShoppingCart },
          { id: 'buy', label: t('কেনা', 'Buy'), icon: PlusCircle },
          { id: 'stock', label: t('স্টক', 'Stock'), icon: Package },
          { id: 'suppliers', label: t('সরবরাহকারী', 'Suppliers'), icon: Truck },
        ].map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.id);
          return (
            <button
              key={item.id}
              onClick={() => go(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-bold ${
                active ? 'text-[#163376] bg-blue-50' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Deep Cobalt Footer */}
      <footer className="noprint hidden lg:flex bg-[#163376] text-blue-100 text-xs px-6 py-3 items-center justify-between">
        <span>© {new Date().getFullYear()} {shopName} · {cfg.LicenseNo ? `DGDA: ${cfg.LicenseNo}` : t('ফার্মেসি ম্যানেজমেন্ট সিস্টেম', 'Pharmacy Management System')}</span>
        <div className="flex items-center gap-4">
          <button onClick={() => go('suppliers')} className="hover:text-white transition">{t('সরবরাহকারী', 'Suppliers')}</button>
          <button onClick={() => go('reports')} className="hover:text-white transition">{t('রিপোর্ট', 'Reports')}</button>
        </div>
      </footer>
    </div>
  );
}
