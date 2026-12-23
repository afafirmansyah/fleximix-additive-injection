import { useState, useEffect } from "react";
import { invoke } from "@/lib/invoke";
import { useLicense } from "./useLicense";
import { Copy, Check, KeyRound } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function LicenseActivationDialog({ open, onClose }: Props) {
  const { refresh } = useLicense();
  const [hwId, setHwId] = useState<string | null>(null);
  const [key, setKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (open && !hwId) {
      invoke<string>("get_hardware_id").then(setHwId).catch(() => setHwId("UNAVAILABLE"));
    }
  }, [open, hwId]);

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await invoke("activate_license", { key: key.trim().toUpperCase() });
      setSuccess(true);
      await refresh();
      setTimeout(onClose, 1500);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message ?? "Activation failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function copyHwId() {
    if (hwId) {
      navigator.clipboard.writeText(`FMIX-${hwId}-????`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xl">
        <div className="flex items-center gap-2 mb-5">
          <KeyRound size={18} className="text-[#db0b31]" />
          <h2 className="text-base font-semibold text-[var(--color-fg)]">Activate License</h2>
        </div>

        {/* Hardware ID */}
        <div className="mb-5">
          <p className="text-xs font-semibold text-[var(--color-fg-muted)] uppercase tracking-wide mb-1.5">
            Hardware ID
          </p>
          <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2">
            <code className="flex-1 text-sm font-mono text-[var(--color-fg)]">
              {hwId ? `FMIX-${hwId}` : "Loading…"}
            </code>
            <button
              type="button"
              onClick={copyHwId}
              className="text-[var(--color-fg-subtle)] hover:text-[var(--color-fg-muted)] transition-colors"
              title="Copy hardware ID"
            >
              {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
            </button>
          </div>
          <p className="text-xs text-[var(--color-fg-subtle)] mt-1">
            Send this ID to Hectronic to receive your license key.
          </p>
        </div>

        {/* Key input */}
        <form onSubmit={handleActivate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-fg-muted)] uppercase tracking-wide mb-1.5">
              License Key
            </label>
            <input
              className="w-full h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm font-mono text-[var(--color-fg)] focus:outline-none focus:ring-2 focus:ring-[#db0b31]/40 focus:border-[#db0b31] uppercase"
              placeholder="FMIX-XXXXXXXX-XXXX"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              required
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <span className="shrink-0 mt-0.5">✕</span>
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">
              <Check size={13} />
              <span>License activated successfully!</span>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-9 rounded-lg border border-[var(--color-border)] text-sm text-[var(--color-fg-muted)] hover:bg-[var(--color-bg)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || success}
              className="flex-1 h-9 bg-[#db0b31] hover:bg-[#b80929] text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {submitting ? "Activating…" : "Activate"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
