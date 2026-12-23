import { useState, useEffect, useCallback, useRef } from "react";
import { api, type TransactionRow, type TransactionFilter, type TransactionPage, type Site, type Bay, type Device } from "@/lib/api";
import { LoadingState, ErrorState, EmptyState, Pagination, Badge, Modal, Button, showToast } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import MultiSelect from "@/components/MultiSelect";
import { todayIST, mtdStart } from "@/lib/utils";
import { Search, ChevronUp, ChevronDown, X, ArrowLeftRight, Download, ChevronDown as ChevronDownIcon } from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { HECTRONIC_WHITE_B64 } from "@/assets/brand/hectronic-white.b64";

const DEFAULT_FILTER: TransactionFilter = {
  date_from: mtdStart(), date_to: todayIST(),
  site_ids: null, bay_ids: null, device_ids: null,
  page: 1, page_size: 15, sort_col: "transaction_date", sort_dir: "desc",
};

function fmt(milli: number | null) {
  if (milli === null) return "—";
  return (milli / 1000).toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function fmtDate(d: string | null): string {
  if (!d) return "—";
  const parts = d.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return d;
}

function DevBadge({ pct }: { pct: string | null }) {
  if (pct === null) return <span className="text-[var(--color-fg-muted)]">—</span>;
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
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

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

  const selectedSiteIds = filter.site_ids ?? [];
  const filteredBays = selectedSiteIds.length > 0
    ? bays.filter((b) => selectedSiteIds.includes(b.site_id))
    : bays;

  const load = useCallback(async (f: TransactionFilter) => {
    setLoading(true); setError(null);
    try { setData(await api.getTransactions(f)); }
    catch (e: unknown) { setError((e as { message?: string }).message ?? "Failed to load"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(filter); }, [filter, load]);

  function setSort(col: string) {
    setFilter((f) => ({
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
      <th
        className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)] cursor-pointer hover:text-[var(--color-fg)] select-none"
        onClick={() => setSort(col)}
      >
        <span className="inline-flex items-center gap-0.5">{label}<SortIcon col={col} /></span>
      </th>
    );
  }

  function ThStatic({ label }: { label: string }) {
    return <th className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)]">{label}</th>;
  }

  const hasActiveFilter = !!(
    filter.date_from || filter.date_to ||
    filter.site_ids?.length || filter.bay_ids?.length || filter.device_ids?.length
  );

  // ── Fetch ALL rows for export ──────────────────────────────────────────────
  async function fetchAllRows(): Promise<TransactionRow[]> {
    const all: TransactionRow[] = [];
    let page = 1;
    while (true) {
      const res = await api.getTransactions({ ...filter, page, page_size: 500 });
      all.push(...res.rows);
      if (all.length >= res.total || res.rows.length === 0) break;
      page++;
    }
    return all;
  }

  function rowToFlat(row: TransactionRow) {
    return {
      "Txn ID": row.transaction_no ?? "—",
      "Date": fmtDate(row.transaction_date),
      "Start Time": row.start_at ?? "—",
      "End Time": row.end_at ?? "—",
      "Site": row.site_name ?? "Unmapped",
      "Bay": row.bay_number ?? "—",
      "Product": row.device_product ?? row.device_name ?? row.device_mac,
      "Start Totalizer": row.totaliser_start_milli != null ? row.totaliser_start_milli / 1000 : "",
      "End Totalizer": row.totaliser_end_milli != null ? row.totaliser_end_milli / 1000 : "",
      "Preset": row.preset_milli != null ? row.preset_milli / 1000 : "",
      "Temp. Comp.": row.tt_comp_milli != null ? row.tt_comp_milli / 1000 : "",
      "Issued": row.calc ? row.calc.issued_milli / 1000 : "",
      "Variance": row.calc ? row.calc.difference_milli / 1000 : "",
      "Deviation %": row.calc?.deviation_pct ?? "",
    };
  }

  // ── Export Excel ───────────────────────────────────────────────────────────
  async function exportExcel() {
    setExportOpen(false);
    setExporting(true);
    try {
      const rows = await fetchAllRows();
      const ws = XLSX.utils.json_to_sheet(rows.map(rowToFlat));
      const cols = Object.keys(rowToFlat(rows[0] ?? {} as TransactionRow));
      ws["!cols"] = cols.map((k) => ({ wch: Math.max(k.length, 12) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Transactions");
      XLSX.writeFile(wb, `transactions_${filter.date_from ?? "all"}_${filter.date_to ?? "all"}.xlsx`);
      showToast("Excel exported", "success");
    } catch (e: unknown) {
      showToast((e as { message?: string }).message ?? "Export failed", "error");
    } finally { setExporting(false); }
  }

  // ── Export PDF ─────────────────────────────────────────────────────────────
  async function exportPdf() {
    setExportOpen(false);
    setExporting(true);
    try {
      const rows = await fetchAllRows();
      // A4 landscape: 297 × 210 mm, margins 10mm each side → usable width 277mm
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const PW = 297; // page width
      const ML = 10; // margin left
      const MR = 10; // margin right
      const TW = PW - ML - MR; // table width = 277mm

      // Header banner — solid sidebar dark slate #1e293b
      doc.setFillColor(30, 41, 59);
      doc.rect(0, 0, PW, 22, "F");

      // Logo (white, top-left) — 2489×371px → aspect 6.71:1, height 12mm → width ~80mm
      try { doc.addImage(HECTRONIC_WHITE_B64, "PNG", ML, 7, 40, 6); } catch { /* skip if fails */ }

      // Report title (right side of banner)
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("Transaction Report", PW - MR, 10, { align: "right" });
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      const period = filter.date_from && filter.date_to
        ? `Period: ${fmtDate(filter.date_from)} – ${fmtDate(filter.date_to)}`
        : "Period: All dates";
      doc.text(period, PW - MR, 17, { align: "right" });

      // ── Info bar (light grey, 8mm) ─────────────────────────────────────────────
      doc.setFillColor(245, 245, 248);
      doc.rect(0, 22, PW, 8, "F");
      doc.setTextColor(60, 60, 60);
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "normal");
      doc.text(`Total Records: ${rows.length}`, ML, 27.5);
      doc.text(`Generated: ${new Date().toLocaleString("en-GB")}`, PW / 2, 27.5, { align: "center" });
      doc.text("Hectronic India Pvt Ltd — Confidential", PW - MR, 27.5, { align: "right" });

      // ── Table ─────────────────────────────────────────────────────────────────────
      const cols = ["Txn ID","Date","Start Time","End Time","Site","Bay","Product","Start Totalizer","End Totalizer","Preset","Temp. Comp.","Issued","Variance","Dev%"];
      const tableRows = rows.map((r) => [
        r.transaction_no ?? "—",
        fmtDate(r.transaction_date),
        r.start_at ?? "—",
        r.end_at ?? "—",
        r.site_name ?? "Unmapped",
        r.bay_number ?? "—",
        r.device_product ?? r.device_name ?? r.device_mac,
        fmt(r.totaliser_start_milli),
        fmt(r.totaliser_end_milli),
        fmt(r.preset_milli),
        fmt(r.tt_comp_milli),
        r.calc ? fmt(r.calc.issued_milli) : "—",
        r.calc ? fmt(r.calc.difference_milli) : "—",
        r.calc?.deviation_pct ? `${r.calc.deviation_pct}%` : "—",
      ]);

      // Column widths that sum to TW (277mm)
      // Txn ID=18, Date=20, Start=18, End=18, Site=26, Bay=14, Product=28,
      // StartTot=22, EndTot=22, Preset=18, TempComp=18, Issued=18, Variance=18, Dev%=19 = 277
      autoTable(doc, {
        head: [cols],
        body: tableRows,
        startY: 32,
        margin: { left: ML, right: MR },
        tableWidth: TW,
        styles: {
          fontSize: 7,
          cellPadding: { top: 2, bottom: 2, left: 2, right: 2 },
          textColor: [30, 30, 30],
          lineColor: [210, 210, 215],
          lineWidth: 0.15,
          overflow: "ellipsize",
        },
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 7,
          halign: "center",
        },
        alternateRowStyles: { fillColor: [248, 248, 252] },
        columnStyles: {
          0:  { cellWidth: 18 },
          1:  { cellWidth: 20 },
          2:  { cellWidth: 18 },
          3:  { cellWidth: 18 },
          4:  { cellWidth: 22 },
          5:  { cellWidth: 18 },
          6:  { cellWidth: 26 },
          7:  { cellWidth: 22, halign: "right" },
          8:  { cellWidth: 22, halign: "right" },
          9:  { cellWidth: 16, halign: "right" },
          10: { cellWidth: 24, halign: "right" },
          11: { cellWidth: 18, halign: "right" },
          12: { cellWidth: 18, halign: "right" },
          13: { cellWidth: 19, halign: "right" },
        },
        didDrawPage: (hookData) => {
          const pageCount = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
          const pageH = doc.internal.pageSize.height;
          // Footer line
          doc.setDrawColor(30, 41, 59);
          doc.setLineWidth(0.4);
          doc.line(ML, pageH - 8, PW - MR, pageH - 8);
          doc.setFontSize(7);
          doc.setTextColor(120, 120, 120);
          doc.setFont("helvetica", "normal");
          doc.text("FlexiMix Enterprise Suite — Hectronic India Pvt Ltd", ML, pageH - 4);
          doc.text(`Page ${hookData.pageNumber} of ${pageCount}`, PW - MR, pageH - 4, { align: "right" });
        },
      });

      doc.save(`transactions_${filter.date_from ?? "all"}_${filter.date_to ?? "all"}.pdf`);
      showToast("PDF exported", "success");
    } catch (e: unknown) {
      showToast((e as { message?: string }).message ?? "Export failed", "error");
    } finally { setExporting(false); }
  }

  const COLS = 14;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
            <ArrowLeftRight size={18} className="text-[#db0b31]" /> Transactions
          </h1>
          <p className="text-xs text-[var(--color-fg-muted)]">
            {data ? `${data.total.toLocaleString()} records` : ""}
          </p>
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
          onChange={(vals) => setFilter((f) => ({ ...f, page: 1, site_ids: vals.length ? vals : null, bay_ids: null }))}
        />
        <MultiSelect
          placeholder="All Bays"
          options={filteredBays.map((b) => ({ value: b.id, label: b.bay_number }))}
          selected={filter.bay_ids ?? []}
          onChange={(vals) => setFilter((f) => ({ ...f, page: 1, bay_ids: vals.length ? vals : null }))}
        />
        <MultiSelect
          placeholder="All Products"
          options={devices.map((d) => ({ value: d.id, label: d.name ?? d.mac }))}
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
              <Download size={12} /> Export <ChevronDownIcon size={11} />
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
                <Th col="transaction_no" label="Txn ID" />
                <Th col="transaction_date" label="Date" />
                <Th col="start_at" label="Start Time" />
                <Th col="end_at" label="End Time" />
                <Th col="site_name" label="Site" />
                <Th col="bay_number" label="Bay" />
                <Th col="device_mac" label="Product" />
                <Th col="totaliser_start_milli" label="Start Totalizer" />
                <Th col="totaliser_end_milli" label="End Totalizer" />
                <Th col="preset_milli" label="Temp. Comp." />
                <ThStatic label="Preset" />
                <ThStatic label="Issued" />
                <ThStatic label="Variance" />
                <ThStatic label="Deviation %" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {loading && <tr><td colSpan={COLS}><LoadingState /></td></tr>}
              {error && <tr><td colSpan={COLS}><ErrorState message={error} /></td></tr>}
              {!loading && !error && data?.rows.length === 0 && (
                <tr><td colSpan={COLS}><EmptyState message="No transactions found." /></td></tr>
              )}
              {!loading && data?.rows.map((row) => {
                const c = row.calc;
                return (
                  <tr key={row.id} className="hover:bg-[var(--color-bg)] cursor-pointer" onClick={() => setDetail(row)}>
                    <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg-muted)]">{row.transaction_no ?? "—"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{fmtDate(row.transaction_date)}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.start_at ?? "—"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.end_at ?? "—"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">
                      {row.site_name ?? <span className="text-amber-500">Unmapped</span>}
                    </td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">{row.bay_number ?? "—"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap text-[var(--color-fg)]">
                      {row.device_product ?? row.device_name ?? <span className="font-mono text-[10px]">{row.device_mac}</span>}
                    </td>
                    <td className="px-3 py-1.5 tabular-nums text-right text-[var(--color-fg)]">{fmt(row.totaliser_start_milli)}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right text-[var(--color-fg)]">{fmt(row.totaliser_end_milli)}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right text-[var(--color-fg)]">{fmt(row.tt_comp_milli)}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right text-[var(--color-fg)]">{fmt(row.preset_milli)}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right text-[var(--color-fg)]">{c ? fmt(c.issued_milli) : "—"}</td>
                    <td className="px-3 py-1.5 tabular-nums text-right text-[var(--color-fg)]">{c ? fmt(c.difference_milli) : "—"}</td>
                    <td className="px-3 py-1.5"><DevBadge pct={c?.deviation_pct ?? null} /></td>
                  </tr>
                );
              })}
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
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Transaction Detail" size="lg"
        footer={<Button variant="outline" size="sm" onClick={() => setDetail(null)}>Close</Button>}>
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {[
                ["Txn ID", detail.transaction_no ?? "—"],
                ["Date", fmtDate(detail.transaction_date)],
                ["Start Time", detail.start_at ?? "—"],
                ["End Time", detail.end_at ?? "—"],
                ["Site", detail.site_name ?? "Unmapped"],
                ["Bay", detail.bay_number ?? "—"],
                ["Product", detail.device_product ?? detail.device_name ?? detail.device_mac],
                ["Device MAC", detail.device_mac],
                ["Start Totalizer", fmt(detail.totaliser_start_milli)],
                ["End Totalizer", fmt(detail.totaliser_end_milli)],
                ["Temp. Comp. (ltrs)", fmt(detail.tt_comp_milli)],
                ["Preset (ppm)", fmt(detail.preset_milli)],
                ...(detail.calc ? [
                  ["Issued (ppm)", fmt(detail.calc.issued_milli)],
                  ["Variance (ppm)", fmt(detail.calc.difference_milli)],
                  ["Deviation %", detail.calc.deviation_pct ? `${detail.calc.deviation_pct}%` : "—"],
                  ["Duration (s)", (() => {
                    if (detail.calc?.duration_s != null) return detail.calc.duration_s.toString();
                    if (detail.start_at && detail.end_at) {
                      const [sh, sm, ss] = detail.start_at.split(":").map(Number);
                      const [eh, em, es] = detail.end_at.split(":").map(Number);
                      const diff = (eh * 3600 + em * 60 + (es || 0)) - (sh * 3600 + sm * 60 + (ss || 0));
                      return diff >= 0 ? diff.toString() : "—";
                    }
                    return "—";
                  })()],
                ] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <span className="text-[var(--color-fg-muted)] w-44 shrink-0 text-xs">{k}</span>
                  <span className="font-medium text-[var(--color-fg)] text-xs">{v}</span>
                </div>
              ))}
            </div>
            <div>
              <p className="text-xs text-[var(--color-fg-muted)] mb-1">Raw row (source)</p>
              <pre className="bg-[var(--color-bg)] rounded-lg p-2 text-xs text-[var(--color-fg)] overflow-x-auto whitespace-pre-wrap break-all border border-[var(--color-border)]">
                {detail.raw_row}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
