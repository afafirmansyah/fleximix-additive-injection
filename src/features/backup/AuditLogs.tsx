import { useState, useEffect, useCallback } from "react";
import { api, type AuditLogRow } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Pagination } from "@/components/ui";

export default function AuditLogs() {
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  const load = useCallback(async (p: number) => {
    setLoading(true); setError(null);
    try { setRows(await api.getAuditLogs(p, PAGE_SIZE)); }
    catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(page); }, [page, load]);

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-lg font-semibold">Audit Logs</h1>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm table-dense">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                {["Timestamp", "User", "Action", "Entity", "Entity ID"].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading && <tr><td colSpan={5}><LoadingState /></td></tr>}
              {error && <tr><td colSpan={5}><ErrorState message={error} /></td></tr>}
              {!loading && !error && rows.length === 0 && <tr><td colSpan={5}><EmptyState message="No audit logs yet." /></td></tr>}
              {!loading && rows.map(r => (
                <tr key={r.id} className="hover:bg-muted/30">
                  <td className="px-3 py-1.5 text-xs whitespace-nowrap">{r.at.slice(0, 19).replace("T", " ")}</td>
                  <td className="px-3 py-1.5 text-muted-foreground text-xs">{r.user_id ?? "system"}</td>
                  <td className="px-3 py-1.5 font-medium">{r.action}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{r.entity ?? "—"}</td>
                  <td className="px-3 py-1.5 text-muted-foreground text-xs truncate max-w-[200px]">{r.entity_id ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2 border-t border-border">
          <Pagination page={page} pageSize={PAGE_SIZE} total={rows.length < PAGE_SIZE ? (page - 1) * PAGE_SIZE + rows.length : page * PAGE_SIZE + 1}
            onPage={setPage} />
        </div>
      </div>
    </div>
  );
}
