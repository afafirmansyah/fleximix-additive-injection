import { useState, useEffect, useCallback, useRef } from "react";
import { api, type AlarmRow, type AlarmFilter, type AlarmPage, type Site, type Bay, type Device } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Pagination, showToast, Modal, Button } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import MultiSelect from "@/components/MultiSelect";
import { todayIST, mtdStart } from "@/lib/utils";
import { Search, X, Bell, Download, ChevronDown } from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { HECTRONIC_WHITE_B64 } from "@/assets/brand/hectronic-white.b64";

const DEFAULT_FILTER: AlarmFilter = {
  date_from: mtdStart(), date_to: todayIST(),
  site_ids: null, bay_ids: null, device_ids: null, severities: null,
  page: 1, page_size: 15,
};

// Colour a description badge by keywords in the text
function DescBadge({ text }: { text: string | null }) {
  if (!text) return <span className="text-[var(--color-fg)]">—</span>;
  const t = text.toLowerCase();
  let cls = "bg-slate-100 text-slate-700 border-slate-200";
  if (/error|fail|fault|critical|emergency/.test(t))
    cls = "bg-red-100 text-red-800 border-red-300";
  else if (/warn|high|exceed|over|limit/.test(t))
    cls = "bg-amber-100 text-amber-800 border-amber-300";
  else if (/ok|success|normal|clear|reset|start|stop|complete/.test(t))
    cls = "bg-green-100 text-green-800 border-green-300";
  else if (/info|status|update|change|connect|disconnect/.test(t))
    cls = "bg-blue-100 text-blue-800 border-blue-300";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium whitespace-nowrap ${cls}`}>
      {text}
    </span>
  );
}

function fmtDate(d: string | null): string {
  if (!d) return "—";
  const parts = d.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return d;
}

export default function Alarms() {
  const [data, setData] = useState<AlarmPage | null>(null);
  const [filter, setFilter] = useState<AlarmFilter>(DEFAULT_FILTER);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState<AlarmRow | null>(null);

  useEffect(() => {
    Promise.all([api.listSites(), api.listBays(), api.listDevices()])
      .then(([s, b, d]) => { setSites(s); setBays(b); setDevices(d); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) setExportOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  async function fetchAllRows(): Promise<AlarmRow[]> {
    const all: AlarmRow[] = [];
    let page = 1;
    while (true) {
      const res = await api.getAlarms({ ...filter, page, page_size: 500 });
      all.push(...res.rows);
      if (all.length >= res.total || res.rows.length === 0) break;
      page++;
    }
    return all;
  }

  function rowToFlat(row: AlarmRow) {
    return {
      "Src Txn ID": row.source_transaction_id ?? "—",
      "Timestamp": row.alarm_at.slice(0, 16).replace("T", " "),
      "Type": row.alarm_type,
      "Code": row.alarm_code ?? "—",
      "Description": row.description ?? "—",
      "Site": row.site_name ?? "Unmapped",
      "Bay": row.bay_number ?? "—",
      "Product": row.device_product ?? "—",
    };
  }

  async function exportExcel() {
    setExportOpen(false); setExporting(true);
    try {
      const rows = await fetchAllRows();
      const ws = XLSX.utils.json_to_sheet(rows.map(rowToFlat));
      ws["!cols"] = Object.keys(rowToFlat(rows[0] ?? {} as AlarmRow)).map((k) => ({ wch: Math.max(k.length, 14) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Alarms");
      XLSX.writeFile(wb, `alarms_${filter.date_from ?? "all"}_${filter.date_to ?? "all"}.xlsx`);
      showToast("Excel exported", "success");
    } catch (e: unknown) {
      showToast((e as { message?: string }).message ?? "Export failed", "error");
    } finally { setExporting(false); }
  }

  async function exportPdf() {
    setExportOpen(false); setExporting(true);
    try {
      const rows = await fetchAllRows();
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const PW = 297; const ML = 10; const MR = 10; const TW = PW - ML - MR;

      doc.setFillColor(30, 41, 59);
      doc.rect(0, 0, PW, 22, "F");
      try { doc.addImage(HECTRONIC_WHITE_B64, "PNG", ML, 7, 40, 6); } catch { /* skip */ }
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14); doc.setFont("helvetica", "bold");
      doc.text("Alarm Report", PW - MR, 10, { align: "right" });
      doc.setFontSize(8); doc.setFont("helvetica", "normal");
      const period = filter.date_from && filter.date_to
        ? `Period: ${fmtDate(filter.date_from)} – ${fmtDate(filter.date_to)}`
        : "Period: All dates";
      doc.text(period, PW - MR, 17, { align: "right" });

      doc.setFillColor(245, 245, 248);
      doc.rect(0, 22, PW, 8, "F");
      doc.setTextColor(60, 60, 60); doc.setFontSize(7.5); doc.setFont("helvetica", "normal");
      doc.text(`Total Records: ${rows.length}`, ML, 27.5);
      doc.text(`Generated: ${new Date().toLocaleString("en-GB")}`, PW / 2, 27.5, { align: "center" });
      doc.text("Hectronic India Pvt Ltd — Confidential", PW - MR, 27.5, { align: "right" });

      // cols: SrcTxnID=22, Timestamp=28, Type=30, Code=22, Description=60, Site=30, Bay=18, Product=30 → 240... pad to 277
      // SrcTxnID=24, Timestamp=30, Type=34, Code=24, Description=62, Site=32, Bay=20, Product=31 = 257... adjust:
      // SrcTxnID=26, Timestamp=32, Type=36, Code=24, Description=64, Site=34, Bay=20, Product=41 = 277
      autoTable(doc, {
        head: [["Src Txn ID", "Timestamp", "Type", "Code", "Description", "Site", "Bay", "Product"]],
        body: rows.map((r) => [
          r.source_transaction_id ?? "—",
          r.alarm_at.slice(0, 16).replace("T", " "),
          r.alarm_type,
          r.alarm_code ?? "—",
          r.description ?? "—",
          r.site_name ?? "Unmapped",
          r.bay_number ?? "—",
          r.device_product ?? "—",
        ]),
        startY: 32,
        margin: { left: ML, right: MR },
        tableWidth: TW,
        styles: {
          fontSize: 7, cellPadding: { top: 2, bottom: 2, left: 2, right: 2 },
          textColor: [30, 30, 30], lineColor: [210, 210, 215], lineWidth: 0.15, overflow: "ellipsize",
        },
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7, halign: "center" },
        alternateRowStyles: { fillColor: [248, 248, 252] },
        columnStyles: {
          0: { cellWidth: 26 },
          1: { cellWidth: 32 },
          2: { cellWidth: 36 },
          3: { cellWidth: 24 },
          4: { cellWidth: 64 },
          5: { cellWidth: 34 },
          6: { cellWidth: 20 },
          7: { cellWidth: 41 },
        },
        didDrawPage: (hookData) => {
          const pageCount = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
          const pageH = doc.internal.pageSize.height;
          doc.setDrawColor(30, 41, 59); doc.setLineWidth(0.4);
          doc.line(ML, pageH - 8, PW - MR, pageH - 8);
          doc.setFontSize(7); doc.setTextColor(120, 120, 120); doc.setFont("helvetica", "normal");
          doc.text("FlexiMix Enterprise Suite — Hectronic India Pvt Ltd", ML, pageH - 4);
          doc.text(`Page ${hookData.pageNumber} of ${pageCount}`, PW - MR, pageH - 4, { align: "right" });
        },
      });

      doc.save(`alarms_${filter.date_from ?? "all"}_${filter.date_to ?? "all"}.pdf`);
      showToast("PDF exported", "success");
    } catch (e: unknown) {
      showToast((e as { message?: string }).message ?? "Export failed", "error");
    } finally { setExporting(false); }
  }

  const load = useCallback(async (f: AlarmFilter) => {
    setLoading(true); setError(null);
    try { setData(await api.getAlarms(f)); }
    catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed to load"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(filter); }, [filter, load]);

  const hasActiveFilter = !!(
    filter.date_from || filter.date_to ||
    filter.site_ids?.length || filter.bay_ids?.length || filter.device_ids?.length
  );

  const COLS = 8;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
            <Bell size={18} className="text-[#db0b31]" /> Alarms
          </h1>
          <p className="text-xs text-[var(--color-fg-muted)]">{data ? `${data.total.toLocaleString()} records` : ""}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex flex-wrap gap-3 items-end">
        <DateRangePicker
          from={filter.date_from ?? null}
          to={filter.date_to ?? null}
          onChange={(from, to) => setFilter((f) => ({ ...f, page: 1, date_from: from, date_to: to }))}
        />
        <MultiSelect
          placeholder="All Sites"
          options={sites.map((s) => ({ value: s.id, label: s.name }))}
          selected={filter.site_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, page: 1, site_ids: vals.length ? vals : null }))}
        />
        <MultiSelect
          placeholder="All Bays"
          options={bays.map((b) => ({ value: b.id, label: b.bay_number }))}
          selected={filter.bay_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, page: 1, bay_ids: vals.length ? vals : null }))}
        />
        <MultiSelect
          placeholder="All Products"
          options={devices
            .filter((d) => d.name)
            .map((d) => ({ value: d.id, label: d.name! }))
            .filter((opt, i, arr) => arr.findIndex((x) => x.label === opt.label) === i)}
          selected={filter.device_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, page: 1, device_ids: vals.length ? vals : null }))}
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

          <div className="relative" ref={exportRef}>
            <button
              onClick={() => setExportOpen((o) => !o)}
              disabled={exporting || !data || data.total === 0}
              className="h-8 px-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-xs hover:bg-[var(--color-bg)] flex items-center gap-1 transition-colors disabled:opacity-40"
            >
              <Download size={12} /> Export <ChevronDown size={11} />
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-full mt-1 z-50 w-36 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg overflow-hidden">
                <button onClick={exportExcel} className="w-full px-3 py-2 text-xs text-left text-[var(--color-fg)] hover:bg-[var(--color-bg)] flex items-center gap-2">
                  <span className="text-green-600 font-bold text-[10px]">XLS</span> Excel (.xlsx)
                </button>
                <button onClick={exportPdf} className="w-full px-3 py-2 text-xs text-left text-[var(--color-fg)] hover:bg-[var(--color-bg)] flex items-center gap-2 border-t border-[var(--color-border)]">
                  <span className="text-red-600 font-bold text-[10px]">PDF</span> PDF Document
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs table-dense">
            <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
              <tr>
                {["Src Txn ID", "Timestamp", "Type", "Code", "Description", "Site", "Bay", "Product"].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)] whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {loading && <tr><td colSpan={COLS}><LoadingState /></td></tr>}
              {error && <tr><td colSpan={COLS}><ErrorState message={error} /></td></tr>}
              {!loading && !error && data?.rows.length === 0 && (
                <tr><td colSpan={COLS}><EmptyState message="No alarms found." /></td></tr>
              )}
              {!loading && data?.rows.map((row: AlarmRow) => (
                <tr key={row.id} className="hover:bg-[var(--color-bg)] cursor-pointer" onClick={() => setDetail(row)}>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.source_transaction_id ?? "—"}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.alarm_at.slice(0, 16).replace("T", " ")}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.alarm_type}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.alarm_code ?? "—"}</td>
                  <td className="px-3 py-1.5"><DescBadge text={row.description} /></td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">
                    {row.site_name ?? <span className="text-amber-500">Unmapped</span>}
                  </td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.bay_number ?? "—"}</td>
                  <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.device_product ?? "—"}</td>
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

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Alarm Detail" size="lg"
        footer={<Button variant="outline" size="sm" onClick={() => setDetail(null)}>Close</Button>}>
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {([
                ["Src Txn ID", detail.source_transaction_id ?? "—"],
                ["Timestamp", detail.alarm_at.slice(0, 16).replace("T", " ")],
                ["Type", detail.alarm_type],
                ["Code", detail.alarm_code ?? "—"],
                ["Site", detail.site_name ?? "Unmapped"],
                ["Bay", detail.bay_number ?? "—"],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <span className="text-[var(--color-fg-muted)] w-44 shrink-0 text-xs">{k}</span>
                  <span className="font-medium text-[var(--color-fg)] text-xs">{v}</span>
                </div>
              ))}
              <div className="flex gap-2 items-center">
                <span className="text-[var(--color-fg-muted)] w-44 shrink-0 text-xs">Description</span>
                <DescBadge text={detail.description} />
              </div>
              {([
                ["Product", detail.device_product ?? "—"],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <span className="text-[var(--color-fg-muted)] w-44 shrink-0 text-xs">{k}</span>
                  <span className="font-medium text-[var(--color-fg)] text-xs">{v}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
