'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck, Activity, CheckCircle2, ArrowRight, Barcode,
  Droplets, Flame, Archive, Layers, ClipboardCheck, Globe2
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import LanguageToggle from '@/components/LanguageToggle';
import { apiFetch } from '@/lib/api';

export default function LandingPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState({
    instruments_tracked: 10,
    sterilization_cycles: 597,
    audits_passed: 6,
    zone_summary: { ZONE_I: 2, ZONE_II: 2, ZONE_III: 6 },
  });

  useEffect(() => {
    apiFetch('/stats/public')
      .then((data) => setStats(data))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="fixed top-0 inset-x-0 z-50 bg-navy-900/95 backdrop-blur border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 text-white">
            <div className="w-9 h-9 rounded-lg bg-skybrand-500 flex items-center justify-center font-black text-lg">C</div>
            <div>
              <div className="font-bold text-base leading-none">{t('brand')}</div>
              <div className="text-[11px] text-sky-300">Hospital Sterile Supply Portal</div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200">
            <a href="#zones" className="hover:text-skybrand-400 transition">3 Sterile Zones</a>
            <a href="#capabilities" className="hover:text-skybrand-400 transition">Capabilities</a>
            <a href="#gallery" className="hover:text-skybrand-400 transition">CSSD Facility</a>
          </nav>

          <div className="flex items-center gap-3">
            <LanguageToggle dark />
            <Link href="/login"
              className="px-4 py-2 rounded-lg bg-skybrand-500 hover:bg-skybrand-600 text-white text-sm font-semibold shadow transition">
              {t('login')}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section (Startup Template Aesthetic) */}
      <section className="relative pt-32 pb-40 bg-navy-900 overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1581595220892-b0739db3ba8c?auto=format&fit=crop&w=1800&q=80')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-navy-900/95 via-navy-900/85 to-skybrand-600/40" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-sky-200 text-xs font-semibold tracking-wide uppercase mb-6">
            <Barcode className="w-4 h-4 text-skybrand-400" />
            100% Barcode &amp; QR Traceability • NABH / ISO 13485 Compliant
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight max-w-4xl mx-auto leading-tight">
            {t('heroTitle')}
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-slate-200 max-w-2xl mx-auto leading-relaxed">
            {t('heroSub')}
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link href="/login"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-skybrand-500 hover:bg-skybrand-600 text-white font-bold text-sm shadow-lg shadow-skybrand-500/30 transition">
              {t('ctaPortal')} <ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#zones"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/25 font-semibold text-sm transition">
              {t('ctaZones')}
            </a>
          </div>
        </div>
      </section>

      {/* Floating 3-Column Stats Section (Live from PostgreSQL) */}
      <section className="relative z-20 -mt-20 max-w-5xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 rounded-2xl overflow-hidden shadow-2xl border border-slate-100">
          <div className="bg-skybrand-500 text-white p-8 flex items-center gap-5">
            <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Barcode className="w-7 h-7" />
            </div>
            <div>
              <div className="text-sm font-medium text-sky-100">{t('statTracked')}</div>
              <div className="text-4xl font-extrabold mt-1">{stats.instruments_tracked.toLocaleString()}</div>
            </div>
          </div>

          <div className="bg-white text-navy-900 p-8 flex items-center gap-5 border-y md:border-y-0 md:border-x border-slate-100">
            <div className="w-14 h-14 rounded-xl bg-sky-100 text-skybrand-600 flex items-center justify-center shrink-0">
              <Activity className="w-7 h-7" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-500">{t('statCycles')}</div>
              <div className="text-4xl font-extrabold mt-1">{stats.sterilization_cycles.toLocaleString()}</div>
            </div>
          </div>

          <div className="bg-navy-900 text-white p-8 flex items-center gap-5">
            <div className="w-14 h-14 rounded-xl bg-skybrand-500/20 text-skybrand-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <div className="text-sm font-medium text-slate-300">{t('statAudits')}</div>
              <div className="text-4xl font-extrabold mt-1">{stats.audits_passed.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Sterilization Zones Section */}
      <section id="zones" className="py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="text-xs font-bold uppercase tracking-widest text-skybrand-600">Unidirectional CSSD Workflow</div>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-navy-900">Three Strict Sterilization Zones</h2>
          <p className="mt-3 text-slate-600 text-sm">
            Every surgical instrument is scanned or typed at each transition from soiled intake to clean sterile storage drawers and OT delivery.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          <div className="rounded-2xl border border-slate-200 p-7 bg-white shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-5">
              <Droplets className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold text-red-600 uppercase">Zone I — Soiled Area</div>
            <h3 className="text-xl font-bold text-navy-900 mt-1">Intake &amp; Decontamination</h3>
            <p className="text-sm text-slate-600 mt-2">
              Barcode/QR intake automatically verifies exact instrument type before moving to enzymatic soaking, ultrasonic cleaning, and washer-disinfectors.
            </p>
            <div className="mt-4 pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500">
              Active in Zone I: <span className="text-navy-900">{stats.zone_summary?.ZONE_I ?? 0} instruments</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 p-7 bg-white shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-5">
              <Flame className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold text-amber-600 uppercase">Zone II — Clean Area</div>
            <h3 className="text-xl font-bold text-navy-900 mt-1">Inspection, Packing &amp; Autoclave</h3>
            <p className="text-sm text-slate-600 mt-2">
              Bundle Surgical Sets, auto-generate autoclave batch numbers, enforce 5-point sterilization checklists, and maintain accurate live batch counts.
            </p>
            <div className="mt-4 pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500">
              Active in Zone II: <span className="text-navy-900">{stats.zone_summary?.ZONE_II ?? 0} instruments</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 p-7 bg-white shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-5">
              <Archive className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold text-emerald-600 uppercase">Zone III — Sterile Store</div>
            <h3 className="text-xl font-bold text-navy-900 mt-1">Drawers &amp; OT Delivery</h3>
            <p className="text-sm text-slate-600 mt-2">
              Visual sterile drawer display shows exact instrument and set placement, with traceable dispatch directly to Hospital Departments and Operation Theaters.
            </p>
            <div className="mt-4 pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500">
              Active in Zone III: <span className="text-navy-900">{stats.zone_summary?.ZONE_III ?? 0} instruments</span>
            </div>
          </div>
        </div>
      </section>

      {/* CSSD Hospital Visual Gallery */}
      <section id="gallery" className="py-16 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="text-xs font-bold uppercase tracking-widest text-skybrand-600">Sterile Precision</div>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900">Built for Modern Hospital CSSD Operations</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                img: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=900&q=80',
                title: 'Surgical Instrument Precision',
                desc: 'Cycle lifespan tracking flags instruments at 80% wear and 100% end-of-life automatically.',
              },
              {
                img: 'https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=900&q=80',
                title: 'Validated Sterilization Cycles',
                desc: 'Mandatory Bowie-Dick, Chemical Indicator, Biological Indicator, Seal & Dryness checklists.',
              },
              {
                img: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=900&q=80',
                title: 'Clean-Room & OT Readiness',
                desc: 'Real-time Operation Theater coordination, HEPA status tracking, and department delivery logs.',
              },
            ].map((card) => (
              <div key={card.title} className="rounded-2xl overflow-hidden bg-white border border-slate-200 shadow-sm">
                <img src={card.img} alt={card.title} className="w-full h-52 object-cover" />
                <div className="p-5">
                  <h3 className="font-bold text-navy-900 text-base">{card.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{card.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: Barcode, title: 'Type or Scan Everywhere', desc: 'USB barcode/QR scanner, live camera reader, or typo-tolerant manual typing across all zones.' },
            { icon: Layers, title: 'Surgical Sets & Drawers', desc: 'Bundle individual instruments into surgical trays and visualize exact sterile drawer contents.' },
            { icon: ClipboardCheck, title: 'What / When / Why Audits', desc: 'Immutable activity trail & standardized multi-sheet Excel compliance reports for Admins.' },
            { icon: Globe2, title: 'Multilingual + Strict RBAC', desc: 'Instant English, Tamil, Hindi & Spanish UI with Admin, Staff, and Restricted Guest roles.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="p-6 rounded-2xl border border-slate-200 bg-white">
                <Icon className="w-7 h-7 text-skybrand-500 mb-3" />
                <h3 className="font-bold text-navy-900 text-sm">{item.title}</h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="bg-navy-900 text-slate-300 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-semibold text-white">
            <ShieldCheck className="w-4 h-4 text-skybrand-400" /> {t('brand')} — Hospital Sterile Processing &amp; Traceability
          </div>
          <div>Zero-RFID Pure Barcode/QR Architecture • PostgreSQL + Express + Next.js</div>
        </div>
      </footer>
    </div>
  );
}
