import { useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { api, type TransactionFilter } from "@/lib/api";
import { Button, showToast } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import { Download, FileText } from "lucide-react";

const REPORTS = [
  { id: "A", name: "Detailed Transaction Report", desc: "All transactions with calculations, flags, and raw data." },
  { id: "B", name: "Daily Summary", desc: "Per-day counts, totals, and active devices." },
  { id: "C", name: "Monthly Performance", desc: "Monthly volume and deviation trends." },
  { id: "D", name: "Device Performance", desc: "Per-device totals, deviations, and alarm history." },
  { id: "E", name: "Alarm Report", desc: "Alarm history, frequency, and critical events." },
  { id: "F", name: "Exceptions Report", desc: "All transactions with exception flags." },
];

export default function Reports() {
  const [dateFrom, setDateFrom] = useState<string | null>(null);
  const [dateTo, setDateTo] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  async function exportCsv(reportId: string) {
    const filter: TransactionFilter = {
      date_from: dateFrom,
      date_to: dateTo,
      site_ids: null, bay_ids: null, device_ids: null,
      page: 1, page_size: 100000,
    };
    setLoading(reportId);
    try {
      const csv = await api.exportCsv(filter);
      const path = await save({
        defaultPath: `report-${reportId}-${new Date().toISOString().slice(0, 10)}.csv`,
        filters: [{ name: "CSV", extensions: ["csv"] }],
      });
      if (path) {
        await writeTextFile(path, csv);
        showToast(`Report ${reportId} saved`, "success");
      }
    } catch (e: unknown) {
      showToast((e as { message?: string }).message ?? "Export failed", "error");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
          <FileText size={18} className="text-[#db0b31]" /> Reports
        </h1>
        <p className="text-xs text-[var(--color-fg-muted)]">
          Export transaction and alarm data. Units marked (unit unconfirmed) pending vendor confirmation.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <DateRangePicker
          from={dateFrom}
          to={dateTo}
          onChange={(from, to) => { setDateFrom(from); setDateTo(to); }}
          placeholder="Select date range…"
        />
        {(dateFrom || dateTo) && (
          <button
            onClick={() => { setDateFrom(null); setDateTo(null); }}
            className="h-8 px-3 rounded-lg border border-[var(--color-border)] text-xs text-[var(--color-fg)] hover:bg-[var(--color-bg)] self-end"
          >
            Clear
          </button>
        )}
      </div>

      {/* Report cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {REPORTS.map((r) => (
          <div key={r.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#db0b31]/10 flex items-center justify-center shrink-0">
                <FileText size={16} className="text-[#db0b31]" />
              </div>
              <div>
                <p className="font-medium text-sm text-[var(--color-fg)]">Report {r.id}: {r.name}</p>
                <p className="text-xs text-[var(--color-fg-muted)] mt-0.5">{r.desc}</p>
              </div>
            </div>
            <div className="flex gap-2 mt-auto">
              <Button size="sm" variant="outline" onClick={() => exportCsv(r.id)} loading={loading === r.id}>
                <Download size={13} /> CSV
              </Button>
              <span className="text-xs text-[var(--color-fg-muted)] self-center">PDF/XLSX: planned</span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-[var(--color-fg-muted)]">
        PDF and XLSX export require Typst sidecar integration (planned). CSV export is fully functional.
      </p>
    </div>
  );
}
