import { useState, useEffect, useCallback } from "react";
import { api, type Site } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Badge, Modal, Button, Input, ConfirmDialog, showToast } from "@/components/ui";
import { Plus, Pencil, PowerOff, RefreshCw, Trash2, MapPin } from "lucide-react";

export default function Sites() {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<"create" | "edit" | null>(null);
  const [editing, setEditing] = useState<Site | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState<Site | null>(null);
  const [deleting, setDeleting] = useState<Site | null>(null);
  const [showInactive, setShowInactive] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setSites(await api.listSites()); }
    catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed to load"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openCreate() { setEditing(null); setName(""); setFormError(null); setModal("create"); }
  function openEdit(s: Site) { setEditing(s); setName(s.name); setFormError(null); setModal("edit"); }

  async function save() {
    if (!name.trim()) { setFormError("Name is required."); return; }
    setSaving(true); setFormError(null);
    try {
      if (modal === "create") { await api.createSite(name.trim()); showToast("Site created", "success"); }
      else if (editing) { await api.updateSite(editing.id, name.trim()); showToast("Site updated", "success"); }
      setModal(null); load();
    } catch (e: unknown) { setFormError((e as { message?: string }).message ?? "Failed to save"); }
    finally { setSaving(false); }
  }

  async function doDeactivate() {
    if (!deactivating) return;
    try { await api.deactivateSite(deactivating.id); showToast("Site deactivated", "info"); setDeactivating(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  async function doReactivate(s: Site) {
    try { await api.reactivateSite(s.id); showToast("Site reactivated", "success"); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  async function doDelete() {
    if (!deleting) return;
    try { await api.deleteSite(deleting.id); showToast("Site deleted", "success"); setDeleting(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); setDeleting(null); }
  }

  const visible = showInactive ? sites : sites.filter((s) => s.is_active);

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
          <MapPin size={18} className="text-[#db0b31]" /> Sites
        </h1>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-[var(--color-fg-muted)] cursor-pointer select-none">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded border-[var(--color-border)]" />
            Show inactive
          </label>
          <Button size="sm" onClick={openCreate}><Plus size={14} /> New Site</Button>
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <table className="w-full text-sm table-dense">
            <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
              <tr>
                {["Name", "Status", "Actions"].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {visible.length === 0 && <tr><td colSpan={3}><EmptyState message="No sites yet." /></td></tr>}
              {visible.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--color-bg)]">
                  <td className="px-3 py-2 font-medium text-[var(--color-fg)]">{s.name}</td>
                  <td className="px-3 py-2">
                    <Badge variant={s.is_active ? "success" : "muted"}>{s.is_active ? "Active" : "Inactive"}</Badge>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(s)}
                        className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-bg)]" title="Edit">
                        <Pencil size={14} />
                      </button>
                      {s.is_active ? (
                        <button onClick={() => setDeactivating(s)}
                          className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-red-600 hover:bg-red-50" title="Deactivate">
                          <PowerOff size={14} />
                        </button>
                      ) : (
                        <button onClick={() => doReactivate(s)}
                          className="p-1 rounded-lg text-[var(--color-fg-muted)] hover:text-green-600 hover:bg-green-50" title="Reactivate">
                          <RefreshCw size={14} />
                        </button>
                      )}
                      <button onClick={() => setDeleting(s)}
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

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === "create" ? "New Site" : "Edit Site"} size="sm"
        footer={<>
          <Button variant="outline" size="sm" onClick={() => setModal(null)} disabled={saving}>Cancel</Button>
          <Button size="sm" onClick={save} loading={saving}>Save</Button>
        </>}>
        <Input label="Site Name" value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          error={formError ?? undefined} autoFocus />
      </Modal>

      <ConfirmDialog open={!!deactivating} onClose={() => setDeactivating(null)} onConfirm={doDeactivate}
        title="Deactivate Site" message={`Deactivate "${deactivating?.name}"? This will not delete any data.`}
        confirmLabel="Deactivate" />

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={doDelete}
        title="Delete Site" message={`Permanently delete "${deleting?.name}"? This cannot be undone. Blocked if bays exist.`}
        confirmLabel="Delete" variant="danger" />
    </div>
  );
}
