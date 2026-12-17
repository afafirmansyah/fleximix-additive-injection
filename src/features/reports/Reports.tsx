import { useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { api, type TransactionFilter } from "@/lib/api";
import { Button, showToast } from "@/components/ui";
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
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState<string | null>(null);

  async function exportCsv(reportId: string) {
    const filter: TransactionFilter = {
      date_from: dateFrom || null,
      date_to: dateTo || null,
      site_id: null, bay_id: null, device_id: null,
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
        <h1 className="text-lg font-semibold">Reports</h1>
        <p className="text-xs text-muted-foreground">Export transaction and alarm data. Units marked (unit unconfirmed) pending vendor confirmation.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end p-4 rounded-lg border border-border bg-card">
        <div className="space-y-1">
          <label className="text-xs font-medium">Date From</label>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
            className="h-8 rounded border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium">Date To</label>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
            className="h-8 rounded border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring" />
        </div>
        <button onClick={() => { setDateFrom(""); setDateTo(""); }}
          className="h-8 px-3 rounded border border-input text-xs hover:bg-accent">Clear</button>
      </div>

      {/* Report cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {REPORTS.map(r => (
          <div key={r.id} className="rounded-lg border border-border bg-card p-4 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded bg-[#db0b31]/10 flex items-center justify-center shrink-0">
                <FileText size={16} className="text-[#db0b31]" />
              </div>
              <div>
                <p className="font-medium text-sm">Report {r.id}: {r.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{r.desc}</p>
              </div>
            </div>
            <div className="flex gap-2 mt-auto">
              <Button size="sm" variant="outline" onClick={() => exportCsv(r.id)} loading={loading === r.id}>
                <Download size={13} /> CSV
              </Button>
              <span className="text-xs text-muted-foreground self-center">PDF/XLSX: planned</span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        PDF and XLSX export require Typst sidecar integration (planned). CSV export is fully functional.
      </p>
    </div>
  );
}
