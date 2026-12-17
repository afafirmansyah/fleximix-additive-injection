import { useState, useEffect, useCallback } from "react";
import { api, type AlarmRow, type AlarmFilter, type AlarmPage, type Site, type Device } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Pagination, SeverityBadge } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import { Search, X } from "lucide-react";

const DEFAULT_FILTER: AlarmFilter = {
  date_from: null, date_to: null, site_id: null, device_id: null, severity: null,
  page: 1, page_size: 50,
};

export default function Alarms() {
  const [data, setData] = useState<AlarmPage | null>(null);
  const [filter, setFilter] = useState<AlarmFilter>(DEFAULT_FILTER);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);

  useEffect(() => {
    Promise.all([api.listSites(), api.listDevices()])
      .then(([s, d]) => { setSites(s); setDevices(d); })
      .catch(() => {});
  }, []);

  const load = useCallback(async (f: AlarmFilter) => {
    setLoading(true); setError(null);
    try { setData(await api.getAlarms(f)); }
    catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed to load"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(filter); }, [filter, load]);

  const hasActiveFilter = !!(filter.date_from || filter.date_to || filter.site_id || filter.device_id || filter.severity);

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Alarms</h1>
          <p className="text-xs text-muted-foreground">{data ? `${data.total.toLocaleString()} records` : ""}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-lg border border-border bg-card p-3 flex flex-wrap gap-3 items-end">
        <DateRangePicker
          label="Date Range"
          from={filter.date_from ?? null}
          to={filter.date_to ?? null}
          onChange={(from, to) => setFilter(f => ({ ...f, page: 1, date_from: from, date_to: to }))}
        />

        <div className="space-y-1">
          <label className="block text-xs text-muted-foreground">Site</label>
          <select
            value={filter.site_id ?? ""}
            onChange={e => setFilter(f => ({ ...f, page: 1, site_id: e.target.value || null }))}
            className="h-8 rounded border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">All Sites</option>
            {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-xs text-muted-foreground">Device</label>
          <select
            value={filter.device_id ?? ""}
            onChange={e => setFilter(f => ({ ...f, page: 1, device_id: e.target.value || null }))}
            className="h-8 rounded border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">All Devices</option>
            {devices.map(d => <option key={d.id} value={d.id}>{d.name ?? d.mac}</option>)}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-xs text-muted-foreground">Severity</label>
          <select
            value={filter.severity ?? ""}
            onChange={e => setFilter(f => ({ ...f, page: 1, severity: e.target.value || null }))}
            className="h-8 rounded border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">All</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
          </select>
        </div>

        <div className="flex gap-2 items-end">
          {hasActiveFilter && (
            <button onClick={() => setFilter({ ...DEFAULT_FILTER })}
              className="h-8 px-2.5 rounded border border-input text-xs hover:bg-accent flex items-center gap-1">
              <X size={11} /> Clear
            </button>
          )}
          <button onClick={() => load(filter)}
            className="h-8 px-3 rounded bg-[#db0b31] text-white text-xs hover:bg-[#b80929] flex items-center gap-1">
            <Search size={12} /> Search
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm table-dense">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                {["Timestamp", "Type", "Code", "Description", "Device MAC", "Site", "Bay", "Severity", "Src Tx ID"].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading && <tr><td colSpan={9}><LoadingState /></td></tr>}
              {error && <tr><td colSpan={9}><ErrorState message={error} /></td></tr>}
              {!loading && !error && data?.rows.length === 0 && (
                <tr><td colSpan={9}><EmptyState message="No alarms found." /></td></tr>
              )}
              {!loading && data?.rows.map((row: AlarmRow) => (
                <tr key={row.id} className="hover:bg-muted/30">
                  <td className="px-3 py-1.5 whitespace-nowrap text-xs">{row.alarm_at}</td>
                  <td className="px-3 py-1.5">{row.alarm_type}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{row.alarm_code ?? "—"}</td>
                  <td className="px-3 py-1.5">{row.description ?? "—"}</td>
                  <td className="px-3 py-1.5 font-mono text-xs">{row.device_mac}</td>
                  <td className="px-3 py-1.5">{row.site_name ?? <span className="text-amber-500 text-xs">Unmapped</span>}</td>
                  <td className="px-3 py-1.5">{row.bay_number ?? "—"}</td>
                  <td className="px-3 py-1.5"><SeverityBadge severity={row.severity} /></td>
                  <td className="px-3 py-1.5 text-muted-foreground text-xs">{row.source_transaction_id ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && (
          <div className="px-4 py-2 border-t border-border">
            <Pagination page={filter.page} pageSize={filter.page_size} total={data.total}
              onPage={p => setFilter(f => ({ ...f, page: p }))} />
          </div>
        )}
      </div>
    </div>
  );
}
