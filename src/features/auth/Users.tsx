import { useState, useEffect, useCallback } from "react";
import { api, type UserRow } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Badge, Modal, Button, Input, Select, ConfirmDialog, showToast, Pagination } from "@/components/ui";
import { useAuth, ROLE_LABELS } from "@/features/auth/useAuth";
import { Plus, KeyRound, UserCheck, UserX, Unlock, Pencil, Users as UsersIcon } from "lucide-react";
import MultiSelect from "@/components/MultiSelect";

export default function Users() {
  const { session } = useAuth();
  const isSuperAdmin = session?.role === "super_admin";

  const ROLE_OPTIONS = [
    ...(isSuperAdmin ? [{ value: "super_admin", label: "Super Admin" }] : []),
    { value: "admin", label: "Admin" },
    { value: "operator", label: "Operator" },
    { value: "viewer", label: "Viewer" },
  ];
  const [users, setUsers] = useState<UserRow[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createModal, setCreateModal] = useState(false);
  const [editModal, setEditModal] = useState<UserRow | null>(null);
  const [editForm, setEditForm] = useState({ full_name: "", role_id: "operator" });
  const [resetModal, setResetModal] = useState<UserRow | null>(null);
  const [toggleModal, setToggleModal] = useState<UserRow | null>(null);
  const [form, setForm] = useState({ username: "", full_name: "", password: "", role_id: "operator" });
  const [resetPw, setResetPw] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setUsers(await api.listUsers()); }
    catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createUser() {
    if (!form.username.trim() || !form.full_name.trim() || !form.password) {
      setFormError("All fields are required."); return;
    }
    setSaving(true); setFormError(null);
    try { await api.createUser(form); showToast("User created", "success"); setCreateModal(false); load(); }
    catch (e: unknown) { setFormError((e as { message?: string }).message ?? "Failed"); }
    finally { setSaving(false); }
  }

  async function doReset() {
    if (!resetModal || !resetPw) return;
    setSaving(true);
    try { await api.adminResetPassword(resetModal.id, resetPw); showToast("Password reset — user must change on next login", "success"); setResetModal(null); setResetPw(""); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
    finally { setSaving(false); }
  }

  async function saveEdit() {
    if (!editModal) return;
    if (!editForm.full_name.trim()) { showToast("Full name is required", "error"); return; }
    setSaving(true);
    try { await api.updateUser(editModal.id, editForm.full_name.trim(), editForm.role_id); showToast("User updated", "success"); setEditModal(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
    finally { setSaving(false); }
  }

  async function doToggle() {
    if (!toggleModal) return;
    try { await api.setUserActive(toggleModal.id, !toggleModal.is_active); showToast(toggleModal.is_active ? "User deactivated" : "User activated", "info"); setToggleModal(null); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  async function doUnlock(u: UserRow) {
    try { await api.unlockUser(u.id); showToast("Account unlocked", "success"); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  const btnCls = "text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]";

  const filteredUsers = users
    .filter((u) => roleFilter.length === 0 || roleFilter.includes(u.role_id))
    .filter((u) => statusFilter.length === 0 || statusFilter.includes(u.is_active ? "active" : "inactive"));

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
            <UsersIcon size={18} className="text-[#db0b31]" /> User Management
          </h1>
          <p className="text-xs text-[var(--color-fg-muted)]">{filteredUsers.length} records</p>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex flex-wrap gap-3 items-center">
        <MultiSelect
          placeholder="All Roles"
          options={ROLE_OPTIONS}
          selected={roleFilter}
          onChange={(v) => { setRoleFilter(v); setPage(1); }}
        />
        <MultiSelect
          placeholder="All Status"
          options={[
            { value: "active", label: "Active" },
            { value: "inactive", label: "Inactive" },
          ]}
          selected={statusFilter}
          onChange={(v) => { setStatusFilter(v); setPage(1); }}
        />
        <div className="ml-auto">
          <Button size="sm" onClick={() => { setForm({ username: "", full_name: "", password: "", role_id: "operator" }); setFormError(null); setCreateModal(true); }}>
            <Plus size={14} /> New User
          </Button>
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
          <table className="w-full text-xs table-dense">
            <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
              <tr>
                {["Username", "Full Name", "Role", "Status", "Failed Attempts", ""].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {filteredUsers.length === 0 && <tr><td colSpan={6}><EmptyState /></td></tr>}
              {filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((u) => (
                <tr key={u.id} className="hover:bg-[var(--color-bg)]">
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">
                    {u.username}
                    {u.id === session?.user_id && <Badge variant="info" className="ml-1">You</Badge>}
                  </td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{u.full_name}</td>
                  <td className="px-3 py-1.5"><Badge variant="default">{ROLE_LABELS[u.role_id] ?? u.role_id}</Badge></td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-1">
                      <Badge variant={u.is_active ? "success" : "muted"}>{u.is_active ? "Active" : "Inactive"}</Badge>
                      {u.must_change_password && <Badge variant="warning">Must change pw</Badge>}
                      {u.locked_until && <Badge variant="danger">Locked</Badge>}
                    </div>
                  </td>
                  <td className="px-3 py-1.5 tabular-nums text-[var(--color-fg)]">{u.failed_attempts}</td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-2 justify-end">
                      <button onClick={() => { setEditModal(u); setEditForm({ full_name: u.full_name, role_id: u.role_id }); }} className={btnCls} title="Edit"><Pencil size={14} /></button>
                      <button onClick={() => { setResetModal(u); setResetPw(""); }} className={btnCls} title="Reset password"><KeyRound size={14} /></button>
                      {u.locked_until && <button onClick={() => doUnlock(u)} className={btnCls} title="Unlock"><Unlock size={14} /></button>}
                      {u.id !== session?.user_id && (
                        <button onClick={() => setToggleModal(u)} className={btnCls} title={u.is_active ? "Deactivate" : "Activate"}>
                          {u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredUsers.length > PAGE_SIZE && (
            <div className="px-3 py-2 border-t border-[var(--color-border)]">
              <Pagination page={page} pageSize={PAGE_SIZE} total={filteredUsers.length} onPage={setPage} />
            </div>
          )}
        </div>
      )}

      <Modal open={!!editModal} onClose={() => setEditModal(null)} title="Edit User" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setEditModal(null)} disabled={saving}>Cancel</Button><Button size="sm" onClick={saveEdit} loading={saving}>Save</Button></>}>
        <div className="space-y-3">
          <p className="text-xs text-[var(--color-fg-muted)]">Username: <strong>{editModal?.username}</strong></p>
          <Input label="Full Name" value={editForm.full_name} onChange={(e) => setEditForm((f) => ({ ...f, full_name: e.target.value }))} autoFocus />
          <Select label="Role" value={editForm.role_id} onChange={(e) => setEditForm((f) => ({ ...f, role_id: e.target.value }))} options={ROLE_OPTIONS} />
        </div>
      </Modal>

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="New User" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setCreateModal(false)} disabled={saving}>Cancel</Button><Button size="sm" onClick={createUser} loading={saving}>Create</Button></>}>
        <div className="space-y-3">
          <Input label="Username" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} autoFocus />
          <Input label="Full Name" value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} />
          <Input label="Initial Password" type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
          <Select label="Role" value={form.role_id} onChange={(e) => setForm((f) => ({ ...f, role_id: e.target.value }))} options={ROLE_OPTIONS} />
          {formError && <p className="text-xs text-red-700">{formError}</p>}
        </div>
      </Modal>

      <Modal open={!!resetModal} onClose={() => setResetModal(null)} title="Reset Password" size="sm"
        footer={<><Button variant="outline" size="sm" onClick={() => setResetModal(null)} disabled={saving}>Cancel</Button><Button size="sm" onClick={doReset} loading={saving}>Reset</Button></>}>
        <div className="space-y-2">
          <p className="text-xs text-[var(--color-fg-muted)]">User: <strong>{resetModal?.username}</strong></p>
          <Input label="New Password" type="password" value={resetPw} onChange={(e) => setResetPw(e.target.value)} autoFocus />
          <p className="text-xs text-[var(--color-fg-muted)]">User will be required to change password on next login.</p>
        </div>
      </Modal>

      <ConfirmDialog open={!!toggleModal} onClose={() => setToggleModal(null)} onConfirm={doToggle}
        title={toggleModal?.is_active ? "Deactivate User" : "Activate User"}
        message={`${toggleModal?.is_active ? "Deactivate" : "Activate"} user "${toggleModal?.username}"?`}
        confirmLabel={toggleModal?.is_active ? "Deactivate" : "Activate"}
        variant={toggleModal?.is_active ? "danger" : "primary"} />
    </div>
  );
}
