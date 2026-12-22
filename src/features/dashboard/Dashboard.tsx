import { useState, useEffect, useCallback } from "react";
import { api, type DashboardKpis, type DailyChartRow, type DashboardFilter } from "@/lib/api";
import { KpiCard, LoadingState, ErrorState } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import { todayIST, mtdStart } from "@/lib/utils";
import {
  ArrowLeftRight, Bell, AlertTriangle, Cpu, MapPin, Layers,
  Upload, Activity, LayoutDashboard,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, LineChart, Line, Legend,
} from "recharts";

const EMPTY_FILTER: DashboardFilter = { date_from: null, date_to: null, site_id: null, bay_id: null, device_id: null };

export default function Dashboard() {
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [chart, setChart] = useState<DailyChartRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<DashboardFilter>({
    ...EMPTY_FILTER,
    date_from: mtdStart(),
    date_to: todayIST(),
  });

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [k, c] = await Promise.all([api.getDashboardKpis(filter), api.getDailyChart(filter)]);
      setKpis(k); setChart(c);
    } catch (e: unknown) {
      setError((e as { message?: string }).message ?? "Failed to load dashboard");
    } finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const fmt = (milli: number) => (milli / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 });

  return (
    <div className="p-6 space-y-5">
      {/* Header + filter */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
            <LayoutDashboard size={18} className="text-[#db0b31]" /> Dashboard
          </h1>
          <p className="text-xs text-[var(--color-fg-muted)]">Overview of additive dosing operations</p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <DateRangePicker
            from={filter.date_from ?? null}
            to={filter.date_to ?? null}
            onChange={(from, to) => setFilter((f) => ({ ...f, date_from: from, date_to: to }))}
            placeholder="Select date range…"
          />
          <button
            onClick={load}
            className="h-8 px-3 rounded-lg bg-[#db0b31] text-white text-xs hover:bg-[#b80929] transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {kpis && !loading && (
        <>
          {/* KPI grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-3">
            <KpiCard label="Transactions" value={kpis.total_transactions.toLocaleString()} icon={<ArrowLeftRight size={18} />} />
            <KpiCard label="Total Issued (unit unconfirmed)" value={fmt(kpis.total_issued_milli)} icon={<Activity size={18} />} accent />
            <KpiCard label="Total Preset (unit unconfirmed)" value={fmt(kpis.total_preset_milli)} icon={<Activity size={18} />} />
            <KpiCard label="Total Alarms" value={kpis.total_alarms.toLocaleString()} icon={<Bell size={18} />} />
            <KpiCard label="Critical Alarms" value={kpis.critical_alarms.toLocaleString()} icon={<AlertTriangle size={18} />} accent={kpis.critical_alarms > 0} />
            <KpiCard label="Active Sites" value={kpis.active_sites} icon={<MapPin size={18} />} />
            <KpiCard label="Active Bays" value={kpis.active_bays} icon={<Layers size={18} />} />
            <KpiCard label="Active Devices" value={kpis.active_devices} icon={<Cpu size={18} />} />
            <KpiCard label="Unmapped Devices" value={kpis.unmapped_devices} icon={<Cpu size={18} />} accent={kpis.unmapped_devices > 0} />
            <KpiCard label="Imports (7 days)" value={kpis.recent_imports} icon={<Upload size={18} />} />
          </div>

          {/* Charts */}
          {chart.length > 0 && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <p className="text-sm font-medium text-[var(--color-fg)] mb-3">Daily Transactions</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chart} margin={{ top: 0, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ fontSize: 12, background: "var(--color-surface)", border: "1px solid var(--color-border)" }} />
                    <Bar dataKey="transaction_count" fill="#db0b31" name="Transactions" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <p className="text-sm font-medium text-[var(--color-fg)] mb-3">Daily Issued (unit unconfirmed)</p>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart
                    data={chart.map((r) => ({ ...r, issued: r.total_issued_milli / 1000 }))}
                    margin={{ top: 0, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ fontSize: 12, background: "var(--color-surface)", border: "1px solid var(--color-border)" }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="issued" stroke="#db0b31" dot={false} name="Issued" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {chart.length === 0 && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-fg-muted)]">
              No transaction data for the selected period. Import files to see charts.
            </div>
          )}
        </>
      )}
    </div>
  );
}
