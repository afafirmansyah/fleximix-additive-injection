import { useState, useEffect, useCallback } from "react";
import { api, type Bay, type Site } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Badge, Modal, Button, Input, Select, ConfirmDialog, showToast } from "@/components/ui";
import MultiSelect from "@/components/MultiSelect";
import { Plus, Pencil, PowerOff, RefreshCw, Trash2, Layers } from "lucide-react";

export default function Bays() {
  const [bays, setBays] = useState<Bay[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [siteFilters, setSiteFilters] = useState<string[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<"create" | "edit" | null>(null);
  const [editing, setEditing] = useState<Bay | null>(null);
  const [bayNumber, setBayNumber] = useState("");
  const [siteId, setSiteId] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState<Bay | null>(null);
  const [deleting, setDeleting] = useState<Bay | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [b, s] = await Promise.all([api.listBays(), api.listSites()]);
      setBays(b); setSites(s);
    } catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed to load"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setEditing(null); setBayNumber("");
    setSiteId(sites.find((s) => s.is_active)?.id ?? sites[0]?.id ?? "");
    setFormError(null); setModal("create");
  }
  function openEdit(b: Bay) { setEditing(b); setBayNumber(b.bay_number); setSiteId(b.site_id); setFormError(null); setModal("edit"); }

  async function save() {
    if (!bayNumber.trim()) { setFormError("Bay number is required."); return; }
    if (!siteId) { setFormError("Site is required."); return; }
    setSaving(true); setFormError(null);
    try {
      if (modal === "create") { await api.createBay(siteId, bayNumber.trim()); showToast("Bay created", "success"); }
      else if (editing) { await api.updateBay(editing.id, bayNumber.trim()); showToast("Bay updated", "success"); }
      setModal(null); load();
    } catch (e: unknown) { setFormError((e as { message?: string }).message ?? "Failed"); }
    finally { setSaving(false); }
  }

  async function doDeactivate() {
    if (!deactivating) return;
    try { await api.deactivateBay(deactivating.id); showToast("Bay deactivated", "info"); setDeactivating(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  async function doReactivate(b: Bay) {
    try { await api.reactivateBay(b.id); showToast("Bay reactivated", "success"); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  async function doDelete() {
    if (!deleting) return;
    try { await api.deleteBay(deleting.id); showToast("Bay deleted", "success"); setDeleting(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); setDeleting(null); }
  }

  const siteMap = Object.fromEntries(sites.map((s) => [s.id, s.name]));
  const visible = (showInactive ? bays : bays.filter((b) => b.is_active))
    .filter((b) => siteFilters.length === 0 || siteFilters.includes(b.site_id));

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
          <Layers size={18} className="text-[#db0b31]" /> Bays
        </h1>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-[var(--color-fg-muted)] cursor-pointer select-none">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded border-[var(--color-border)]" />
            Show inactive
          </label>
          <Button size="sm" onClick={openCreate}><Plus size={14} /> New Bay</Button>
        </div>
      </div>

      <div className="flex gap-2 items-center">
        <MultiSelect
          options={sites.map((s) => ({ value: s.id, label: s.name }))}
          selected={siteFilters}
          onChange={setSiteFilters}
          placeholder="All Sites"
        />
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <table className="w-full text-sm table-dense">
            <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
              <tr>
                {["Bay Number", "Site", "Status", "Actions"].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {visible.length === 0 && <tr><td colSpan={4}><EmptyState message="No bays yet." /></td></tr>}
              {visible.map((b) => (
                <tr key={b.id} className="hover:bg-[var(--color-bg)]">
                  <td className="px-3 py-2 font-medium text-[var(--color-fg)]">{b.bay_number}</td>
                  <td className="px-3 py-2 text-[var(--color-fg-muted)]">{siteMap[b.site_id] ?? b.site_id}</td>
                  <td className="px-3 py-2"><Badge variant={b.is_active ? "success" : "muted"}>{b.is_active ? "Active" : "Inactive"}</Badge></td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(b)}
                        className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-bg)]" title="Edit">
                        <Pencil size={14} />
                      </button>
                      {b.is_active ? (
                        <button onClick={() => setDeactivating(b)}
                          className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-red-600 hover:bg-red-50" title="Deactivate">
                          <PowerOff size={14} />
                        </button>
                      ) : (
                        <button onClick={() => doReactivate(b)}
                          className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-green-600 hover:bg-green-50" title="Reactivate">
                          <RefreshCw size={14} />
                        </button>
                      )}
                      <button onClick={() => setDeleting(b)}
                        className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-red-600 hover:bg-red-50" title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === "create" ? "New Bay" : "Edit Bay"} size="sm"
        footer={<>
          <Button variant="outline" size="sm" onClick={() => setModal(null)} disabled={saving}>Cancel</Button>
          <Button size="sm" onClick={save} loading={saving}>Save</Button>
        </>}>
        <div className="space-y-3">
          {modal === "create" && (
            <Select label="Site" value={siteId} onChange={(e) => setSiteId(e.target.value)}
              options={sites.filter((s) => s.is_active).map((s) => ({ value: s.id, label: s.name }))} />
          )}
          {modal === "edit" && (
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[var(--color-fg)]">Site</label>
              <p className="text-sm text-[var(--color-fg-muted)]">{siteMap[siteId] ?? siteId}</p>
            </div>
          )}
          <Input label="Bay Number" value={bayNumber} onChange={(e) => setBayNumber(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            error={formError ?? undefined} autoFocus />
        </div>
      </Modal>

      <ConfirmDialog open={!!deactivating} onClose={() => setDeactivating(null)} onConfirm={doDeactivate}
        title="Deactivate Bay" message={`Deactivate bay "${deactivating?.bay_number}"?`} confirmLabel="Deactivate" />

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={doDelete}
        title="Delete Bay" message={`Permanently delete bay "${deleting?.bay_number}"? Blocked if transactions or assignments exist.`}
        confirmLabel="Delete" variant="danger" />
    </div>
  );
}
