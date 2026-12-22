import { useState, useEffect, useCallback } from "react";
import { api, type AuditLogRow, type UserRow } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Pagination } from "@/components/ui";
import { ClipboardList, Search, X } from "lucide-react";
import MultiSelect from "@/components/MultiSelect";

export default function AuditLogs() {
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  const [actionFilter, setActionFilter] = useState<string[]>([]);
  const [nameFilter, setNameFilter] = useState<string[]>([]);
  const [entitySearch, setEntitySearch] = useState("");
  const [users, setUsers] = useState<UserRow[]>([]);

  useEffect(() => {
    api.listUsers().then(setUsers).catch(() => {});
  }, []);

  const load = useCallback(async (p: number) => {
    setLoading(true); setError(null);
    try { setRows(await api.getAuditLogs(p, PAGE_SIZE)); }
    catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(page); }, [page, load]);

  // Unique actions from loaded rows for filter options
  const actionOptions = Array.from(new Set(rows.map((r) => r.action)))
    .sort()
    .map((a) => ({ value: a, label: a }));

  const filtered = rows
    .filter((r) => actionFilter.length === 0 || actionFilter.includes(r.action))
    .filter((r) => nameFilter.length === 0 || nameFilter.includes(r.user_id ?? ""))
    .filter((r) => !entitySearch.trim() || (r.entity ?? "").toLowerCase().includes(entitySearch.toLowerCase()));

  const hasFilter = actionFilter.length > 0 || nameFilter.length > 0 || !!entitySearch.trim();

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
            <ClipboardList size={18} className="text-[#db0b31]" /> Audit Logs
          </h1>
          <p className="text-xs text-[var(--color-fg-muted)]">{filtered.length} records</p>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex flex-wrap gap-3 items-center">
        <MultiSelect
          placeholder="All Actions"
          options={actionOptions}
          selected={actionFilter}
          onChange={(v) => { setActionFilter(v); setPage(1); }}
        />
        <MultiSelect
          placeholder="All Names"
          options={users.map((u) => ({ value: u.id, label: u.full_name }))}
          selected={nameFilter}
          onChange={(v) => { setNameFilter(v); setPage(1); }}
        />
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-fg-muted)]" />
          <input
            value={entitySearch}
            onChange={(e) => { setEntitySearch(e.target.value); setPage(1); }}
            placeholder="Search entity…"
            className="h-8 pl-7 pr-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-fg)] placeholder:text-[var(--color-fg-muted)] focus:outline-none focus:ring-1 focus:ring-[#db0b31]"
          />
        </div>
        {hasFilter && (
          <button
            onClick={() => { setActionFilter([]); setNameFilter([]); setEntitySearch(""); setPage(1); }}
            className="h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-xs hover:bg-[var(--color-bg)] flex items-center gap-1"
          >
            <X size={11} /> Clear
          </button>
        )}
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs table-dense">
            <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
              <tr>
                {["Timestamp", "User", "Name", "Action", "Entity", "Entity ID"].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)] whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {loading && <tr><td colSpan={6}><LoadingState /></td></tr>}
              {error && <tr><td colSpan={6}><ErrorState message={error} /></td></tr>}
              {!loading && !error && filtered.length === 0 && <tr><td colSpan={6}><EmptyState message="No audit logs yet." /></td></tr>}
              {!loading && filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => (
                <tr key={r.id} className="hover:bg-[var(--color-bg)]">
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{r.at.slice(0, 19).replace("T", " ")}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{r.user_id ?? "system"}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{r.user_name ?? "—"}</td>
                  <td className="px-3 py-1.5 font-medium text-[var(--color-fg)]">{r.action}</td>
                  <td className="px-3 py-1.5 text-[var(--color-fg)]">{r.entity ?? "—"}</td>
                  <td className="px-3 py-1.5 text-[var(--color-fg)] truncate max-w-[200px]">{r.entity_id ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2 border-t border-[var(--color-border)]">
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={filtered.length < PAGE_SIZE ? (page - 1) * PAGE_SIZE + filtered.length : page * PAGE_SIZE + 1}
            onPage={setPage}
          />
        </div>
      </div>
    </div>
  );
}
