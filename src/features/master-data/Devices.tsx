import { useState, useEffect, useCallback } from "react";
import { api, type Device, type Bay, type Site, type AssignmentHistoryRow } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Badge, Modal, Button, Input, Select, ConfirmDialog, showToast } from "@/components/ui";
import { Pencil, PowerOff, Link, History } from "lucide-react";

export default function Devices() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [unmapped, setUnmapped] = useState<Device[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editModal, setEditModal] = useState<Device | null>(null);
  const [assignModal, setAssignModal] = useState<Device | null>(null);
  const [historyModal, setHistoryModal] = useState<Device | null>(null);
  const [history, setHistory] = useState<AssignmentHistoryRow[]>([]);
  const [editName, setEditName] = useState("");
  const [assignBayId, setAssignBayId] = useState("");
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState<Device | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [d, u, b, s] = await Promise.all([
        api.listDevices(), api.listUnmappedDevices(), api.listBays(), api.listSites(),
      ]);
      setDevices(d); setUnmapped(u); setBays(b); setSites(s);
    } catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function saveEdit() {
    if (!editModal) return;
    setSaving(true);
    try {
      await api.updateDevice(editModal.id, editName.trim() || null);
      showToast("Device updated", "success"); setEditModal(null); load();
    } catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
    finally { setSaving(false); }
  }

  async function saveAssign() {
    if (!assignModal || !assignBayId) return;
    setSaving(true);
    try {
      await api.assignDevice(assignModal.id, assignBayId);
      showToast("Device assigned", "success"); setAssignModal(null); load();
    } catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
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

  const siteMap = Object.fromEntries(sites.map(s => [s.id, s.name]));
  const bayMap = Object.fromEntries(bays.map(b => [b.id, `${siteMap[b.site_id] ?? "?"} / ${b.bay_number}`]));

  function DeviceTable({ rows, title }: { rows: Device[]; title: string }) {
    return (
      <div>
        <h2 className="text-sm font-semibold mb-2">{title}</h2>
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <table className="w-full text-sm table-dense">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                {["MAC Address", "Name", "Status", ""].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && <tr><td colSpan={4}><EmptyState message="None." /></td></tr>}
              {rows.map(d => (
                <tr key={d.id} className="hover:bg-muted/30">
                  <td className="px-3 py-2 font-mono text-xs">{d.mac}</td>
                  <td className="px-3 py-2 text-muted-foreground">{d.name ?? "—"}</td>
                  <td className="px-3 py-2"><Badge variant={d.is_active ? "success" : "muted"}>{d.is_active ? "Active" : "Inactive"}</Badge></td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2 justify-end">
                      <button onClick={() => { setEditModal(d); setEditName(d.name ?? ""); }} className="text-muted-foreground hover:text-foreground" title="Edit name"><Pencil size={14} /></button>
                      <button onClick={() => { setAssignModal(d); setAssignBayId(bays[0]?.id ?? ""); }} className="text-muted-foreground hover:text-foreground" title="Assign to bay"><Link size={14} /></button>
                      <button onClick={() => openHistory(d)} className="text-muted-foreground hover:text-foreground" title="Assignment history"><History size={14} /></button>
                      {d.is_active && <button onClick={() => setDeactivating(d)} className="text-muted-foreground hover:text-destructive" title="Deactivate"><PowerOff size={14} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5">
      <h1 className="text-lg font-semibold">Devices</h1>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}
      {!loading && !error && (
        <>
          {unmapped.length > 0 && (
            <div className="rounded border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 p-3 text-sm text-amber-800 dark:text-amber-300">
              ⚠ {unmapped.length} unmapped device(s) — assign them to a bay to link transactions.
            </div>
          )}
          <DeviceTable rows={unmapped} title={`Unmapped Devices (${unmapped.length})`} />
          <DeviceTable rows={devices.filter(d => !unmapped.find(u => u.id === d.id))} title="All Devices" />
        </>
      )}

      {/* Edit name */}
      <Modal open={!!editModal} onClose={() => setEditModal(null)} title="Edit Device Name" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setEditModal(null)} disabled={saving}>Cancel</Button><Button size="sm" onClick={saveEdit} loading={saving}>Save</Button></>}>
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground font-mono">{editModal?.mac}</p>
          <Input label="Display Name (optional)" value={editName} onChange={e => setEditName(e.target.value)} placeholder="e.g. Truck 01" autoFocus />
        </div>
      </Modal>

      {/* Assign */}
      <Modal open={!!assignModal} onClose={() => setAssignModal(null)} title="Assign Device to Bay" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setAssignModal(null)} disabled={saving}>Cancel</Button><Button size="sm" onClick={saveAssign} loading={saving}>Assign</Button></>}>
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground font-mono">{assignModal?.mac}</p>
          <Select label="Bay" value={assignBayId} onChange={e => setAssignBayId(e.target.value)}
            options={bays.map(b => ({ value: b.id, label: bayMap[b.id] ?? b.bay_number }))} />
        </div>
      </Modal>

      {/* History */}
      <Modal open={!!historyModal} onClose={() => setHistoryModal(null)} title="Assignment History" size="lg"
        footer={<Button variant="outline" size="sm" onClick={() => setHistoryModal(null)}>Close</Button>}>
        <table className="w-full text-xs table-dense">
          <thead className="bg-muted/50 border-b border-border">
            <tr>{["Site", "Bay", "From", "To"].map(h => <th key={h} className="px-2 py-1.5 text-left font-medium text-muted-foreground">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {history.length === 0 && <tr><td colSpan={4}><EmptyState message="No history." /></td></tr>}
            {history.map(h => (
              <tr key={h.id}>
                <td className="px-2 py-1">{h.site_name}</td>
                <td className="px-2 py-1">{h.bay_number}</td>
                <td className="px-2 py-1">{h.valid_from.slice(0, 19).replace("T", " ")}</td>
                <td className="px-2 py-1">{h.valid_to ? h.valid_to.slice(0, 19).replace("T", " ") : <Badge variant="success">Current</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>

      <ConfirmDialog open={!!deactivating} onClose={() => setDeactivating(null)} onConfirm={doDeactivate}
        title="Deactivate Device" message={`Deactivate device ${deactivating?.mac}?`} confirmLabel="Deactivate" />
    </div>
  );
}
