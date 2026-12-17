import { useState, useEffect, useCallback } from "react";
import { api, type TransactionRow, type TransactionFilter, type TransactionPage, type Site, type Bay, type Device } from "@/lib/api";
import {
  LoadingState, ErrorState, EmptyState, Pagination, Badge, Modal, Button,
} from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import { Search, ChevronUp, ChevronDown, Eye, AlertTriangle, X } from "lucide-react";

const DEFAULT_FILTER: TransactionFilter = {
  date_from: null, date_to: null, site_id: null, bay_id: null, device_id: null,
  page: 1, page_size: 50, sort_col: "transaction_date", sort_dir: "desc",
};

function fmt(milli: number | null) {
  if (milli === null) return "—";
  return (milli / 1000).toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function DevBadge({ pct }: { pct: string | null }) {
  if (pct === null) return <span className="text-muted-foreground">—</span>;
  const n = parseFloat(pct);
  const abs = Math.abs(n);
  const variant = abs > 10 ? "danger" : abs > 5 ? "warning" : "success";
  return <Badge variant={variant}>{n > 0 ? "+" : ""}{pct}%</Badge>;
}

export default function Transactions() {
  const [data, setData] = useState<TransactionPage | null>(null);
  const [filter, setFilter] = useState<TransactionFilter>(DEFAULT_FILTER);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<TransactionRow | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);

  useEffect(() => {
    Promise.all([api.listSites(), api.listBays(), api.listDevices()])
      .then(([s, b, d]) => { setSites(s); setBays(b); setDevices(d); })
      .catch(() => {});
  }, []);

  // Filter bays by selected site
  const filteredBays = filter.site_id ? bays.filter(b => b.site_id === filter.site_id) : bays;

  const load = useCallback(async (f: TransactionFilter) => {
    setLoading(true); setError(null);
    try { setData(await api.getTransactions(f)); }
    catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed to load"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(filter); }, [filter, load]);

  function setSort(col: string) {
    setFilter(f => ({
      ...f, page: 1,
      sort_col: col,
      sort_dir: f.sort_col === col && f.sort_dir === "asc" ? "desc" : "asc",
    }));
  }

  function SortIcon({ col }: { col: string }) {
    if (filter.sort_col !== col) return null;
    return filter.sort_dir === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />;
  }

  function Th({ col, label }: { col: string; label: string }) {
    return (
      <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground select-none whitespace-nowrap"
        onClick={() => setSort(col)}>
        <span className="inline-flex items-center gap-1">{label}<SortIcon col={col} /></span>
      </th>
    );
  }

  function clearFilter() {
    setFilter({ ...DEFAULT_FILTER });
  }

  const hasActiveFilter = !!(filter.date_from || filter.date_to || filter.site_id || filter.bay_id || filter.device_id);

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Transactions</h1>
          <p className="text-xs text-muted-foreground">
            {data ? `${data.total.toLocaleString()} records` : ""}
          </p>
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
            onChange={e => setFilter(f => ({ ...f, page: 1, site_id: e.target.value || null, bay_id: null }))}
            className="h-8 rounded border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">All Sites</option>
            {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-xs text-muted-foreground">Bay</label>
          <select
            value={filter.bay_id ?? ""}
            onChange={e => setFilter(f => ({ ...f, page: 1, bay_id: e.target.value || null }))}
            className="h-8 rounded border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">All Bays</option>
            {filteredBays.map(b => <option key={b.id} value={b.id}>{b.bay_number}</option>)}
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

        <div className="flex gap-2 items-end">
          {hasActiveFilter && (
            <button onClick={clearFilter}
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
                <Th col="transaction_no" label="Sno" />
                <Th col="transaction_date" label="Date" />
                <Th col="start_at" label="Start" />
                <Th col="end_at" label="End" />
                <Th col="device_mac" label="Device MAC" />
                <Th col="site_name" label="Site" />
                <Th col="bay_number" label="Bay" />
                <Th col="totaliser_start_milli" label="Tot. Start" />
                <Th col="totaliser_end_milli" label="Tot. End" />
                <Th col="preset_milli" label="Preset" />
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Issued</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Diff</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Dev%</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Flags</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading && (
                <tr><td colSpan={15}><LoadingState /></td></tr>
              )}
              {error && (
                <tr><td colSpan={15}><ErrorState message={error} /></td></tr>
              )}
              {!loading && !error && data?.rows.length === 0 && (
                <tr><td colSpan={15}><EmptyState message="No transactions found." /></td></tr>
              )}
              {!loading && data?.rows.map(row => {
                const c = row.calc;
                const flags = c ? [
                  c.is_abnormal_delta && "Δ<0",
                  c.is_abnormal_deviation && "Dev>5%",
                  c.is_abnormal_duration && "Long",
                ].filter(Boolean) : [];
                return (
                  <tr key={row.id} className="hover:bg-muted/30">
                    <td className="px-3 py-1.5 text-muted-foreground">{row.transaction_no ?? "—"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap">{row.transaction_date}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-muted-foreground">{row.start_at ?? "—"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-muted-foreground">{row.end_at ?? "—"}</td>
                    <td className="px-3 py-1.5 font-mono text-xs">{row.device_mac}</td>
                    <td className="px-3 py-1.5">{row.site_name ?? <span className="text-amber-500 text-xs">Unmapped</span>}</td>
                    <td className="px-3 py-1.5">{row.bay_number ?? "—"}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right">{fmt(row.totaliser_start_milli)}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right">{fmt(row.totaliser_end_milli)}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right">{fmt(row.preset_milli)}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right">{c ? fmt(c.issued_milli) : "—"}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right">{c ? fmt(c.difference_milli) : "—"}</td>
                    <td className="px-3 py-1.5"><DevBadge pct={c?.deviation_pct ?? null} /></td>
                    <td className="px-3 py-1.5">
                      {flags.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-600 text-xs">
                          <AlertTriangle size={11} />{flags.join(" ")}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5">
                      <button onClick={() => setDetail(row)} className="text-muted-foreground hover:text-foreground">
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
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

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Transaction Detail" size="lg"
        footer={<Button variant="outline" size="sm" onClick={() => setDetail(null)}>Close</Button>}>
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {[
                ["Sno", detail.transaction_no ?? "—"],
                ["Date", detail.transaction_date],
                ["Start", detail.start_at ?? "—"],
                ["End", detail.end_at ?? "—"],
                ["Device MAC", detail.device_mac],
                ["Site", detail.site_name ?? "Unmapped"],
                ["Bay", detail.bay_number ?? "—"],
                ["Totaliser Start", fmt(detail.totaliser_start_milli)],
                ["Totaliser End", fmt(detail.totaliser_end_milli)],
                ["Preset (unit unconfirmed)", fmt(detail.preset_milli)],
                ["TT Comp (unit unconfirmed)", fmt(detail.tt_comp_milli)],
                ["PPM (unit unconfirmed)", fmt(detail.ppm_milli)],
                ...(detail.calc ? [
                  ["Issued (unit unconfirmed)", fmt(detail.calc.issued_milli)],
                  ["Difference", fmt(detail.calc.difference_milli)],
                  ["Deviation %", detail.calc.deviation_pct ? `${detail.calc.deviation_pct}%` : "—"],
                  ["Duration (s)", detail.calc.duration_s?.toString() ?? "—"],
                ] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <span className="text-muted-foreground w-40 shrink-0">{k}</span>
                  <span className="font-medium">{v}</span>
                </div>
              ))}
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Raw row (source)</p>
              <pre className="bg-muted rounded p-2 text-xs overflow-x-auto whitespace-pre-wrap break-all">{detail.raw_row}</pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
