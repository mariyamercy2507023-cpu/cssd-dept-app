'use client';
import { useEffect, useState } from 'react';
import { Archive, Send, Layers, CheckCircle2, AlertCircle, Thermometer } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import TypeOrScanInput from '@/components/TypeOrScanInput';

export default function Zone3Page() {
  const { user } = useAuth();
  const isGuest = user?.role === 'guest';
  const [drawers, setDrawers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [ots, setOts] = useState([]);
  const [targetDept, setTargetDept] = useState('');
  const [targetOt, setTargetOt] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [assignDrawerId, setAssignDrawerId] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);

  const loadData = async () => {
    const [drRes, depRes, otRes] = await Promise.all([
      apiFetch('/drawers'),
      apiFetch('/admin/departments'),
      apiFetch('/admin/ots'),
    ]);
    setDrawers(drRes.drawers || []);
    setDepartments(depRes.departments || []);
    setOts(otRes.operation_theaters || []);
    if (drRes.drawers?.length && !assignDrawerId) setAssignDrawerId(String(drRes.drawers[0].id));
  };

  useEffect(() => { loadData().catch(() => {}); }, []);

  const handleDispatchDelivery = async (code, entryMethod) => {
    setStatusMsg(null);
    if (!targetDept) { setStatusMsg({ type: 'error', text: 'Select a destination Hospital Department first.' }); return; }
    try {
      const res = await apiFetch('/workflow/transition', {
        method: 'POST',
        body: JSON.stringify({
          code,
          to_stage: 'DELIVERED_TO_DEPARTMENT',
          entry_method: entryMethod,
          department_id: Number(targetDept),
          ot_id: targetOt ? Number(targetOt) : null,
          receiver_name: receiverName || 'Ward / OT Nurse',
          reason: `Dispatched from Zone III Sterile Store Issue to Department/OT`,
        }),
      });
      setStatusMsg({ type: 'success', text: `Delivered ${res.instrument.name} (${res.instrument.barcode}) to department!` });
      loadData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handlePlaceInDrawer = async (code) => {
    setStatusMsg(null);
    if (!assignDrawerId) return;
    try {
      const res = await apiFetch(`/drawers/${assignDrawerId}/assign`, {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setStatusMsg({ type: 'success', text: `Stored ${res.barcode} into Drawer ${res.drawer_code}.` });
      loadData();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
          <Archive className="w-6 h-6 text-emerald-600" /> 4. Zone III: Sterile Drawers &amp; Department Delivery
        </h1>
        <p className="text-xs text-slate-500">
          Visual sterile cabinet drawer inventory showing exact stored instruments and surgical sets, plus traceable Sterile Store Issue → Delivered to Department dispatch.
        </p>
      </div>

      {statusMsg && (
        <div className={`flex items-center gap-2 p-3 rounded-lg text-xs font-semibold ${
          statusMsg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {!isGuest && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Delivery Dispatch Panel */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-sm">
            <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <Send className="w-4 h-4 text-skybrand-500" /> Dispatch: Sterile Store Issue → Delivered to Department
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select value={targetDept} onChange={(e) => setTargetDept(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
                <option value="">Target Department *</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={targetOt} onChange={(e) => setTargetOt(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
                <option value="">Target OT (Optional)</option>
                {ots.map((o) => <option key={o.id} value={o.id}>{o.ot_code} — {o.name}</option>)}
              </select>
              <input type="text" value={receiverName} onChange={(e) => setReceiverName(e.target.value)}
                placeholder="Receiver Nurse / Doctor"
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
            </div>
            <TypeOrScanInput onSelectCode={handleDispatchDelivery} buttonLabel="Deliver Item" />
          </div>

          {/* Drawer Placement Panel */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-sm">
            <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <Archive className="w-4 h-4 text-emerald-600" /> Store Sterile Instrument into Drawer
            </h2>
            <select value={assignDrawerId} onChange={(e) => setAssignDrawerId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              {drawers.map((dr) => (
                <option key={dr.id} value={dr.id}>{dr.drawer_code} — {dr.cabinet_name} ({dr.occupied_count}/{dr.capacity})</option>
              ))}
            </select>
            <TypeOrScanInput onSelectCode={handlePlaceInDrawer} buttonLabel="Place in Drawer" />
          </div>
        </div>
      )}

      {/* Visual Sterile Drawer Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {drawers.map((dr) => (
          <div key={dr.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
            <div className="bg-navy-900 text-white px-4 py-3 flex items-center justify-between">
              <div>
                <div className="font-mono font-extrabold text-sm">{dr.drawer_code}</div>
                <div className="text-[11px] text-sky-300">{dr.cabinet_name}</div>
              </div>
              <div className="text-right text-[11px]">
                <div className="font-bold text-emerald-300">{dr.occupied_count} / {dr.capacity} slots</div>
                <div className="text-slate-300 flex items-center gap-1 justify-end">
                  <Thermometer className="w-3 h-3" /> {dr.temperature_c}°C • {dr.humidity_pct}% RH
                </div>
              </div>
            </div>

            <div className="p-4 flex-1 space-y-3">
              <p className="text-[11px] text-slate-500">{dr.description}</p>

              {dr.surgical_sets?.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase text-skybrand-600 flex items-center gap-1">
                    <Layers className="w-3 h-3" /> Bundled Surgical Sets
                  </div>
                  {dr.surgical_sets.map((s) => (
                    <div key={s.id} className="p-2 rounded-lg bg-sky-50 border border-sky-200 text-xs flex justify-between">
                      <span className="font-bold text-navy-900">{s.name}</span>
                      <span className="font-mono text-[11px] text-skybrand-700">{s.set_code} ({s.item_count})</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase text-slate-500">Stored Instruments ({dr.instruments?.length || 0})</div>
                {(dr.instruments || []).map((inst) => (
                  <div key={inst.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{inst.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{inst.barcode} • {inst.instrument_type}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      inst.lifespan_status === 'RETIRED_EOL' ? 'bg-red-100 text-red-700' :
                      inst.lifespan_status === 'NEARING_EOL' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'
                    }`}>{inst.sterilization_cycles_count}/{inst.max_cycles}</span>
                  </div>
                ))}
                {(!dr.instruments || dr.instruments.length === 0) && (
                  <div className="text-xs text-slate-400 italic py-2">Drawer is currently empty.</div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
