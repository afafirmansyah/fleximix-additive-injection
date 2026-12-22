import { useState, useEffect, useCallback } from "react";
import { api, type AlarmRow, type AlarmFilter, type AlarmPage, type Site, type Device } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Pagination, SeverityBadge } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import MultiSelect from "@/components/MultiSelect";
import { todayIST, mtdStart } from "@/lib/utils";
import { Search, X } from "lucide-react";

const DEFAULT_FILTER: AlarmFilter = {
  date_from: mtdStart(), date_to: todayIST(),
  site_ids: null, device_ids: null, severities: null,
  page: 1, page_size: 50,
};

const SEVERITY_OPTIONS = [
  { value: "critical", label: "Critical" },
  { value: "warning", label: "Warning" },
  { value: "info", label: "Info" },
];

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

  const hasActiveFilter = !!(
    filter.date_from || filter.date_to ||
    filter.site_ids?.length || filter.device_ids?.length || filter.severities?.length
  );

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-fg)]">Alarms</h1>
          <p className="text-xs text-[var(--color-fg-muted)]">{data ? `${data.total.toLocaleString()} records` : ""}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex flex-wrap gap-3 items-end">
        <DateRangePicker
          label="Date Range"
          from={filter.date_from ?? null}
          to={filter.date_to ?? null}
          onChange={(from, to) => setFilter((f) => ({ ...f, page: 1, date_from: from, date_to: to }))}
        />
        <MultiSelect
          label="Site"
          placeholder="All Sites"
          options={sites.map((s) => ({ value: s.id, label: s.name }))}
          selected={filter.site_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, page: 1, site_ids: vals.length ? vals : null }))}
        />
        <MultiSelect
          label="Device"
          placeholder="All Devices"
          options={devices.map((d) => ({ value: d.id, label: d.name ?? d.mac }))}
          selected={filter.device_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, page: 1, device_ids: vals.length ? vals : null }))}
        />
        <MultiSelect
          label="Severity"
          placeholder="All Severities"
          options={SEVERITY_OPTIONS}
          selected={filter.severities ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, page: 1, severities: vals.length ? vals : null }))}
          maxChips={3}
        />
        <div className="flex gap-2 items-end">
          {hasActiveFilter && (
            <button
              onClick={() => setFilter({ ...DEFAULT_FILTER })}
              className="h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-xs hover:bg-[var(--color-bg)] flex items-center gap-1"
            >
              <X size={11} /> Clear
            </button>
          )}
          <button
            onClick={() => load(filter)}
            className="h-8 px-3 rounded-lg bg-[#db0b31] text-white text-xs hover:bg-[#b80929] flex items-center gap-1 transition-colors"
          >
            <Search size={12} /> Search
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm table-dense">
            <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
              <tr>
                {["Timestamp", "Type", "Code", "Description", "Device MAC", "Site", "Bay", "Severity", "Src Tx ID"].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)] whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {loading && <tr><td colSpan={9}><LoadingState /></td></tr>}
              {error && <tr><td colSpan={9}><ErrorState message={error} /></td></tr>}
              {!loading && !error && data?.rows.length === 0 && (
                <tr><td colSpan={9}><EmptyState message="No alarms found." /></td></tr>
              )}
              {!loading && data?.rows.map((row: AlarmRow) => (
                <tr key={row.id} className="hover:bg-[var(--color-bg)]">
                  <td className="px-3 py-1.5 whitespace-nowrap text-xs text-[var(--color-fg)]">
                    {row.alarm_at.slice(0, 16).replace("T", " ")}
                  </td>
                  <td className="px-3 py-1.5 text-[var(--color-fg)]">{row.alarm_type}</td>
                  <td className="px-3 py-1.5 text-[var(--color-fg-muted)]">{row.alarm_code ?? "—"}</td>
                  <td className="px-3 py-1.5 text-[var(--color-fg)]">{row.description ?? "—"}</td>
                  <td className="px-3 py-1.5 font-mono text-xs text-[var(--color-fg)]">{row.device_mac}</td>
                  <td className="px-3 py-1.5 text-[var(--color-fg)]">
                    {row.site_name ?? <span className="text-amber-500 text-xs">Unmapped</span>}
                  </td>
                  <td className="px-3 py-1.5 text-[var(--color-fg)]">{row.bay_number ?? "—"}</td>
                  <td className="px-3 py-1.5"><SeverityBadge severity={row.severity} /></td>
                  <td className="px-3 py-1.5 text-[var(--color-fg-muted)] text-xs">{row.source_transaction_id ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && (
          <div className="px-4 py-2 border-t border-[var(--color-border)]">
            <Pagination page={filter.page} pageSize={filter.page_size} total={data.total}
              onPage={(p) => setFilter((f) => ({ ...f, page: p }))} />
          </div>
        )}
      </div>
    </div>
  );
}
