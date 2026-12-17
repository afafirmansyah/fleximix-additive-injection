import { useState, useEffect, useCallback } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api, type ImportSummary, type ImportBatch, type ImportError, type ParserSettings } from "@/lib/api";
import { LoadingState, EmptyState, Badge, Modal, Button, Pagination, showToast } from "@/components/ui";
import { Upload, FileText, CheckCircle, AlertTriangle, XCircle, ChevronRight } from "lucide-react";

type Step = "select" | "settings" | "importing" | "summary";
const PAGE_SIZE = 10;

export default function Imports() {
  const [step, setStep] = useState<Step>("select");
  const [filePath, setFilePath] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [settings, setSettings] = useState<ParserSettings>({ kind: "transaction" });
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [errors, setErrors] = useState<ImportError[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [batchLoading, setBatchLoading] = useState(true);
  const [batchPage, setBatchPage] = useState(1);
  const [batchTotal, setBatchTotal] = useState(0);
  const [importError, setImportError] = useState<string | null>(null);

  const loadBatches = useCallback(async (page: number) => {
    setBatchLoading(true);
    try {
      const rows = await api.listImportBatches(page, PAGE_SIZE);
      setBatches(rows);
      // Estimate total: if full page returned there may be more
      setBatchTotal(rows.length < PAGE_SIZE
        ? (page - 1) * PAGE_SIZE + rows.length
        : page * PAGE_SIZE + 1);
    } catch { /* ignore */ }
    finally { setBatchLoading(false); }
  }, []);

  useEffect(() => { loadBatches(batchPage); }, [loadBatches, batchPage]);

  async function pickFile() {
    const selected = await open({
      multiple: false,
      filters: [{ name: "CSV / Excel", extensions: ["csv", "xlsx", "xls"] }],
    });
    if (!selected || typeof selected !== "string") return;
    setFilePath(selected);
    setFileName(selected.split(/[\\\/]/).pop() ?? selected);
    setStep("settings");
  }

  async function runImport() {
    if (!filePath) return;
    setStep("importing");
    setImportError(null);
    try {
      const result = await api.importFile(filePath, fileName, settings);
      setSummary(result);
      if (result.rejected_rows > 0 || result.duplicate_rows > 0) {
        const errs = await api.getImportErrors(result.file_id);
        setErrors(errs);
      }
      setStep("summary");
      setBatchPage(1);
      loadBatches(1);
      showToast(`Imported ${result.imported_rows} rows from ${fileName}`, "success");
    } catch (e: unknown) {
      const msg = (e as { message?: string }).message ?? "Import failed";
      setImportError(msg);
      setStep("settings");
      showToast(msg, "error");
    }
  }

  function reset() {
    setStep("select"); setFilePath(null); setFileName(""); setSummary(null);
    setErrors([]); setImportError(null);
  }

  return (
    <div className="p-6 space-y-5">
      <h1 className="text-lg font-semibold">File Imports</h1>

      {/* Wizard */}
      <div className="rounded-lg border border-border bg-card p-5">
        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-5 text-xs">
          {(["select", "settings", "importing", "summary"] as Step[]).map((s, i) => (
            <span key={s} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={12} className="text-muted-foreground" />}
              <span className={`px-2 py-0.5 rounded ${step === s ? "bg-[#db0b31] text-white" : "bg-muted text-muted-foreground"}`}>
                {i + 1}. {s.charAt(0).toUpperCase() + s.slice(1)}
              </span>
            </span>
          ))}
        </div>

        {/* Step: Select */}
        {step === "select" && (
          <div className="flex flex-col items-center py-8 gap-4">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
              <Upload size={28} className="text-muted-foreground" />
            </div>
            <div className="text-center">
              <p className="font-medium">Select a file to import</p>
              <p className="text-xs text-muted-foreground mt-1">Accepts .csv, .xlsx, .xls from FlexiMix devices</p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">⚠ Do not open device files in Excel before importing</p>
            </div>
            <Button onClick={pickFile}><Upload size={14} /> Choose File</Button>
          </div>
        )}

        {/* Step: Settings */}
        {step === "settings" && (
          <div className="max-w-sm space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <FileText size={16} className="text-muted-foreground" />
              <span className="font-medium truncate">{fileName}</span>
            </div>
            {importError && (
              <div className="rounded border border-red-400 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-300">{importError}</div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-medium">File type</label>
              <select value={settings.kind} onChange={e => setSettings(s => ({ ...s, kind: e.target.value as "transaction" | "alarm" }))}
                className="w-full h-9 rounded border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
                <option value="transaction">Transaction file</option>
                <option value="alarm">Alarm file</option>
              </select>
            </div>
            <p className="text-xs text-muted-foreground">Date format: DD/MM/YYYY (alarm: DD/MM/YYYY HH:mm). Rows with non-matching dates are rejected.</p>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={reset}>Back</Button>
              <Button size="sm" onClick={runImport}>Import File</Button>
            </div>
          </div>
        )}

        {/* Step: Importing */}
        {step === "importing" && (
          <div className="flex flex-col items-center py-8 gap-3">
            <LoadingState />
            <p className="text-sm text-muted-foreground">Importing {fileName}…</p>
          </div>
        )}

        {/* Step: Summary */}
        {step === "summary" && summary && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
              <CheckCircle size={18} />
              <span className="font-medium">Import complete</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Total rows", value: summary.total_rows, variant: "muted" as const },
                { label: "Imported", value: summary.imported_rows, variant: "success" as const },
                { label: "Duplicates", value: summary.duplicate_rows, variant: "info" as const },
                { label: "Rejected", value: summary.rejected_rows, variant: summary.rejected_rows > 0 ? "danger" as const : "muted" as const },
                { label: "Unmapped", value: summary.unmapped_rows, variant: summary.unmapped_rows > 0 ? "warning" as const : "muted" as const },
                { label: "Warnings", value: summary.warning_rows, variant: summary.warning_rows > 0 ? "warning" as const : "muted" as const },
              ].map(({ label, value, variant }) => (
                <div key={label} className="rounded border border-border p-3 text-center">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <Badge variant={variant} className="mt-1 text-base font-bold">{value}</Badge>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              {errors.length > 0 && (
                <Button variant="outline" size="sm" onClick={() => setShowErrors(true)}>
                  <AlertTriangle size={13} /> View {errors.length} issues
                </Button>
              )}
              <Button size="sm" onClick={reset}><Upload size={13} /> Import another file</Button>
            </div>
          </div>
        )}
      </div>

      {/* Import history */}
      <div>
        <h2 className="text-sm font-semibold mb-2">Import History</h2>
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <table className="w-full text-sm table-dense">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                {["Date", "Created By", "Files", "Total Imported"].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {batchLoading && <tr><td colSpan={4}><LoadingState /></td></tr>}
              {!batchLoading && batches.length === 0 && (
                <tr><td colSpan={4}><EmptyState message="No imports yet." /></td></tr>
              )}
              {!batchLoading && batches.map(b => (
                <tr key={b.id} className="hover:bg-muted/30">
                  <td className="px-3 py-1.5 text-xs">{b.created_at.slice(0, 16).replace("T", " ")}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{b.created_by}</td>
                  <td className="px-3 py-1.5">{b.file_count}</td>
                  <td className="px-3 py-1.5 tabular-nums">{b.total_imported.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {batchTotal > PAGE_SIZE && (
            <div className="px-3 py-2 border-t border-border">
              <Pagination page={batchPage} pageSize={PAGE_SIZE} total={batchTotal}
                onPage={p => setBatchPage(p)} />
            </div>
          )}
        </div>
      </div>

      {/* Errors modal */}
      <Modal open={showErrors} onClose={() => setShowErrors(false)} title="Import Issues" size="lg"
        footer={<Button variant="outline" size="sm" onClick={() => setShowErrors(false)}>Close</Button>}>
        <div className="overflow-y-auto max-h-96">
          <table className="w-full text-xs table-dense">
            <thead className="bg-muted/50 border-b border-border sticky top-0">
              <tr>
                {["Row", "Severity", "Message", "Raw Row"].map(h => (
                  <th key={h} className="px-2 py-1.5 text-left font-medium text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {errors.map(err => (
                <tr key={err.id}>
                  <td className="px-2 py-1">{err.row_number}</td>
                  <td className="px-2 py-1">
                    {err.severity === "error" && <span className="text-red-700 dark:text-red-400 flex items-center gap-1"><XCircle size={11} />Error</span>}
                    {err.severity === "warning" && <span className="text-amber-700 dark:text-amber-400 flex items-center gap-1"><AlertTriangle size={11} />Warning</span>}
                    {err.severity === "duplicate" && <span className="text-blue-700 dark:text-blue-400">Duplicate</span>}
                  </td>
                  <td className="px-2 py-1">{err.message}</td>
                  <td className="px-2 py-1 font-mono text-[10px] max-w-xs truncate" title={err.raw_row}>{err.raw_row}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}
