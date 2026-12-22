import { useState, useEffect, useCallback } from "react";
import { api, type Device, type Bay, type Site, type AssignmentHistoryRow } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Badge, Modal, Button, Input, Select, ConfirmDialog, showToast, Pagination } from "@/components/ui";
import { Plus, Pencil, PowerOff, Link, History, RefreshCw, Trash2, Cpu } from "lucide-react";
import MultiSelect from "@/components/MultiSelect";

export default function Devices() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [siteFilter, setSiteFilter] = useState<string[]>([]);
  const [bayFilter, setBayFilter] = useState<string[]>([]);
  const [productFilter, setProductFilter] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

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
    if (!editName.trim()) { showToast("Product is required", "error"); return; }
    setSaving(true);
    try {
      await api.updateDevice(editModal.id, editName.trim());
      showToast("Device updated", "success"); setEditModal(null); load();
    } catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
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

  // assignment lookup: device_id → bay_id
  const [currentAssignments, setCurrentAssignments] = useState<Record<string, string>>({});
  const [unmappedIds, setUnmappedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    api.listUnmappedDevices().then((u) => setUnmappedIds(new Set(u.map((d) => d.id)))).catch(() => {});
  }, [devices]);

  // build assignment map from history for filtering
  useEffect(() => {
    api.listAssignmentHistory().then((rows) => {
      const map: Record<string, string> = {};
      rows.filter((r) => !r.valid_to).forEach((r) => { map[r.device_id] = r.bay_id; });
      setCurrentAssignments(map);
    }).catch(() => {});
  }, [devices]);

  const productOptions = devices
    .filter((d) => d.name)
    .map((d) => ({ value: d.name!, label: d.name! }))
    .filter((o, i, arr) => arr.findIndex((x) => x.label === o.label) === i);

  const filteredBaysForFilter = siteFilter.length > 0
    ? bays.filter((b) => siteFilter.includes(b.site_id))
    : bays;

  const allVisible = (showInactive ? devices : devices.filter((d) => d.is_active))
    .filter((d) => {
      if (siteFilter.length > 0) {
        const bayId = currentAssignments[d.id];
        const bay = bays.find((b) => b.id === bayId);
        if (!bay || !siteFilter.includes(bay.site_id)) return false;
      }
      if (bayFilter.length > 0) {
        const bayId = currentAssignments[d.id];
        if (!bayId || !bayFilter.includes(bayId)) return false;
      }
      if (productFilter.length > 0) {
        if (!d.name || !productFilter.includes(d.name)) return false;
      }
      return true;
    });
  const pagedVisible = allVisible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const btnCls = "p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-bg)]";
  const dangerBtnCls = "p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-red-600 hover:bg-red-50";

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
            <Cpu size={18} className="text-[#db0b31]" /> Devices
          </h1>
          <p className="text-xs text-[var(--color-fg-muted)]">{allVisible.length} records</p>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex flex-wrap gap-3 items-center">
        <MultiSelect
          placeholder="All Sites"
          options={sites.map((s) => ({ value: s.id, label: s.name }))}
          selected={siteFilter}
          onChange={(v) => { setSiteFilter(v); setBayFilter([]); setPage(1); }}
        />
        <MultiSelect
          placeholder="All Bays"
          options={filteredBaysForFilter.map((b) => ({ value: b.id, label: b.bay_number }))}
          selected={bayFilter}
          onChange={(v) => { setBayFilter(v); setPage(1); }}
        />
        <MultiSelect
          placeholder="All Products"
          options={productOptions}
          selected={productFilter}
          onChange={(v) => { setProductFilter(v); setPage(1); }}
        />
        <label className="flex items-center gap-2 h-8 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-fg)] cursor-pointer select-none hover:bg-[var(--color-bg)] transition-colors">
          <span className={`w-8 h-4 rounded-full transition-colors relative ${
            showInactive ? "bg-[#db0b31]" : "bg-[var(--color-border)]"
          }`}>
            <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${
              showInactive ? "translate-x-4" : "translate-x-0.5"
            }`} />
          </span>
          Show inactive
          <input type="checkbox" checked={showInactive} onChange={(e) => { setShowInactive(e.target.checked); setPage(1); }} className="sr-only" />
        </label>
        <div className="ml-auto">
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
            <div className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              ⚠ {unmappedIds.size} unmapped device(s) — assign them to a bay to link transactions.
            </div>
          )}

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
            <table className="w-full text-xs table-dense">
              <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
                <tr>
                  {["MAC Address", "Product", "Assignment", "Status", "Actions"].map((h) => (
                    <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {allVisible.length === 0 && <tr><td colSpan={5}><EmptyState message="No devices yet." /></td></tr>}
                {pagedVisible.map((d) => (
                  <tr key={d.id} className="hover:bg-[var(--color-bg)]">
                    <td className="px-3 py-1.5 whitespace-nowrap font-mono text-[var(--color-fg)]">{d.mac}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{d.name ?? "—"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap">
                      {unmappedIds.has(d.id)
                        ? <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium bg-amber-100 text-amber-800 border-amber-300">Unmapped</span>
                        : <span className="inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium bg-green-100 text-green-800 border-green-300">Assigned</span>}
                    </td>
                    <td className="px-3 py-1.5">
                      <Badge variant={d.is_active ? "success" : "muted"}>{d.is_active ? "Active" : "Inactive"}</Badge>
                    </td>
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setEditModal(d); setEditName(d.name ?? ""); }} className={btnCls} title="Edit"><Pencil size={14} /></button>
                        <button onClick={() => { setAssignModal(d); setAssignBayId(bays[0]?.id ?? ""); }} className={btnCls} title="Assign to bay"><Link size={14} /></button>
                        <button onClick={() => openHistory(d)} className={btnCls} title="Assignment history"><History size={14} /></button>
                        {d.is_active ? (
                          <button onClick={() => setDeactivating(d)} className={dangerBtnCls} title="Deactivate"><PowerOff size={14} /></button>
                        ) : (
                          <button onClick={() => doReactivate(d)}
                            className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-green-600 hover:bg-green-50" title="Reactivate">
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
            {allVisible.length > PAGE_SIZE && (
              <div className="px-3 py-2 border-t border-[var(--color-border)]">
                <Pagination page={page} pageSize={PAGE_SIZE} total={allVisible.length} onPage={setPage} />
              </div>
            )}
          </div>
        </>
      )}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="New Device" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setCreateModal(false)} disabled={saving}>Cancel</Button><Button size="sm" onClick={doCreate} loading={saving}>Create</Button></>}>
        <div className="space-y-3">
          <Input label="MAC Address" value={createMac} onChange={(e) => setCreateMac(e.target.value)}
            placeholder="e.g. AA:BB:CC:DD:EE:FF" error={createError ?? undefined} autoFocus />
          <Input label="Product" value={createName} onChange={(e) => setCreateName(e.target.value)} placeholder="e.g. FlexiMix 200" />
          <p className="text-xs text-[var(--color-fg-muted)]">MAC will be normalized automatically. Devices are also created automatically on first file import.</p>
        </div>
      </Modal>

      <Modal open={!!editModal} onClose={() => setEditModal(null)} title="Edit Device" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setEditModal(null)} disabled={saving}>Cancel</Button><Button size="sm" onClick={saveEdit} loading={saving}>Save</Button></>}>
        <div className="space-y-2">
          <p className="text-xs text-[var(--color-fg-muted)] font-mono bg-[var(--color-bg)] px-2 py-1 rounded-lg border border-[var(--color-border)]">{editModal?.mac}</p>
          <Input label="Product" value={editName} onChange={(e) => setEditName(e.target.value)}
            placeholder="e.g. FlexiMix 200" autoFocus
            onKeyDown={(e) => e.key === "Enter" && saveEdit()} />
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
