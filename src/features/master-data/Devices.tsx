import { useState, useEffect, useCallback } from "react";
import { api, type Device, type Bay, type Site, type AssignmentHistoryRow } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Badge, Modal, Button, Input, Select, ConfirmDialog, showToast } from "@/components/ui";
import { Plus, Pencil, PowerOff, Link, History, RefreshCw, Trash2 } from "lucide-react";

export default function Devices() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);

  const [createModal, setCreateModal] = useState(false);
  const [createMac, setCreateMac] = useState("");
  const [createName, setCreateName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const [editModal, setEditModal] = useState<Device | null>(null);
  const [editName, setEditName] = useState("");

  const [assignModal, setAssignModal] = useState<Device | null>(null);
  const [assignBayId, setAssignBayId] = useState("");

  const [historyModal, setHistoryModal] = useState<Device | null>(null);
  const [history, setHistory] = useState<AssignmentHistoryRow[]>([]);

  const [deactivating, setDeactivating] = useState<Device | null>(null);
  const [deleting, setDeleting] = useState<Device | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [d, b, s] = await Promise.all([api.listDevices(), api.listBays(), api.listSites()]);
      setDevices(d); setBays(b); setSites(s);
    } catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function doCreate() {
    if (!createMac.trim()) { setCreateError("MAC address is required."); return; }
    setSaving(true); setCreateError(null);
    try {
      await api.createDevice(createMac.trim(), createName.trim() || undefined);
      showToast("Device created", "success");
      setCreateModal(false); setCreateMac(""); setCreateName(""); load();
    } catch (e: unknown) { setCreateError((e as { message?: string }).message ?? "Failed"); }
    finally { setSaving(false); }
  }

  async function saveEdit() {
    if (!editModal) return;
    setSaving(true);
    try { await api.updateDevice(editModal.id, editName.trim() || null); showToast("Device updated", "success"); setEditModal(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
    finally { setSaving(false); }
  }

  async function saveAssign() {
    if (!assignModal || !assignBayId) return;
    setSaving(true);
    try { await api.assignDevice(assignModal.id, assignBayId); showToast("Device assigned", "success"); setAssignModal(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
    finally { setSaving(false); }
  }

  async function openHistory(d: Device) {
    setHistoryModal(d);
    const h = await api.listAssignmentHistory(d.id);
    setHistory(h);
  }

  async function doDeactivate() {
    if (!deactivating) return;
    try { await api.deactivateDevice(deactivating.id); showToast("Device deactivated", "info"); setDeactivating(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  async function doDelete() {
    if (!deleting) return;
    try { await api.deleteDevice(deleting.id); showToast("Device deleted", "success"); setDeleting(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); setDeleting(null); }
  }

  async function doReactivate(d: Device) {
    try { await api.reactivateDevice(d.id); showToast("Device reactivated", "success"); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  const siteMap = Object.fromEntries(sites.map((s) => [s.id, s.name]));
  const bayMap = Object.fromEntries(bays.map((b) => [b.id, `${siteMap[b.site_id] ?? "?"} / ${b.bay_number}`]));

  const [unmappedIds, setUnmappedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    api.listUnmappedDevices().then((u) => setUnmappedIds(new Set(u.map((d) => d.id)))).catch(() => {});
  }, [devices]);

  const visible = showInactive ? devices : devices.filter((d) => d.is_active);

  const btnCls = "p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-bg)]";
  const dangerBtnCls = "p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20";

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-[var(--color-fg)]">Devices</h1>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-[var(--color-fg-muted)] cursor-pointer select-none">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded border-[var(--color-border)]" />
            Show inactive
          </label>
          <Button size="sm" onClick={() => { setCreateMac(""); setCreateName(""); setCreateError(null); setCreateModal(true); }}>
            <Plus size={14} /> New Device
          </Button>
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && (
        <>
          {unmappedIds.size > 0 && (
            <div className="rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 p-3 text-sm font-medium text-amber-900 dark:text-amber-300">
              ⚠ {unmappedIds.size} unmapped device(s) — assign them to a bay to link transactions.
            </div>
          )}

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
            <table className="w-full text-sm table-dense">
              <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
                <tr>
                  {["MAC Address", "Name", "Assignment", "Status", "Actions"].map((h) => (
                    <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {visible.length === 0 && <tr><td colSpan={5}><EmptyState message="No devices yet." /></td></tr>}
                {visible.map((d) => (
                  <tr key={d.id} className="hover:bg-[var(--color-bg)]">
                    <td className="px-3 py-2 font-mono text-xs text-[var(--color-fg)]">{d.mac}</td>
                    <td className="px-3 py-2 text-[var(--color-fg-muted)]">{d.name ?? <span className="italic text-xs">—</span>}</td>
                    <td className="px-3 py-2 text-xs">
                      {unmappedIds.has(d.id)
                        ? <span className="text-amber-500">Unmapped</span>
                        : <span className="text-green-600 dark:text-green-400">Assigned</span>}
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant={d.is_active ? "success" : "muted"}>{d.is_active ? "Active" : "Inactive"}</Badge>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setEditModal(d); setEditName(d.name ?? ""); }} className={btnCls} title="Edit name"><Pencil size={14} /></button>
                        <button onClick={() => { setAssignModal(d); setAssignBayId(bays[0]?.id ?? ""); }} className={btnCls} title="Assign to bay"><Link size={14} /></button>
                        <button onClick={() => openHistory(d)} className={btnCls} title="Assignment history"><History size={14} /></button>
                        {d.is_active ? (
                          <button onClick={() => setDeactivating(d)} className={dangerBtnCls} title="Deactivate"><PowerOff size={14} /></button>
                        ) : (
                          <button onClick={() => doReactivate(d)}
                            className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20" title="Reactivate">
                            <RefreshCw size={14} />
                          </button>
                        )}
                        <button onClick={() => setDeleting(d)} className={dangerBtnCls} title="Delete"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="New Device" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setCreateModal(false)} disabled={saving}>Cancel</Button><Button size="sm" onClick={doCreate} loading={saving}>Create</Button></>}>
        <div className="space-y-3">
          <Input label="MAC Address" value={createMac} onChange={(e) => setCreateMac(e.target.value)}
            placeholder="e.g. AA:BB:CC:DD:EE:FF" error={createError ?? undefined} autoFocus />
          <Input label="Display Name (optional)" value={createName} onChange={(e) => setCreateName(e.target.value)} placeholder="e.g. Truck 01" />
          <p className="text-xs text-[var(--color-fg-muted)]">MAC will be normalized automatically. Devices are also created automatically on first file import.</p>
        </div>
      </Modal>

      <Modal open={!!editModal} onClose={() => setEditModal(null)} title="Edit Device Name" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setEditModal(null)} disabled={saving}>Cancel</Button><Button size="sm" onClick={saveEdit} loading={saving}>Save</Button></>}>
        <div className="space-y-2">
          <p className="text-xs text-[var(--color-fg-muted)] font-mono bg-[var(--color-bg)] px-2 py-1 rounded-lg border border-[var(--color-border)]">{editModal?.mac}</p>
          <Input label="Display Name (optional)" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="e.g. Truck 01" autoFocus />
        </div>
      </Modal>

      <Modal open={!!assignModal} onClose={() => setAssignModal(null)} title="Assign Device to Bay" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setAssignModal(null)} disabled={saving}>Cancel</Button><Button size="sm" onClick={saveAssign} loading={saving} disabled={!assignBayId}>Assign</Button></>}>
        <div className="space-y-3">
          <p className="text-xs text-[var(--color-fg-muted)] font-mono bg-[var(--color-bg)] px-2 py-1 rounded-lg border border-[var(--color-border)]">{assignModal?.mac}</p>
          {bays.filter((b) => b.is_active).length === 0
            ? <p className="text-sm text-amber-600">No active bays available. Create a bay first.</p>
            : <Select label="Bay" value={assignBayId} onChange={(e) => setAssignBayId(e.target.value)}
                options={bays.filter((b) => b.is_active).map((b) => ({ value: b.id, label: bayMap[b.id] ?? b.bay_number }))} />
          }
        </div>
      </Modal>

      <Modal open={!!historyModal} onClose={() => setHistoryModal(null)} title="Assignment History" size="lg"
        footer={<Button variant="outline" size="sm" onClick={() => setHistoryModal(null)}>Close</Button>}>
        <p className="text-xs text-[var(--color-fg-muted)] font-mono mb-3">{historyModal?.mac}</p>
        <table className="w-full text-xs table-dense">
          <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
            <tr>{["Site", "Bay", "From", "To"].map((h) => <th key={h} className="px-2 py-1.5 text-left font-medium text-[var(--color-fg-muted)]">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {history.length === 0 && <tr><td colSpan={4}><EmptyState message="No history." /></td></tr>}
            {history.map((h) => (
              <tr key={h.id}>
                <td className="px-2 py-1 text-[var(--color-fg)]">{h.site_name}</td>
                <td className="px-2 py-1 text-[var(--color-fg)]">{h.bay_number}</td>
                <td className="px-2 py-1 text-[var(--color-fg-muted)]">{h.valid_from.slice(0, 19).replace("T", " ")}</td>
                <td className="px-2 py-1">{h.valid_to ? <span className="text-[var(--color-fg-muted)]">{h.valid_to.slice(0, 19).replace("T", " ")}</span> : <Badge variant="success">Current</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>

      <ConfirmDialog open={!!deactivating} onClose={() => setDeactivating(null)} onConfirm={doDeactivate}
        title="Deactivate Device" message={`Deactivate device ${deactivating?.mac}?`} confirmLabel="Deactivate" />

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={doDelete}
        title="Delete Device" message={`Permanently delete device ${deleting?.mac}? Blocked if transactions or alarms exist.`}
        confirmLabel="Delete" variant="danger" />
    </div>
  );
}
