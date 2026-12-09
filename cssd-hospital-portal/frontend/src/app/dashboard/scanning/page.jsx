'use client';
import { useEffect, useState } from 'react';
import { Table2, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import TypeOrScanInput from '@/components/TypeOrScanInput';

const STAGES = [
  { value: 'INTAKE', label: 'Zone I — Intake' },
  { value: 'DECONTAMINATION', label: 'Zone I — Decontamination' },
  { value: 'INSPECTION_PACKING', label: 'Zone II — Inspection & Packing' },
  { value: 'STERILIZATION', label: 'Zone II — Sterilization' },
  { value: 'STERILE_STORE_ISSUE', label: 'Zone III — Sterile Store Issue' },
  { value: 'DELIVERED_TO_DEPARTMENT', label: 'Zone III — Delivered to Department' },
];

export default function ScanningSpreadsheetPage() {
  const [instruments, setInstruments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [drawers, setDrawers] = useState([]);
  const [targetStage, setTargetStage] = useState('DECONTAMINATION');
  const [departmentId, setDepartmentId] = useState('');
  const [drawerId, setDrawerId] = useState('');
  const [reason, setReason] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [toast, setToast] = useState(null);

  const loadData = async () => {
    const [iRes, dRes, drRes] = await Promise.all([
      apiFetch(`/instruments${zoneFilter ? `?zone=${zoneFilter}` : ''}`),
      apiFetch('/admin/departments'),
      apiFetch('/drawers'),
    ]);
    setInstruments(iRes.instruments || []);
    setDepartments(dRes.departments || []);
    setDrawers(drRes.drawers || []);
  };

  useEffect(() => { loadData().catch(() => {}); }, [zoneFilter]);

  const handleScanOrType = async (code, entryMethod) => {
    setToast(null);
    try {
      const res = await apiFetch('/workflow/transition', {
        method: 'POST',
        body: JSON.stringify({
          code,
          to_stage: targetStage,
          entry_method: entryMethod,
          department_id: departmentId ? Number(departmentId) : null,
          drawer_id: drawerId ? Number(drawerId) : null,
          reason: reason || `Rapid Scanning Station transition to ${targetStage}`,
        }),
      });
      setToast({
        type: 'success',
        msg: `Verified Type [${res.verified_instrument_type}] — ${res.instrument.name} (${res.instrument.barcode}) moved to ${targetStage}`,
      });
      loadData();
    } catch (err) {
      setToast({ type: 'error', msg: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
            <Table2 className="w-6 h-6 text-skybrand-500" /> 1. Rapid Scanning &amp; Live CSSD Spreadsheet
          </h1>
          <p className="text-xs text-slate-500">Step 1 entry point before Zone I–III dashboards. Scan Barcode/QR or type manually to update status live.</p>
        </div>
        <button onClick={loadData} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Grid
        </button>
      </div>

      {/* Type or Scan Action Panel */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Target Workflow Stage</label>
            <select value={targetStage} onChange={(e) => setTargetStage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Department (Optional / Req. for Delivery)</label>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="">Keep Current Department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Sterile Drawer (Zone III)</label>
            <select value={drawerId} onChange={(e) => setDrawerId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="">Keep / Auto</option>
              {drawers.map((dr) => <option key={dr.id} value={dr.id}>{dr.drawer_code} ({dr.cabinet_name})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Audit Reason (Why)</label>
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Post-OT return verified"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
        </div>

        <TypeOrScanInput onSelectCode={handleScanOrType} buttonLabel="Process Stage" />

        {toast && (
          <div className={`flex items-center gap-2 p-3 rounded-lg text-xs font-medium ${
            toast.type === 'success' ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : 'bg-red-50 border border-red-200 text-red-700'
          }`}>
            {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.msg}</span>
          </div>
        )}
      </div>

      {/* Live Spreadsheet Table (All required columns visible) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <div className="text-xs font-bold text-navy-900">Master Scanning Spreadsheet ({instruments.length} rows)</div>
          <div className="flex gap-1.5 text-xs">
            {['', 'ZONE_I', 'ZONE_II', 'ZONE_III'].map((z) => (
              <button key={z || 'ALL'} onClick={() => setZoneFilter(z)}
                className={`px-2.5 py-1 rounded-md font-semibold ${zoneFilter === z ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
                {z || 'All Zones'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-navy-900 text-white">
              <tr>
                <th className="px-3 py-2.5">Barcode ID</th>
                <th className="px-3 py-2.5">Instrument Name</th>
                <th className="px-3 py-2.5">Instrument Type</th>
                <th className="px-3 py-2.5">Zone</th>
                <th className="px-3 py-2.5">Current Stage</th>
                <th className="px-3 py-2.5">Cycles / Max</th>
                <th className="px-3 py-2.5">Lifespan</th>
                <th className="px-3 py-2.5">Drawer</th>
                <th className="px-3 py-2.5">Department</th>
                <th className="px-3 py-2.5">OT</th>
                <th className="px-3 py-2.5">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {instruments.map((inst) => (
                <tr key={inst.id} className="hover:bg-sky-50/50">
                  <td className="px-3 py-2.5 font-mono font-bold text-navy-900 whitespace-nowrap">{inst.barcode}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">{inst.name}</td>
                  <td className="px-3 py-2.5 text-skybrand-600 font-semibold">{inst.instrument_type}</td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      inst.current_zone === 'ZONE_I' ? 'bg-red-100 text-red-700' :
                      inst.current_zone === 'ZONE_II' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'
                    }`}>{inst.current_zone}</span>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-slate-700">{inst.current_stage}</td>
                  <td className="px-3 py-2.5 font-mono">{inst.sterilization_cycles_count} / {inst.max_cycles}</td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      inst.lifespan_status === 'RETIRED_EOL' ? 'bg-red-100 text-red-700' :
                      inst.lifespan_status === 'NEARING_EOL' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                    }`}>{inst.lifespan_status} ({inst.lifespan_pct}%)</span>
                  </td>
                  <td className="px-3 py-2.5 font-mono">{inst.drawer_code || '—'}</td>
                  <td className="px-3 py-2.5">{inst.department_name || 'Unassigned'}</td>
                  <td className="px-3 py-2.5 font-mono">{inst.ot_code || '—'}</td>
                  <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">{new Date(inst.updated_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
