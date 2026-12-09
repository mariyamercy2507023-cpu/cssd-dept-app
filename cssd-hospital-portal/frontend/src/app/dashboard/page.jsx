'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Barcode, Activity, CheckCircle2, AlertTriangle, Layers,
  Droplets, Flame, Archive, ArrowRight, Clock
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function DashboardOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    apiFetch('/stats/dashboard').then(setData).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="p-4 rounded-xl bg-red-50 text-red-700 text-sm">{err}</div>;
  if (!data) return <div className="text-sm text-slate-500">Loading CSSD KPIs...</div>;

  const { kpis } = data;
  const isGuest = user?.role === 'guest';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">CSSD Operational Overview</h1>
          <p className="text-xs text-slate-500">Live PostgreSQL traceability across Zones I, II, and III (Pure Barcode/QR — Zero RFID).</p>
        </div>
        {!isGuest && (
          <div className="flex gap-2">
            <Link href="/dashboard/scanning" className="px-4 py-2 rounded-lg bg-skybrand-500 hover:bg-skybrand-600 text-white text-xs font-bold inline-flex items-center gap-1.5">
              Start Scanning &amp; Spreadsheet <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Instruments Tracked</span><Barcode className="w-4 h-4 text-skybrand-500" />
          </div>
          <div className="text-3xl font-extrabold text-navy-900 mt-2">{kpis.total_instruments}</div>
          <div className="text-[11px] text-slate-500 mt-1">Surgical Sets: {kpis.total_sets}</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Sterilization Cycles</span><Activity className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-extrabold text-navy-900 mt-2">{kpis.total_cycles}</div>
          <div className="text-[11px] text-slate-500 mt-1">Completed Batches: {kpis.completed_batches} (Active: {kpis.active_batches})</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Compliance Audits Passed</span><CheckCircle2 className="w-4 h-4 text-skybrand-600" />
          </div>
          <div className="text-3xl font-extrabold text-navy-900 mt-2">{kpis.audits_passed}</div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-1">Avg Score: {kpis.compliance_score}%</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Lifespan / EOL Alerts</span><AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-amber-600 mt-2">{kpis.nearing_eol + kpis.retired_eol}</div>
          <div className="text-[11px] text-slate-500 mt-1">Retired EOL: <strong className="text-red-600">{kpis.retired_eol}</strong> • Nearing: <strong className="text-amber-600">{kpis.nearing_eol}</strong></div>
        </div>
      </div>

      {/* Zone Distribution */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-red-600 uppercase">Zone I (Soiled)</div>
            <div className="text-2xl font-extrabold text-navy-900 mt-1">{kpis.zone_1_count} items</div>
            <div className="text-[11px] text-slate-500">Intake &amp; Decontamination</div>
          </div>
          <Droplets className="w-8 h-8 text-red-500/70" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-amber-600 uppercase">Zone II (Clean)</div>
            <div className="text-2xl font-extrabold text-navy-900 mt-1">{kpis.zone_2_count} items</div>
            <div className="text-[11px] text-slate-500">Inspection, Packing &amp; Autoclave</div>
          </div>
          <Flame className="w-8 h-8 text-amber-500/70" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-emerald-600 uppercase">Zone III (Sterile Store)</div>
            <div className="text-2xl font-extrabold text-navy-900 mt-1">{kpis.zone_3_count} items</div>
            <div className="text-[11px] text-slate-500">Drawers &amp; Delivered ({kpis.delivered_count})</div>
          </div>
          <Archive className="w-8 h-8 text-emerald-500/70" />
        </div>
      </div>

      {!isGuest && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* EOL Alerts */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Instrument Lifespan &amp; EOL Watchlist
            </h2>
            {data.eol_alerts?.length ? (
              <div className="space-y-2">
                {data.eol_alerts.map((inst) => {
                  const pct = Math.min(Math.round((inst.sterilization_cycles_count / Math.max(inst.max_cycles, 1)) * 100), 100);
                  const retired = inst.sterilization_cycles_count >= inst.max_cycles;
                  return (
                    <div key={inst.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-navy-900">{inst.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{inst.barcode} • {inst.instrument_type}</div>
                      </div>
                      <div className="text-right">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${retired ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
                          {retired ? 'RETIRED EOL' : 'NEARING EOL'} ({pct}%)
                        </span>
                        <div className="text-[11px] text-slate-600 mt-0.5">{inst.sterilization_cycles_count} / {inst.max_cycles} cycles</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">All instruments are within healthy sterilization cycle lifespans.</p>
            )}
          </div>

          {/* Recent Activity (What / When / Why) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-skybrand-500" /> Recent CSSD Activity (What / When / Why)
            </h2>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {(data.recent_activity || []).map((act) => (
                <div key={act.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-mono font-semibold text-navy-900">{act.actor_login_id} ({act.actor_name})</span>
                    <span>{new Date(act.created_at).toLocaleString()}</span>
                  </div>
                  <div><strong className="text-slate-700">What:</strong> {act.what_happened}</div>
                  <div className="text-slate-600"><strong className="text-slate-700">Why:</strong> {act.why_reason}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
