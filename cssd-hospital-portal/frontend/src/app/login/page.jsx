'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, KeyRound, UserCheck, ArrowLeft, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import LanguageToggle from '@/components/LanguageToggle';

const DEMO_ACCOUNTS = [
  { label: 'CSSD Admin', loginId: 'CSSD-ADM-1001', pass: 'Admin@123', badge: 'Full Access' },
  { label: 'CSSD Staff', loginId: 'CSSD-STF-2001', pass: 'Staff@123', badge: 'Zones & Scanning' },
  { label: 'Hospital Guest', loginId: 'CSSD-GST-3001', pass: 'Guest@123', badge: 'Restricted Read-Only' },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState('CSSD-ADM-1001');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Auto-fill last used Login ID from localStorage (defaults to CSSD-ADM-1001)
  useEffect(() => {
    const lastId = typeof window !== 'undefined' ? localStorage.getItem('cssd_last_login_id') : null;
    if (lastId) {
      setIdentifier(lastId);
      const match = DEMO_ACCOUNTS.find((a) => a.loginId === lastId);
      if (match) setPassword(match.pass);
    }
  }, []);

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(identifier, password);
      router.push('/dashboard');
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      <div className="absolute top-4 left-4 right-4 max-w-5xl mx-auto flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-sky-200 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Back to Hospital Landing
        </Link>
        <LanguageToggle dark />
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 space-y-6 mt-10">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-skybrand-500 text-white flex items-center justify-center mx-auto shadow-lg">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-navy-900">CSSD Portal Sign In</h1>
          <p className="text-xs text-slate-500">Your auto-generated Hospital Login ID is pre-filled for rapid shift access.</p>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Auto-Generated Login ID (or Email)</label>
            <div className="relative">
              <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-skybrand-500"
                placeholder="CSSD-ADM-1001"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-skybrand-500"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-skybrand-500 hover:bg-skybrand-600 text-white font-bold text-sm shadow transition disabled:opacity-50"
          >
            {submitting ? 'Authenticating...' : 'Sign In to CSSD Dashboard'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100">
          <div className="text-[11px] font-bold text-slate-500 uppercase mb-2">Quick Role Auto-Fill (Seeded Demo Accounts)</div>
          <div className="grid grid-cols-1 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.loginId}
                type="button"
                onClick={() => { setIdentifier(acc.loginId); setPassword(acc.pass); }}
                className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 hover:border-skybrand-500 hover:bg-sky-50 text-left transition"
              >
                <div>
                  <div className="text-xs font-bold text-navy-900">{acc.label}</div>
                  <div className="text-[11px] font-mono text-slate-500">{acc.loginId} / {acc.pass}</div>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{acc.badge}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
