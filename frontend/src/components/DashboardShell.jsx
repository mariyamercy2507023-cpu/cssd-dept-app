'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Table2, Droplets, Flame, Archive, PackageSearch,
  ShieldCheck, LogOut, Search, Menu, X, Lock, Sparkles
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import LanguageToggle from '@/components/LanguageToggle';
import { apiFetch } from '@/lib/api';

export default function DashboardShell({ children }) {
  const { user, loading, logout } = useAuth();
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!searchQ.trim() || searchQ.trim().length < 2) { setSearchResults(null); return; }
    const handle = setTimeout(async () => {
      try {
        const res = await apiFetch(`/admin/search/fuzzy?q=${encodeURIComponent(searchQ.trim())}`);
        setSearchResults(res);
      } catch { setSearchResults(null); }
    }, 250);
    return () => clearTimeout(handle);
  }, [searchQ]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-skybrand-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600 font-medium">Loading CSSD Portal...</p>
        </div>
      </div>
    );
  }

  const isGuest = user.role === 'guest';
  const isAdmin = user.role === 'admin';

  // Fixed Page Ordering: Scanning & Spreadsheet explicitly BEFORE Zone I & subsequent pages
  const navItems = [
    { href: '/dashboard', label: t('navOverview'), icon: LayoutDashboard, allow: ['admin', 'staff', 'guest'] },
    { href: '/dashboard/scanning', label: t('navScanning'), icon: Table2, allow: ['admin', 'staff'] },
    { href: '/dashboard/zone-1', label: t('navZone1'), icon: Droplets, allow: ['admin', 'staff'] },
    { href: '/dashboard/zone-2', label: t('navZone2'), icon: Flame, allow: ['admin', 'staff'] },
    { href: '/dashboard/zone-3', label: t('navZone3'), icon: Archive, allow: ['admin', 'staff', 'guest'] },
    { href: '/dashboard/inventory', label: t('navInventory'), icon: PackageSearch, allow: ['admin', 'staff', 'guest'] },
    { href: '/dashboard/admin', label: t('navAdmin'), icon: ShieldCheck, allow: ['admin'] },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 text-white flex flex-col transform transition-transform lg:translate-x-0 lg:static ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-skybrand-500 flex items-center justify-center font-black text-white shadow">C</div>
            <div>
              <div className="font-bold text-sm leading-tight">{t('brand')}</div>
              <div className="text-[11px] text-sky-300">Barcode/QR Sterile Ops</div>
            </div>
          </Link>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden text-slate-300"><X className="w-5 h-5" /></button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const allowed = item.allow.includes(user.role);
            const active = pathname === item.href;
            if (!allowed) {
              return (
                <div key={item.href} title="Restricted for your role"
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs text-slate-500 cursor-not-allowed">
                  <span className="flex items-center gap-2.5"><Icon className="w-4 h-4" />{item.label}</span>
                  <Lock className="w-3.5 h-3.5" />
                </div>
              );
            }
            return (
              <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition ${
                  active ? 'bg-skybrand-500 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}>
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="rounded-lg bg-white/5 p-3 text-xs">
            <div className="font-semibold text-white truncate">{user.full_name}</div>
            <div className="text-sky-300 font-mono text-[11px]">{user.login_id}</div>
            <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-skybrand-500/20 text-sky-200">
              {user.role} {isGuest ? '(Read-Only Restricted)' : ''}
            </div>
          </div>
          <button onClick={() => { logout(); router.push('/login'); }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-red-600/80 text-xs font-semibold transition">
            <LogOut className="w-4 h-4" /> {t('logout')}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 max-w-xl relative">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700">
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-skybrand-500"
              />
              {searchQ && (
                <button onClick={() => { setSearchQ(''); setSearchResults(null); }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {searchResults && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl border border-slate-200 shadow-xl p-3 z-50 max-h-96 overflow-y-auto space-y-3 text-xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-skybrand-600">
                    <Sparkles className="w-3.5 h-3.5" /> Typo-Tolerant Fuzzy Search Results for &ldquo;{searchResults.query}&rdquo;
                  </div>
                  {searchResults.instruments?.length > 0 && (
                    <div>
                      <div className="font-bold text-slate-500 uppercase text-[10px] mb-1">Instruments</div>
                      {searchResults.instruments.map((i) => (
                        <Link key={i.id} href="/dashboard/inventory" onClick={() => setSearchResults(null)}
                          className="block px-2 py-1.5 rounded hover:bg-sky-50">
                          <span className="font-mono font-semibold text-navy-900">{i.barcode}</span> — {i.name} ({i.instrument_type}) • <span className="text-skybrand-600">{i.current_zone}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                  {searchResults.batches?.length > 0 && (
                    <div>
                      <div className="font-bold text-slate-500 uppercase text-[10px] mb-1">Sterilization Batches</div>
                      {searchResults.batches.map((b) => (
                        <Link key={b.id} href="/dashboard/zone-2" onClick={() => setSearchResults(null)}
                          className="block px-2 py-1.5 rounded hover:bg-sky-50">
                          <span className="font-mono font-semibold">{b.batch_number}</span> — {b.autoclave_machine} ({b.status})
                        </Link>
                      ))}
                    </div>
                  )}
                  {searchResults.operation_theaters?.length > 0 && (
                    <div>
                      <div className="font-bold text-slate-500 uppercase text-[10px] mb-1">Operation Theaters</div>
                      {searchResults.operation_theaters.map((o) => (
                        <Link key={o.id} href={isAdmin ? '/dashboard/admin' : '/dashboard'} onClick={() => setSearchResults(null)}
                          className="block px-2 py-1.5 rounded hover:bg-sky-50">
                          <span className="font-mono font-semibold">{o.ot_code}</span> — {o.name} ({o.status})
                        </Link>
                      ))}
                    </div>
                  )}
                  {searchResults.staff?.length > 0 && isAdmin && (
                    <div>
                      <div className="font-bold text-slate-500 uppercase text-[10px] mb-1">Staff</div>
                      {searchResults.staff.map((s) => (
                        <Link key={s.id} href="/dashboard/admin" onClick={() => setSearchResults(null)}
                          className="block px-2 py-1.5 rounded hover:bg-sky-50">
                          <span className="font-mono font-semibold">{s.login_id}</span> — {s.full_name} ({s.role})
                        </Link>
                      ))}
                    </div>
                  )}
                  {!searchResults.instruments?.length && !searchResults.batches?.length && !searchResults.operation_theaters?.length && !searchResults.staff?.length && (
                    <div className="text-slate-500">No close matches found.</div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageToggle />
          </div>
        </header>

        {isGuest && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 text-xs text-amber-800 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span><strong>Restricted Guest Mode:</strong> Read-only access to overview, inventory, and Zone III drawers. Scanning, workflow mutations, staff management, and exports are disabled.</span>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
