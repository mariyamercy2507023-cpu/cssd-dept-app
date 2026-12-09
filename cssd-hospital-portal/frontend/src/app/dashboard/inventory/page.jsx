'use client';
import { useEffect, useState } from 'react';
import { PackageSearch, PlusCircle, Layers, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function InventoryAndSetsPage() {
  const { user } = useAuth();
  const isGuest = user?.role === 'guest';
  const [instruments, setInstruments] = useState([]);
  const [sets, setSets] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [drawers, setDrawers] = useState([]);
  const [filterEol, setFilterEol] = useState(false);
  const [msg, setMsg] = useState(null);

  // Register Instrument Form
  const [instForm, setInstForm] = useState({
    name: '', instrument_type: 'Forceps', category: 'General Surgery', manufacturer: '',
    max_cycles: 100, department_id: '', drawer_id: '',
  });

  // Bundle Surgical Set Form
  const [setForm, setSetForm] = useState({
    name: '', specialty: 'General Surgery', department_id: '', drawer_id: '', instrument_ids: [],
  });

  const loadAll = async () => {
    const [iRes, sRes, dRes, drRes] = await Promise.all([
      apiFetch(`/instruments${filterEol ? '?eol_only=true' : ''}`),
      apiFetch('/surgical-sets'),
      apiFetch('/admin/departments'),
      apiFetch('/drawers'),
    ]);
    setInstruments(iRes.instruments || []);
    setSets(sRes.surgical_sets || []);
    setDepartments(dRes.departments || []);
    setDrawers(drRes.drawers || []);
  };

  useEffect(() => { loadAll().catch(() => {}); }, [filterEol]);

  const handleRegisterInstrument = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiFetch('/instruments', {
        method: 'POST',
        body: JSON.stringify({
          ...instForm,
          max_cycles: Number(instForm.max_cycles) || 100,
          department_id: instForm.department_id ? Number(instForm.department_id) : null,
          drawer_id: instForm.drawer_id ? Number(instForm.drawer_id) : null,
        }),
      });
      setMsg({ type: 'success', text: `Registered "${res.instrument.name}" — Auto Barcode: ${res.instrument.barcode} | QR: ${res.instrument.qr_code}` });
      setInstForm({ name: '', instrument_type: 'Forceps', category: 'General Surgery', manufacturer: '', max_cycles: 100, department_id: '', drawer_id: '' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const toggleSetInstrument = (id) => {
    setSetForm((prev) => ({
      ...prev,
      instrument_ids: prev.instrument_ids.includes(id)
        ? prev.instrument_ids.filter((x) => x !== id)
        : [...prev.instrument_ids, id],
    }));
  };

  const handleCreateSet = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiFetch('/surgical-sets', {
        method: 'POST',
        body: JSON.stringify({
          ...setForm,
          department_id: setForm.department_id ? Number(setForm.department_id) : null,
          drawer_id: setForm.drawer_id ? Number(setForm.drawer_id) : null,
        }),
      });
      setMsg({ type: 'success', text: `Bundled Surgical Set "${res.surgical_set.name}" (${res.surgical_set.set_code})!` });
      setSetForm({ name: '', specialty: 'General Surgery', department_id: '', drawer_id: '', instrument_ids: [] });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
          <PackageSearch className="w-6 h-6 text-skybrand-500" /> 5. Master Inventory, Lifespan &amp; Surgical Sets
        </h1>
        <p className="text-xs text-slate-500">
          Register new Barcode/QR surgical instruments, monitor sterilization cycle lifespans, and bundle individual tools into standardized Surgical Sets.
        </p>
      </div>

      {msg && (
        <div className={`flex items-center gap-2 p-3 rounded-lg text-xs font-semibold ${
          msg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {msg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {!isGuest && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Register New Instrument */}
          <form onSubmit={handleRegisterInstrument} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-skybrand-500" /> Register New Instrument (Auto Barcode/QR)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder="Instrument Name (e.g. Kocher Artery Forceps)" value={instForm.name}
                onChange={(e) => setInstForm({ ...instForm, name: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <input required placeholder="Instrument Type (e.g. Forceps, Scissors)" value={instForm.instrument_type}
                onChange={(e) => setInstForm({ ...instForm, instrument_type: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <input placeholder="Category (e.g. General Surgery)" value={instForm.category}
                onChange={(e) => setInstForm({ ...instForm, category: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <input placeholder="Manufacturer (e.g. Aesculap)" value={instForm.manufacturer}
                onChange={(e) => setInstForm({ ...instForm, manufacturer: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Max Sterilization Cycles (Lifespan)</label>
                <input type="number" min="1" value={instForm.max_cycles}
                  onChange={(e) => setInstForm({ ...instForm, max_cycles: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Assign Hospital Department</label>
                <select value={instForm.department_id} onChange={(e) => setInstForm({ ...instForm, department_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                  <option value="">Unassigned</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" className="w-full py-2 rounded-lg bg-navy-900 hover:bg-skybrand-600 text-white font-bold text-xs transition">
              Register Instrument to Master DB
            </button>
          </form>

          {/* Bundle Surgical Set */}
          <form onSubmit={handleCreateSet} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" /> Bundle Individual Instruments into Surgical Set
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder="Surgical Set Name (e.g. Appendectomy Tray)" value={setForm.name}
                onChange={(e) => setSetForm({ ...setForm, name: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <input placeholder="Specialty (e.g. General Surgery)" value={setForm.specialty}
                onChange={(e) => setSetForm({ ...setForm, specialty: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <select value={setForm.department_id} onChange={(e) => setSetForm({ ...setForm, department_id: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="">Assign Department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={setForm.drawer_id} onChange={(e) => setSetForm({ ...setForm, drawer_id: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                <option value="">Assign Sterile Drawer</option>
                {drawers.map((dr) => <option key={dr.id} value={dr.id}>{dr.drawer_code} — {dr.cabinet_name}</option>)}
              </select>
            </div>
            <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1 bg-slate-50">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Select Instruments to Bundle ({setForm.instrument_ids.length} selected)</div>
              {instruments.map((inst) => (
                <label key={inst.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={setForm.instrument_ids.includes(inst.id)} onChange={() => toggleSetInstrument(inst.id)} />
                  <span className="font-mono text-[11px] text-navy-900">{inst.barcode}</span>
                  <span>{inst.name}</span>
                </label>
              ))}
            </div>
            <button type="submit" className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition">
              Create Surgical Set
            </button>
          </form>
        </div>
      )}

      {/* Surgical Sets Showcase */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-bold text-navy-900 mb-3">Bundled Surgical Sets ({sets.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sets.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 p-4 bg-slate-50 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-mono text-xs font-bold text-skybrand-600">{s.set_code}</div>
                  <div className="font-bold text-sm text-navy-900">{s.name}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">{s.status}</span>
              </div>
              <div className="text-[11px] text-slate-500">{s.specialty} • Dept: {s.department_name || '—'} • Drawer: {s.drawer_code || '—'}</div>
              <div className="pt-2 border-t border-slate-200 space-y-1">
                {(s.instruments || []).map((i) => (
                  <div key={i.id} className="text-[11px] flex justify-between">
                    <span>{i.name}</span>
                    <span className="font-mono text-slate-500">{i.barcode}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Master Inventory Lifespan Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="text-xs font-bold text-navy-900">Master Instruments &amp; Lifespan Tracker ({instruments.length})</div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 cursor-pointer">
            <input type="checkbox" checked={filterEol} onChange={(e) => setFilterEol(e.target.checked)} />
            Show EOL / Nearing-EOL Only
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-navy-900 text-white">
              <tr>
                <th className="px-3 py-2.5">Barcode</th>
                <th className="px-3 py-2.5">QR Code</th>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Zone / Stage</th>
                <th className="px-3 py-2.5">Lifespan Usage</th>
                <th className="px-3 py-2.5">Department</th>
                <th className="px-3 py-2.5">Drawer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {instruments.map((inst) => (
                <tr key={inst.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono font-bold">{inst.barcode}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">{inst.qr_code}</td>
                  <td className="px-3 py-2.5 font-semibold">{inst.name}</td>
                  <td className="px-3 py-2.5 text-skybrand-600 font-semibold">{inst.instrument_type}</td>
                  <td className="px-3 py-2.5">{inst.current_zone} / {inst.current_stage}</td>
                  <td className="px-3 py-2.5 w-48">
                    <div className="flex justify-between text-[10px] font-bold mb-1">
                      <span>{inst.sterilization_cycles_count}/{inst.max_cycles} cycles</span>
                      <span className={inst.lifespan_status === 'RETIRED_EOL' ? 'text-red-600' : inst.lifespan_status === 'NEARING_EOL' ? 'text-amber-600' : 'text-emerald-600'}>
                        {inst.lifespan_status} ({inst.lifespan_pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div className={`h-full ${inst.lifespan_status === 'RETIRED_EOL' ? 'bg-red-500' : inst.lifespan_status === 'NEARING_EOL' ? 'bg-amber-500' : 'bg-emerald-500'}`}
                        style={{ width: `${inst.lifespan_pct}%` }} />
                    </div>
                  </td>
                  <td className="px-3 py-2.5">{inst.department_name || 'Unassigned'}</td>
                  <td className="px-3 py-2.5 font-mono">{inst.drawer_code || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
