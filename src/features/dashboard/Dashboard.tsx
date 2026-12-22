import { useState, useEffect, useCallback } from "react";
import {
  api, type DashboardKpis, type DailyChartRow, type DashboardFilter,
  type DashboardBreakdowns, type BreakdownRow, type Site, type Bay, type Device,
} from "@/lib/api";
import { LoadingState, ErrorState } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import MultiSelect from "@/components/MultiSelect";
import { todayIST, mtdStart } from "@/lib/utils";
import {
  ArrowLeftRight, Bell, Cpu, MapPin, Layers,
  Activity, LayoutDashboard, TrendingUp, TrendingDown, Minus,
  AlertTriangle, RefreshCw, X,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, LineChart, Line, Legend, AreaChart, Area,
  PieChart, Pie, Cell,
} from "recharts";

const EMPTY_FILTER: DashboardFilter = { date_from: null, date_to: null, site_ids: null, bay_ids: null, device_ids: null };

const fmt = (milli: number) => (milli / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 });
const fmtShort = (n: number) => n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : n.toString();

const PALETTE = ["#db0b31", "#1e293b", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#06b6d4", "#f97316"];

function KpiTile({ label, value, sub, icon, accent, danger }: {
  label: string; value: string | number; sub?: string;
  icon: React.ReactNode; accent?: boolean; danger?: boolean;
}) {
  const border = danger ? "border-red-300 bg-red-50" : accent ? "border-[#db0b31]/20 bg-[#db0b31]/5" : "border-[var(--color-border)] bg-[var(--color-surface)]";
  const valColor = danger ? "text-red-700" : accent ? "text-[#db0b31]" : "text-[var(--color-fg)]";
  const iconColor = danger ? "text-red-500" : accent ? "text-[#db0b31]" : "text-[var(--color-fg-muted)]";
  return (
    <div className={`rounded-xl border p-4 flex items-start gap-3 ${border}`}>
      <div className={`mt-0.5 shrink-0 ${iconColor}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-[var(--color-fg-muted)] truncate">{label}</p>
        <p className={`text-2xl font-bold tabular-nums leading-tight ${valColor}`}>{value}</p>
        {sub && <p className="text-[10px] text-[var(--color-fg-muted)] mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold text-[var(--color-fg)] mb-3">{children}</p>;
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <SectionTitle>{title}</SectionTitle>
      {children}
    </div>
  );
}

function BreakdownTable({ rows, maxIssued }: { rows: BreakdownRow[]; maxIssued: number }) {
  if (rows.length === 0) return <p className="text-xs text-[var(--color-fg-muted)] py-4 text-center">No data</p>;
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="border-b border-[var(--color-border)]">
          {["Name", "Txns", "Issued (ppm)", "Preset (ppm)", "Share"].map((h) => (
            <th key={h} className="px-2 py-1.5 text-left font-medium text-[var(--color-fg-muted)] whitespace-nowrap">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[var(--color-border)]">
        {rows.map((r) => {
          const pct = maxIssued > 0 ? (r.total_issued_milli / maxIssued) * 100 : 0;
          return (
            <tr key={r.label} className="hover:bg-[var(--color-bg)]">
              <td className="px-2 py-1.5 text-[var(--color-fg)] font-medium max-w-[160px] truncate">{r.label}</td>
              <td className="px-2 py-1.5 tabular-nums text-[var(--color-fg)]">{r.transaction_count.toLocaleString()}</td>
              <td className="px-2 py-1.5 tabular-nums text-[var(--color-fg)]">{fmt(r.total_issued_milli)}</td>
              <td className="px-2 py-1.5 tabular-nums text-[var(--color-fg)]">{fmt(r.total_preset_milli)}</td>
              <td className="px-2 py-1.5 w-32">
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--color-border)]">
                    <div className="h-1.5 rounded-full bg-[#db0b31]" style={{ width: `${pct.toFixed(1)}%` }} />
                  </div>
                  <span className="text-[var(--color-fg-muted)] w-8 text-right">{pct.toFixed(0)}%</span>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function DeviationBadge({ issued, preset }: { issued: number; preset: number }) {
  if (preset === 0) return <span className="text-[var(--color-fg-muted)]">—</span>;
  const pct = ((issued - preset) / preset) * 100;
  const abs = Math.abs(pct);
  const color = abs > 10 ? "text-red-600" : abs > 5 ? "text-amber-600" : "text-green-600";
  const Icon = pct > 0.5 ? TrendingUp : pct < -0.5 ? TrendingDown : Minus;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${color}`}>
      <Icon size={11} />{pct > 0 ? "+" : ""}{pct.toFixed(1)}%
    </span>
  );
}

export default function Dashboard() {
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [chart, setChart] = useState<DailyChartRow[]>([]);
  const [breakdowns, setBreakdowns] = useState<DashboardBreakdowns | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [activeTab, setActiveTab] = useState<"site" | "bay" | "product">("site");

  const [filter, setFilter] = useState<DashboardFilter>({
    ...EMPTY_FILTER, date_from: mtdStart(), date_to: todayIST(),
  });

  useEffect(() => {
    Promise.all([api.listSites(), api.listBays(), api.listDevices()])
      .then(([s, b, d]) => { setSites(s); setBays(b); setDevices(d); })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [k, c, br] = await Promise.all([
        api.getDashboardKpis(filter),
        api.getDailyChart(filter),
        api.getDashboardBreakdowns(filter),
      ]);
      setKpis(k); setChart(c); setBreakdowns(br);
    } catch (e: unknown) {
      setError((e as { message?: string }).message ?? "Failed to load dashboard");
    } finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const filteredBays = (filter.site_ids?.length)
    ? bays.filter((b) => filter.site_ids!.includes(b.site_id))
    : bays;

  const hasActiveFilter = !!(filter.site_ids?.length || filter.bay_ids?.length || filter.device_ids?.length);

  const efficiency = kpis && kpis.total_preset_milli > 0
    ? ((kpis.total_issued_milli / kpis.total_preset_milli) * 100).toFixed(1)
    : null;

  const activeBreakdown = breakdowns
    ? activeTab === "site" ? breakdowns.by_site
    : activeTab === "bay" ? breakdowns.by_bay
    : breakdowns.by_product
    : [];

  const maxIssued = activeBreakdown.reduce((m, r) => Math.max(m, r.total_issued_milli), 0);

  const tooltipStyle = {
    fontSize: 11,
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: 8,
  };

  return (
    <div className="p-6 space-y-5">
      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
            <LayoutDashboard size={18} className="text-[#db0b31]" /> Dashboard
          </h1>
          <p className="text-xs text-[var(--color-fg-muted)]">Additive dosing performance and consumption monitoring</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="h-8 w-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-bg)] flex items-center justify-center disabled:opacity-40 transition-colors"
          title="Refresh"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* ── Filter bar ── */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex flex-wrap gap-3 items-center">
        <DateRangePicker
          from={filter.date_from ?? null}
          to={filter.date_to ?? null}
          onChange={(from, to) => setFilter((f) => ({ ...f, date_from: from, date_to: to }))}
        />
        <MultiSelect
          placeholder="All Sites"
          options={sites.filter((s) => s.is_active).map((s) => ({ value: s.id, label: s.name }))}
          selected={filter.site_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, site_ids: vals.length ? vals : null, bay_ids: null }))}
        />
        <MultiSelect
          placeholder="All Bays"
          options={filteredBays.filter((b) => b.is_active).map((b) => ({ value: b.id, label: b.bay_number }))}
          selected={filter.bay_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, bay_ids: vals.length ? vals : null }))}
        />
        <MultiSelect
          placeholder="All Products"
          options={devices
            .filter((d) => d.is_active && d.name)
            .map((d) => ({ value: d.id, label: d.name! }))
            .filter((o, i, arr) => arr.findIndex((x) => x.label === o.label) === i)}
          selected={filter.device_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, device_ids: vals.length ? vals : null }))}
        />
        {hasActiveFilter && (
          <button
            onClick={() => setFilter((f) => ({ ...f, site_ids: null, bay_ids: null, device_ids: null }))}
            className="h-8 px-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-xs hover:bg-[var(--color-bg)] flex items-center gap-1"
          >
            <X size={11} /> Clear
          </button>
        )}
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {kpis && !loading && (
        <>
          {/* ── KPI Row ── */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            <KpiTile label="Transactions" value={kpis.total_transactions.toLocaleString()} icon={<ArrowLeftRight size={18} />} />
            <KpiTile label="Total Issued (ppm)" value={fmtShort(kpis.total_issued_milli / 1000)} sub={fmt(kpis.total_issued_milli) + " ppm"} icon={<Activity size={18} />} accent />
            <KpiTile label="Total Preset (ppm)" value={fmtShort(kpis.total_preset_milli / 1000)} sub={fmt(kpis.total_preset_milli) + " ppm"} icon={<Activity size={18} />} />
            <KpiTile
              label="Dosing Efficiency"
              value={efficiency ? `${efficiency}%` : "—"}
              sub={efficiency ? (parseFloat(efficiency) >= 95 ? "On target" : "Below target") : undefined}
              icon={efficiency && parseFloat(efficiency) >= 95 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
              accent={!!efficiency && parseFloat(efficiency) >= 95}
              danger={!!efficiency && parseFloat(efficiency) < 90}
            />
            <KpiTile label="Total Alarms" value={kpis.total_alarms.toLocaleString()} icon={<Bell size={18} />} />
            <KpiTile label="Critical Alarms" value={kpis.critical_alarms.toLocaleString()} icon={<AlertTriangle size={18} />} danger={kpis.critical_alarms > 0} />
          </div>

          {/* ── Secondary KPIs ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiTile label="Active Sites" value={kpis.active_sites} icon={<MapPin size={16} />} />
            <KpiTile label="Active Bays" value={kpis.active_bays} icon={<Layers size={16} />} />
            <KpiTile label="Active Devices" value={kpis.active_devices} icon={<Cpu size={16} />} />
            <KpiTile label="Unmapped Devices" value={kpis.unmapped_devices} icon={<Cpu size={16} />} danger={kpis.unmapped_devices > 0} />
          </div>

          {/* ── Trend Charts ── */}
          {chart.length > 0 && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <ChartCard title="Daily Transaction Volume">
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chart} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toLocaleString()}K` : v.toLocaleString()} />
                    <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => `Date: ${l}`} formatter={(v: number) => [v.toLocaleString(), "Transactions"]} />
                    <Bar dataKey="transaction_count" fill="#db0b31" name="Transactions" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Daily Issued Volume (ppm)">
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart
                    data={chart.map((r) => ({ ...r, issued: r.total_issued_milli / 1000 }))}
                    margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="issuedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#db0b31" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#db0b31" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toLocaleString()}K` : v.toLocaleString()} />
                    <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => `Date: ${l}`} formatter={(v: number) => [v.toLocaleString(undefined, { maximumFractionDigits: 1 }), "Issued (ppm)"]} />
                    <Area type="monotone" dataKey="issued" stroke="#db0b31" fill="url(#issuedGrad)" strokeWidth={2} dot={false} name="Issued (ppm)" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          )}

          {/* ── Breakdown + Alarm Charts ── */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">

            {/* Breakdown table — 2/3 width */}
            <div className="xl:col-span-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-[var(--color-fg)]">Consumption Breakdown</p>
                <div className="flex gap-1">
                  {(["site", "bay", "product"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setActiveTab(t)}
                      className={`h-6 px-2.5 rounded text-xs font-medium transition-colors ${
                        activeTab === t
                          ? "bg-[#db0b31] text-white"
                          : "border border-[var(--color-border)] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-bg)]"
                      }`}
                    >
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <BreakdownTable rows={activeBreakdown} maxIssued={maxIssued} />
            </div>

            {/* Alarm type pie — 1/3 width */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <SectionTitle>Alarm Types</SectionTitle>
              {breakdowns && breakdowns.alarm_types.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={160}>
                    <PieChart>
                      <Pie
                        data={breakdowns.alarm_types}
                        dataKey="count"
                        nameKey="alarm_type"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        paddingAngle={2}
                      >
                        {breakdowns.alarm_types.map((_, i) => (
                          <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [v, n]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-1 mt-2">
                    {breakdowns.alarm_types.slice(0, 6).map((r, i) => (
                      <div key={r.alarm_type} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: PALETTE[i % PALETTE.length] }} />
                          <span className="text-[var(--color-fg)] truncate">{r.alarm_type}</span>
                        </div>
                        <span className="text-[var(--color-fg-muted)] tabular-nums ml-2">{r.count.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-[var(--color-fg-muted)] py-4 text-center">No alarms</p>
              )}
            </div>
          </div>

          {/* ── Issued vs Preset bar comparison ── */}
          {activeBreakdown.length > 0 && (
            <ChartCard title={`Issued vs Preset by ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} (ppm)`}>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={activeBreakdown.slice(0, 10).map((r) => ({
                    name: r.label.length > 14 ? r.label.slice(0, 14) + "…" : r.label,
                    issued: r.total_issued_milli / 1000,
                    preset: r.total_preset_milli / 1000,
                  }))}
                  margin={{ top: 24, right: 8, left: 10, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={0} textAnchor="middle" interval={0} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toLocaleString()}K` : v.toLocaleString()} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 1 })} />
                  <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, paddingBottom: 8 }} />
                  <Bar dataKey="issued" fill="#db0b31" name="Issued" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="preset" fill="#1e293b" name="Preset" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          )}

          {/* ── Deviation summary table ── */}
          {activeBreakdown.length > 0 && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <SectionTitle>Deviation Summary by {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</SectionTitle>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)]">
                    {["Name", "Transactions", "Issued (ppm)", "Preset (ppm)", "Deviation"].map((h) => (
                      <th key={h} className="px-3 py-1.5 text-left font-medium text-[var(--color-fg-muted)] whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {activeBreakdown.map((r) => (
                    <tr key={r.label} className="hover:bg-[var(--color-bg)]">
                      <td className="px-3 py-1.5 text-[var(--color-fg)] font-medium max-w-[180px] truncate">{r.label}</td>
                      <td className="px-3 py-1.5 tabular-nums text-[var(--color-fg)]">{r.transaction_count.toLocaleString()}</td>
                      <td className="px-3 py-1.5 tabular-nums text-[var(--color-fg)]">{fmt(r.total_issued_milli)}</td>
                      <td className="px-3 py-1.5 tabular-nums text-[var(--color-fg)]">{fmt(r.total_preset_milli)}</td>
                      <td className="px-3 py-1.5">
                        <DeviationBadge issued={r.total_issued_milli} preset={r.total_preset_milli} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {chart.length === 0 && activeBreakdown.length === 0 && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-fg-muted)]">
              No transaction data for the selected period. Import files to see charts.
            </div>
          )}
        </>
      )}
    </div>
  );
}
