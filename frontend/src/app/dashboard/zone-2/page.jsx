'use client';
import { useEffect, useState } from 'react';
import { Flame, PlusCircle, Trash2, CheckSquare, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import TypeOrScanInput from '@/components/TypeOrScanInput';

const CHECKLIST_ITEMS = [
  { key: 'bowie_dick_passed', label: 'Bowie-Dick Air Removal Test Passed' },
  { key: 'chemical_indicator_verified', label: 'Class 5 Chemical Indicator Strip Verified' },
  { key: 'biological_indicator_loaded', label: 'Biological Indicator (Spore Test) Loaded' },
  { key: 'pouch_seal_integrity', label: 'Sterilization Pouch Seal Integrity Checked' },
  { key: 'load_dryness_verified', label: 'Post-Cycle Load Dryness Verified (No Wet Packs)' },
];

export default function Zone2Page() {
  const { user } = useAuth();
  const [batches, setBatches] = useState([]);
  const [nextBatchNumber, setNextBatchNumber] = useState('');
  const [drawers, setDrawers] = useState([]);
  const [selectedDrawer, setSelectedDrawer] = useState('');
  const [machine, setMachine] = useState('Autoclave-A1');
  const [cycleType, setCycleType] = useState('Steam 134C / 18 min');
  const [temp, setTemp] = useState('134.0');
  const [pressure, setPressure] = useState('2.1');
  const [duration, setDuration] = useState('18');
  const [feedback, setFeedback] = useState(null);

  const loadData = async () => {
    const [bRes, drRes] = await Promise.all([apiFetch('/batches'), apiFetch('/drawers')]);
    setBatches(bRes.batches || []);
    setNextBatchNumber(bRes.next_batch_number || 'BATCH-AUTO');
    setDrawers(drRes.drawers || []);
  };

  useEffect(() => { loadData().catch(() => {}); }, []);

  const handleCreateBatch = async (e) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiFetch('/batches', {
        method: 'POST',
        body: JSON.stringify({
          autoclave_machine: machine,
          cycle_type: cycleType,
          temperature_c: Number(temp),
          pressure_bar: Number(pressure),
          duration_minutes: Number(duration),
        }),
      });
      setFeedback({ type: 'success', msg: `Created batch ${res.batch.batch_number} (Operator: ${res.batch.operator_login_id})` });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.message });
    }
  };

  const handleAddItem = async (batchId, code) => {
    setFeedback(null);
    try {
      const res = await apiFetch(`/batches/${batchId}/items`, {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setFeedback({ type: 'success', msg: `Added item to ${res.batch.batch_number}. Live accurate item count: ${res.batch.item_count}` });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.message });
    }
  };

  const handleRemoveItem = async (batchId, instrumentId) => {
    setFeedback(null);
    try {
      const res = await apiFetch(`/batches/${batchId}/items/${instrumentId}`, { method: 'DELETE' });
      setFeedback({ type: 'success', msg: `Removed item from ${res.batch.batch_number}. Accurate Live Count updated to: ${res.batch.item_count}` });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.message });
    }
  };

  const toggleChecklist = async (batch, key) => {
    const nextChecklist = { ...(batch.checklist || {}), [key]: !batch.checklist?.[key] };
    try {
      await apiFetch(`/batches/${batch.id}/checklist`, {
        method: 'PATCH',
        body: JSON.stringify({ checklist: nextChecklist }),
      });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.message });
    }
  };

  const handleCompleteBatch = async (batchId) => {
    setFeedback(null);
    try {
      const res = await apiFetch(`/batches/${batchId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ drawer_id: selectedDrawer ? Number(selectedDrawer) : null }),
      });
      const eolMsg = res.eol_flagged?.length ? ` | EOL Alerts triggered for ${res.eol_flagged.length} item(s).` : '';
      setFeedback({ type: 'success', msg: `Batch ${res.batch.batch_number} completed & released to Zone III!${eolMsg}` });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', msg: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
          <Flame className="w-6 h-6 text-amber-500" /> 3. Zone II: Inspection, Packing &amp; Sterilization Batches
        </h1>
        <p className="text-xs text-slate-500">
          Auto-filled batch ID &amp; operator credentials, live database-verified item count (accurately decrements on removal), and mandatory 5-point safety checklist.
        </p>
      </div>

      {feedback && (
        <div className={`flex items-center gap-2 p-3 rounded-lg text-xs font-semibold ${
          feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Auto-Filled Sterilization Batch Form */}
      <form onSubmit={handleCreateBatch} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="text-sm font-bold text-navy-900 flex items-center gap-2">
          <PlusCircle className="w-4 h-4 text-skybrand-500" /> Start New Sterilization Batch (Auto-Filled Details)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Auto Batch Number</label>
            <input type="text" readOnly value={nextBatchNumber}
              className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-mono font-bold text-navy-900" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Auto Operator ID</label>
            <input type="text" readOnly value={user?.login_id || ''}
              className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-mono font-bold text-skybrand-600" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Autoclave Machine</label>
            <select value={machine} onChange={(e) => setMachine(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option>Autoclave-A1</option>
              <option>Autoclave-A2</option>
              <option>Plasma-Sterrad-P1</option>
              <option>ETO-Chamber-E1</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Cycle Type</label>
            <input type="text" value={cycleType} onChange={(e) => setCycleType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Temp (°C) / Bar</label>
            <div className="flex gap-1.5">
              <input type="number" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-xs" />
              <input type="number" step="0.1" value={pressure} onChange={(e) => setPressure(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-xs" />
            </div>
          </div>
          <div className="flex items-end">
            <button type="submit" className="w-full py-2 px-4 rounded-lg bg-skybrand-500 hover:bg-skybrand-600 text-white font-bold text-xs shadow transition">
              Create Batch
            </button>
          </div>
        </div>
      </form>

      {/* Active & Completed Batches */}
      <div className="space-y-5">
        {batches.map((batch) => {
          const isCompleted = batch.status === 'COMPLETED';
          return (
            <div key={batch.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-extrabold text-navy-900">{batch.batch_number}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isCompleted ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                    }`}>{batch.status}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-skybrand-700">
                      Exact Live Count: {batch.item_count} item(s)
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {batch.autoclave_machine} • {batch.cycle_type} ({batch.temperature_c}°C / {batch.pressure_bar} bar / {batch.duration_minutes}m) • Operator: <span className="font-mono">{batch.operator_login_id}</span>
                  </div>
                </div>
                {!isCompleted && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={selectedDrawer} onChange={(e) => setSelectedDrawer(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white">
                      <option value="">Release Drawer (Optional)</option>
                      {drawers.map((d) => <option key={d.id} value={d.id}>{d.drawer_code} — {d.cabinet_name}</option>)}
                    </select>
                    <button
                      onClick={() => handleCompleteBatch(batch.id)}
                      disabled={!batch.checklist_completed || batch.item_count === 0}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40 transition"
                    >
                      <ShieldCheck className="w-4 h-4" /> Complete &amp; Release to Zone III
                    </button>
                  </div>
                )}
              </div>

              {!isCompleted && (
                <TypeOrScanInput
                  onSelectCode={(code) => handleAddItem(batch.id, code)}
                  buttonLabel="Add to Batch"
                  placeholder="Scan or type instrument to load into this sterilization batch..."
                />
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Loaded Instruments */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                  <div className="text-xs font-bold text-navy-900 mb-2">Loaded Instruments ({batch.item_count})</div>
                  <div className="space-y-2">
                    {(batch.items || []).map((item) => (
                      <div key={item.batch_item_id} className="bg-white rounded-lg border border-slate-200 px-3 py-2 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-slate-900">{item.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {item.barcode} • Type: {item.scanned_instrument_type} • Cycles: {item.sterilization_cycles_count}/{item.max_cycles}
                          </div>
                        </div>
                        {!isCompleted && (
                          <button
                            onClick={() => handleRemoveItem(batch.id, item.instrument_id)}
                            title="Remove from batch (updates live count immediately)"
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    {batch.item_count === 0 && <div className="text-xs text-slate-500">No instruments loaded in this batch yet.</div>}
                  </div>
                </div>

                {/* Mandatory 5-Point Stage Completion Checklist */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                  <div className="text-xs font-bold text-navy-900 mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5"><CheckSquare className="w-4 h-4 text-skybrand-500" /> Mandatory Sterilization Checklist</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${batch.checklist_completed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                      {batch.checklist_completed ? 'ALL 5 PASSED' : 'INCOMPLETE'}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {CHECKLIST_ITEMS.map((chk) => {
                      const checked = Boolean(batch.checklist?.[chk.key]);
                      return (
                        <label key={chk.key} className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer ${
                          checked ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900' : 'bg-white border-slate-200 text-slate-700'
                        }`}>
                          <input
                            type="checkbox"
                            disabled={isCompleted}
                            checked={checked}
                            onChange={() => toggleChecklist(batch, chk.key)}
                            className="rounded border-slate-300 text-skybrand-600 focus:ring-skybrand-500"
                          />
                          <span>{chk.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
