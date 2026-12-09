'use client';
import { useEffect, useState } from 'react';
import {
  ShieldCheck, Download, Users, GripVertical, Building2, Activity,
  Edit3, Save, PlusCircle, CheckCircle2, AlertCircle, KeyRound
} from 'lucide-react';
import { apiFetch, downloadExcelExport } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

const ROLE_CARDS = [
  { role: 'admin', title: 'CSSD Admin Template', desc: 'Full system control, Excel exports, OT & Staff management', color: 'border-navy-900 bg-navy-900 text-white' },
  { role: 'staff', title: 'CSSD Technician / Staff', desc: 'Zones I–III scanning, batches, checklists, delivery dispatch', color: 'border-skybrand-500 bg-sky-50 text-navy-900' },
  { role: 'guest', title: 'Restricted Guest Observer', desc: 'Read-only KPI, inventory & drawer view only', color: 'border-amber-300 bg-amber-50 text-amber-900' },
];

export default function AdminPanelPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('staff');
  const [staff, setStaff] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [ots, setOts] = useState([]);
  const [activities, setActivities] = useState([]);
  const [nextIdPreview, setNextIdPreview] = useState('CSSD-STF-2003');

  // Drag-and-drop Staff onboarding form
  const [droppedRole, setDroppedRole] = useState('staff');
  const [isOverOnboard, setIsOverOnboard] = useState(false);
  const [newStaff, setNewStaff] = useState({ full_name: '', email: '', phone: '', department_id: '' });
  const [createdCreds, setCreatedCreds] = useState(null);

  // OT Editor state
  const [editingOtId, setEditingOtId] = useState(null);
  const [otDraft, setOtDraft] = useState({});
  const [newOt, setNewOt] = useState({ ot_code: '', name: '', floor: 'Floor 2', department_id: '', lead_coordinator: '', status: 'ACTIVE' });

  // Department creation
  const [newDept, setNewDept] = useState({ code: '', name: '', floor: 'Floor 2', head_name: '', contact_ext: '' });

  const [banner, setBanner] = useState(null);

  const loadAll = async () => {
    const [stRes, depRes, otRes, actRes] = await Promise.all([
      apiFetch('/staff'),
      apiFetch('/admin/departments'),
      apiFetch('/admin/ots'),
      apiFetch('/admin/activity?limit=100'),
    ]);
    setStaff(stRes.staff || []);
    setDepartments(depRes.departments || []);
    setOts(otRes.operation_theaters || []);
    setActivities(actRes.activities || []);
  };

  useEffect(() => {
    if (user?.role === 'admin') loadAll().catch(() => {});
  }, [user]);

  useEffect(() => {
    if (user?.role === 'admin') {
      apiFetch(`/auth/next-login-id?role=${droppedRole}`)
        .then((r) => setNextIdPreview(r.next_login_id))
        .catch(() => {});
    }
  }, [droppedRole, staff.length, user]);

  if (user?.role !== 'admin') {
    return <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 font-semibold">Access Denied: Admin privileges required.</div>;
  }

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setBanner(null);
    setCreatedCreds(null);
    try {
      const res = await apiFetch('/staff', {
        method: 'POST',
        body: JSON.stringify({
          ...newStaff,
          role: droppedRole,
          department_id: newStaff.department_id ? Number(newStaff.department_id) : null,
        }),
      });
      setCreatedCreds(res.generated_credentials);
      setNewStaff({ full_name: '', email: '', phone: '', department_id: '' });
      setBanner({ type: 'success', text: `Onboarded ${res.staff.full_name} with auto-generated Login ID ${res.staff.login_id}.` });
      loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleDropStaffOnDept = async (staffId, deptId, deptName) => {
    setBanner(null);
    try {
      await apiFetch(`/staff/${staffId}`, {
        method: 'PATCH',
        body: JSON.stringify({ department_id: deptId }),
      });
      setBanner({ type: 'success', text: `Assigned staff member to ${deptName} via Drag-and-Drop.` });
      loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleSaveOt = async (id) => {
    setBanner(null);
    try {
      await apiFetch(`/admin/ots/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...otDraft,
          department_id: otDraft.department_id ? Number(otDraft.department_id) : null,
        }),
      });
      setEditingOtId(null);
      setBanner({ type: 'success', text: 'Operation Theater details updated successfully.' });
      loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleCreateOt = async (e) => {
    e.preventDefault();
    setBanner(null);
    try {
      await apiFetch('/admin/ots', {
        method: 'POST',
        body: JSON.stringify({ ...newOt, department_id: newOt.department_id ? Number(newOt.department_id) : null }),
      });
      setNewOt({ ot_code: '', name: '', floor: 'Floor 2', department_id: '', lead_coordinator: '', status: 'ACTIVE' });
      setBanner({ type: 'success', text: 'New Operation Theater created.' });
      loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    setBanner(null);
    try {
      await apiFetch('/admin/departments', { method: 'POST', body: JSON.stringify(newDept) });
      setNewDept({ code: '', name: '', floor: 'Floor 2', head_name: '', contact_ext: '' });
      setBanner({ type: 'success', text: 'New Hospital Department created.' });
      loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleExcelDownload = async () => {
    setBanner(null);
    try {
      await downloadExcelExport();
      setBanner({ type: 'success', text: 'Downloaded standardized multi-sheet CSSD Master Registry Excel (.xlsx).' });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-skybrand-500" /> 6. CSSD Admin Panel &amp; Operations Control
          </h1>
          <p className="text-xs text-slate-500">
            Drag-and-Drop Staff Management, Auto-Generated Login IDs, Operation Theater Editor, What/When/Why Audit Trail &amp; Excel Registry Export.
          </p>
        </div>

        <button onClick={handleExcelDownload}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow transition">
          <Download className="w-4 h-4" /> Export Excel Report (Master Registry)
        </button>
      </div>

      {banner && (
        <div className={`flex items-center gap-2 p-3 rounded-lg text-xs font-semibold ${
          banner.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {banner.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'staff', label: 'Drag-and-Drop Staff & Departments', icon: Users },
          { id: 'ots', label: 'Operation Theaters (OT Editor)', icon: Building2 },
          { id: 'activity', label: 'Recent Activity (What / When / Why)', icon: Activity },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition ${
                tab === item.id ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}>
              <Icon className="w-4 h-4" /> {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Drag-and-Drop Staff & Department Assignment */}
      {tab === 'staff' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Draggable Role Templates */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="text-sm font-bold text-navy-900">Step 1: Drag a Role Card →</div>
              <p className="text-[11px] text-slate-500">Drag any role template into the Onboarding Drop Zone to auto-generate its Login ID &amp; default password.</p>
              <div className="space-y-2.5">
                {ROLE_CARDS.map((rc) => (
                  <div
                    key={rc.role}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/cssd-role', rc.role)}
                    onClick={() => setDroppedRole(rc.role)}
                    className={`cursor-grab active:cursor-grabbing p-3.5 rounded-xl border-2 transition ${rc.color}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">{rc.title}</span>
                      <GripVertical className="w-4 h-4 opacity-70" />
                    </div>
                    <p className="text-[11px] opacity-80 mt-1">{rc.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Onboarding Drop Zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setIsOverOnboard(true); }}
              onDragLeave={() => setIsOverOnboard(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsOverOnboard(false);
                const role = e.dataTransfer.getData('text/cssd-role');
                if (role) setDroppedRole(role);
              }}
              className={`lg:col-span-2 rounded-xl border-2 border-dashed p-5 transition ${
                isOverOnboard ? 'border-skybrand-500 bg-sky-50' : 'border-slate-300 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <div className="text-sm font-bold text-navy-900">Step 2: Staff Onboarding Drop Zone</div>
                  <div className="text-xs text-slate-500">Selected Role: <strong className="uppercase text-skybrand-600">{droppedRole}</strong></div>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-mono">
                  Next Auto Login ID: <strong>{nextIdPreview}</strong>
                </div>
              </div>

              <form onSubmit={handleCreateStaff} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Full Name" value={newStaff.full_name}
                  onChange={(e) => setNewStaff({ ...newStaff, full_name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                <input required type="email" placeholder="Hospital Email" value={newStaff.email}
                  onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                <input placeholder="Phone Number" value={newStaff.phone}
                  onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
                <select value={newStaff.department_id} onChange={(e) => setNewStaff({ ...newStaff, department_id: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                  <option value="">Assign Hospital Department</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <button type="submit" className="sm:col-span-2 py-2.5 rounded-lg bg-skybrand-500 hover:bg-skybrand-600 text-white font-bold text-xs shadow transition">
                  Create Staff Account &amp; Generate Default Credentials
                </button>
              </form>

              {createdCreds && (
                <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-emerald-900">
                    <KeyRound className="w-4 h-4" />
                    <span>Generated Login ID: <code className="font-mono bg-white px-2 py-0.5 rounded">{createdCreds.login_id}</code></span>
                    <span>Default Password: <code className="font-mono bg-white px-2 py-0.5 rounded">{createdCreds.default_password}</code></span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Drag Staff onto Departments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-bold text-navy-900 mb-2">Staff Directory (Drag Any Staff Card → Department)</h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {staff.map((s) => (
                  <div
                    key={s.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/cssd-staff-id', String(s.id))}
                    className="cursor-grab active:cursor-grabbing p-3 rounded-lg border border-slate-200 hover:border-skybrand-500 bg-slate-50 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <GripVertical className="w-4 h-4 text-slate-400" />
                      <div>
                        <div className="font-bold text-navy-900">{s.full_name} <span className="font-mono text-skybrand-600">({s.login_id})</span></div>
                        <div className="text-[11px] text-slate-500">{s.email} • Dept: <strong>{s.department_name || 'Unassigned'}</strong></div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white border border-slate-200">{s.role}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-sm font-bold text-navy-900">Hospital Department Drop Zones</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {departments.map((d) => (
                  <div
                    key={d.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const staffId = e.dataTransfer.getData('text/cssd-staff-id');
                      if (staffId) handleDropStaffOnDept(Number(staffId), d.id, d.name);
                    }}
                    className="p-3.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-skybrand-500 hover:bg-sky-50/60 transition"
                  >
                    <div className="font-bold text-xs text-navy-900">{d.name}</div>
                    <div className="text-[11px] text-slate-500">{d.code} • {d.floor}</div>
                    <div className="mt-2 flex gap-2 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded bg-sky-100 text-skybrand-700">Staff: {d.staff_count}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">Tools: {d.instrument_count}</span>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCreateDept} className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input required placeholder="Code (DEPT-ENT)" value={newDept.code} onChange={(e) => setNewDept({ ...newDept, code: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
                <input required placeholder="Department Name" value={newDept.name} onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
                <input placeholder="Floor" value={newDept.floor} onChange={(e) => setNewDept({ ...newDept, floor: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
                <button type="submit" className="rounded-lg bg-navy-900 text-white text-xs font-bold px-3 py-1.5">+ Add Dept</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Operation Theaters (OT Editor) */}
      {tab === 'ots' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateOt} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input required placeholder="OT Code (OT-05)" value={newOt.ot_code} onChange={(e) => setNewOt({ ...newOt, ot_code: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input required placeholder="OT Name" value={newOt.name} onChange={(e) => setNewOt({ ...newOt, name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input placeholder="Floor" value={newOt.floor} onChange={(e) => setNewOt({ ...newOt, floor: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <select value={newOt.department_id} onChange={(e) => setNewOt({ ...newOt, department_id: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
              <option value="">Department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <input placeholder="Lead Coordinator" value={newOt.lead_coordinator} onChange={(e) => setNewOt({ ...newOt, lead_coordinator: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <button type="submit" className="rounded-lg bg-skybrand-500 hover:bg-skybrand-600 text-white font-bold text-xs flex items-center justify-center gap-1">
              <PlusCircle className="w-4 h-4" /> Add OT
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-900 text-white">
                <tr>
                  <th className="px-3 py-2.5">OT Code</th>
                  <th className="px-3 py-2.5">OT Name</th>
                  <th className="px-3 py-2.5">Floor</th>
                  <th className="px-3 py-2.5">Department</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Lead Coordinator</th>
                  <th className="px-3 py-2.5">Notes</th>
                  <th className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ots.map((ot) => {
                  const editing = editingOtId === ot.id;
                  return (
                    <tr key={ot.id}>
                      <td className="px-3 py-2.5 font-mono font-bold">{ot.ot_code}</td>
                      <td className="px-3 py-2.5">
                        {editing ? <input value={otDraft.name || ''} onChange={(e) => setOtDraft({ ...otDraft, name: e.target.value })} className="border rounded px-2 py-1 w-full" /> : ot.name}
                      </td>
                      <td className="px-3 py-2.5">
                        {editing ? <input value={otDraft.floor || ''} onChange={(e) => setOtDraft({ ...otDraft, floor: e.target.value })} className="border rounded px-2 py-1 w-24" /> : ot.floor}
                      </td>
                      <td className="px-3 py-2.5">
                        {editing ? (
                          <select value={otDraft.department_id || ''} onChange={(e) => setOtDraft({ ...otDraft, department_id: e.target.value })} className="border rounded px-2 py-1 bg-white">
                            <option value="">Unassigned</option>
                            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                          </select>
                        ) : (ot.department_name || '—')}
                      </td>
                      <td className="px-3 py-2.5">
                        {editing ? (
                          <select value={otDraft.status || 'ACTIVE'} onChange={(e) => setOtDraft({ ...otDraft, status: e.target.value })} className="border rounded px-2 py-1 bg-white">
                            <option value="ACTIVE">ACTIVE</option>
                            <option value="IN_SURGERY">IN_SURGERY</option>
                            <option value="STERILIZING">STERILIZING</option>
                            <option value="MAINTENANCE">MAINTENANCE</option>
                          </select>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-skybrand-700">{ot.status}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {editing ? <input value={otDraft.lead_coordinator || ''} onChange={(e) => setOtDraft({ ...otDraft, lead_coordinator: e.target.value })} className="border rounded px-2 py-1 w-full" /> : (ot.lead_coordinator || '—')}
                      </td>
                      <td className="px-3 py-2.5">
                        {editing ? <input value={otDraft.notes || ''} onChange={(e) => setOtDraft({ ...otDraft, notes: e.target.value })} className="border rounded px-2 py-1 w-full" /> : (ot.notes || '—')}
                      </td>
                      <td className="px-3 py-2.5">
                        {editing ? (
                          <button onClick={() => handleSaveOt(ot.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-bold">
                            <Save className="w-3.5 h-3.5" /> Save
                          </button>
                        ) : (
                          <button onClick={() => { setEditingOtId(ot.id); setOtDraft(ot); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 font-semibold">
                            <Edit3 className="w-3.5 h-3.5" /> Edit OT
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Recent Activity (Structured WHAT / WHEN / WHY) */}
      {tab === 'activity' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-navy-900 text-white">
              <tr>
                <th className="px-3 py-2.5">When (Timestamp)</th>
                <th className="px-3 py-2.5">Actor</th>
                <th className="px-3 py-2.5">Action / Zone</th>
                <th className="px-3 py-2.5">What Happened</th>
                <th className="px-3 py-2.5">Why (Reason)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activities.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50 align-top">
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{new Date(a.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-bold text-navy-900">{a.actor_name}</div>
                    <div className="font-mono text-[10px] text-skybrand-600">{a.actor_login_id} ({a.actor_role})</div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-bold">{a.action_type}</div>
                    <div className="text-[10px] text-slate-500">{a.zone || 'SYSTEM'}</div>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-slate-800">{a.what_happened}</td>
                  <td className="px-3 py-2.5 text-slate-600">{a.why_reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
