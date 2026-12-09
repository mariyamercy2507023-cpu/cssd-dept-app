'use client';
import { useEffect, useState } from 'react';
import { Droplets, ArrowRightCircle, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import TypeOrScanInput from '@/components/TypeOrScanInput';

export default function Zone1Page() {
  const [items, setItems] = useState([]);
  const [logs, setLogs] = useState([]);
  const [targetStage, setTargetStage] = useState('DECONTAMINATION');
  const [reason, setReason] = useState('Zone I enzymatic wash & ultrasonic decontamination');
  const [banner, setBanner] = useState(null);

  const loadZone1 = async () => {
    const [iRes, lRes] = await Promise.all([
      apiFetch('/instruments?zone=ZONE_I'),
      apiFetch('/workflow/logs?limit=20'),
    ]);
    setItems(iRes.instruments || []);
    setLogs((lRes.logs || []).filter((l) => l.to_zone === 'ZONE_I' || l.from_zone === 'ZONE_I'));
  };

  useEffect(() => { loadZone1().catch(() => {}); }, []);

  const processZone1 = async (code, entryMethod) => {
    setBanner(null);
    try {
      const res = await apiFetch('/workflow/transition', {
        method: 'POST',
        body: JSON.stringify({ code, to_stage: targetStage, entry_method: entryMethod, reason }),
      });
      setBanner({
        type: 'success',
        text: `Verified Scanned Instrument Type: "${res.verified_instrument_type}" — ${res.instrument.name} (${res.instrument.barcode}) transitioned to ${targetStage}.`,
      });
      loadZone1();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
          <Droplets className="w-6 h-6 text-red-500" /> 2. Zone I: Soiled Intake &amp; Decontamination
        </h1>
        <p className="text-xs text-slate-500">
          Moving instruments from Intake to Decontamination strictly verifies and records the exact scanned instrument type from the Master Database.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Zone I Action Stage</label>
            <select value={targetStage} onChange={(e) => setTargetStage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="INTAKE">Receive into Zone I (INTAKE)</option>
              <option value="DECONTAMINATION">Move Intake → DECONTAMINATION (Verify Exact Type)</option>
              <option value="INSPECTION_PACKING">Release to Zone II (INSPECTION_PACKING)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Process Note / Reason</label>
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
        </div>

        <TypeOrScanInput onSelectCode={processZone1} buttonLabel="Verify & Move" />

        {banner && (
          <div className={`flex items-center gap-2 p-3 rounded-lg text-xs font-semibold ${
            banner.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
          }`}>
            {banner.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{banner.text}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Current Instruments in Zone I ({items.length})</h2>
          <div className="space-y-2">
            {items.map((inst) => (
              <div key={inst.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-navy-900">{inst.name}</div>
                  <div className="text-[11px] text-slate-500">
                    <span className="font-mono font-semibold">{inst.barcode}</span> • Exact Type: <strong className="text-skybrand-600">{inst.instrument_type}</strong>
                  </div>
                  <span className="mt-1 inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">{inst.current_stage}</span>
                </div>
                <button
                  onClick={() => processZone1(inst.barcode, 'SCAN')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-skybrand-600 text-white text-xs font-semibold transition"
                >
                  Move <ArrowRightCircle className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {items.length === 0 && <p className="text-xs text-slate-500">No instruments currently waiting in Zone I.</p>}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Verified Zone I Transition Logs</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>{l.instrument_name} ({l.barcode_scanned})</span>
                  <span className="text-[10px] text-slate-500">{new Date(l.created_at).toLocaleTimeString()}</span>
                </div>
                <div className="text-[11px] text-slate-600">
                  Verified Scanned Type: <strong className="text-skybrand-600">{l.scanned_instrument_type}</strong> • {l.from_stage} → <strong>{l.to_stage}</strong> ({l.entry_method})
                </div>
              </div>
            ))}
            {logs.length === 0 && <p className="text-xs text-slate-500">No Zone I logs recorded yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
