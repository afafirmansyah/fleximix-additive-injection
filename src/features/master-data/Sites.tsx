import { useState, useEffect, useCallback } from "react";
import { api, type Site } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Badge, Modal, Button, Input, ConfirmDialog, showToast } from "@/components/ui";
import { Plus, Pencil, PowerOff } from "lucide-react";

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
      if (modal === "create") {
        // Use a placeholder company_id — in a real setup this would be selected
        await api.createSite("default", name.trim());
        showToast("Site created", "success");
      } else if (editing) {
        await api.updateSite(editing.id, name.trim());
        showToast("Site updated", "success");
      }
      setModal(null); load();
    } catch (e: unknown) {
      setFormError((e as { message?: string }).message ?? "Failed to save");
    } finally { setSaving(false); }
  }

  async function doDeactivate() {
    if (!deactivating) return;
    try {
      await api.deactivateSite(deactivating.id);
      showToast("Site deactivated", "info");
      setDeactivating(null); load();
    } catch (e: unknown) {
      showToast((e as { message?: string }).message ?? "Failed", "error");
    }
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Sites</h1>
        <Button size="sm" onClick={openCreate}><Plus size={14} /> New Site</Button>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && (
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <table className="w-full text-sm table-dense">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                {["Name", "Status", ""].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sites.length === 0 && <tr><td colSpan={3}><EmptyState message="No sites yet." /></td></tr>}
              {sites.map(s => (
                <tr key={s.id} className="hover:bg-muted/30">
                  <td className="px-3 py-2 font-medium">{s.name}</td>
                  <td className="px-3 py-2">
                    <Badge variant={s.is_active ? "success" : "muted"}>{s.is_active ? "Active" : "Inactive"}</Badge>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2 justify-end">
                      <button onClick={() => openEdit(s)} className="text-muted-foreground hover:text-foreground" title="Edit">
                        <Pencil size={14} />
                      </button>
                      {s.is_active && (
                        <button onClick={() => setDeactivating(s)} className="text-muted-foreground hover:text-destructive" title="Deactivate">
                          <PowerOff size={14} />
                        </button>
                      )}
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
        <Input label="Site Name" value={name} onChange={e => setName(e.target.value)} error={formError ?? undefined} autoFocus />
      </Modal>

      <ConfirmDialog open={!!deactivating} onClose={() => setDeactivating(null)} onConfirm={doDeactivate}
        title="Deactivate Site" message={`Deactivate "${deactivating?.name}"? This will not delete any data.`}
        confirmLabel="Deactivate" />
    </div>
  );
}
