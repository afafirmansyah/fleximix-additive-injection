import { useState } from "react";
import { KeyRound, ShieldCheck, Clock, Copy, Check } from "lucide-react";
import { invoke } from "@/lib/invoke";
import { useLicense } from "./useLicense";

export default function LicensePage() {
  const { license, refresh } = useLicense();
  const [hwId, setHwId] = useState<string | null>(null);
  const [hwLoading, setHwLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  async function loadHwId() {
    if (hwId) return;
    setHwLoading(true);
    try {
      const id = await invoke<string>("get_hardware_id");
      setHwId(id);
    } catch {
      setHwId("UNAVAILABLE");
    } finally {
      setHwLoading(false);
    }
  }

  // Load hardware ID on mount
  useState(() => { loadHwId(); });

  function copyHwId() {
    if (!hwId) return;
    navigator.clipboard.writeText(`FMIX-${hwId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await invoke("activate_license", { key: key.trim().toUpperCase() });
      setSuccess(true);
      await refresh();
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message ?? "Activation failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const isActive = license?.status === "active";

  return (
    <div className="p-6 max-w-xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-[var(--color-fg)]">License</h1>
        <p className="text-sm text-[var(--color-fg-muted)] mt-0.5">
          Manage the offline license for FlexiMix Enterprise Suite.
        </p>
      </div>

      {/* Status card */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 flex items-start gap-4">
        {isActive ? (
          <ShieldCheck size={32} className="text-green-500 shrink-0 mt-0.5" />
        ) : (
          <Clock size={32} className="text-amber-500 shrink-0 mt-0.5" />
        )}
        <div>
          <p className="text-sm font-semibold text-[var(--color-fg)]">
            {isActive
              ? "License Active"
              : license?.status === "expired"
              ? "Trial Expired"
              : `Trial — ${license?.status === "trial" ? license.days_remaining : 0} day${license?.status === "trial" && license.days_remaining === 1 ? "" : "s"} remaining`}
          </p>
          <p className="text-xs text-[var(--color-fg-muted)] mt-0.5">
            {isActive
              ? "This installation is fully licensed. No action required."
              : "Activate a license key to unlock permanent access for all users."}
          </p>
        </div>
      </div>

      {/* Hardware ID */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
        <p className="text-xs font-semibold text-[var(--color-fg-muted)] uppercase tracking-wide">
          Hardware ID
        </p>
        <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2">
          <code className="flex-1 text-sm font-mono text-[var(--color-fg)]">
            {hwLoading ? "Loading…" : hwId ? `FMIX-${hwId}` : "—"}
          </code>
          <button
            type="button"
            onClick={copyHwId}
            disabled={!hwId || hwId === "UNAVAILABLE"}
            className="text-[var(--color-fg-subtle)] hover:text-[var(--color-fg-muted)] transition-colors disabled:opacity-40"
            title="Copy hardware ID"
          >
            {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
          </button>
        </div>
        <p className="text-xs text-[var(--color-fg-subtle)]">
          Send this ID to Hectronic India Pvt Ltd to receive your license key.
        </p>
      </div>

      {/* Activation form — hidden when already active */}
      {!isActive && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound size={15} className="text-[#db0b31]" />
            <p className="text-sm font-semibold text-[var(--color-fg)]">Activate License</p>
          </div>

          <form onSubmit={handleActivate} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-fg-muted)] uppercase tracking-wide mb-1.5">
                License Key
              </label>
              <input
                className="w-full h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm font-mono text-[var(--color-fg)] focus:outline-none focus:ring-2 focus:ring-[#db0b31]/40 focus:border-[#db0b31] uppercase tracking-widest"
                placeholder="FMIX-XXXXXXXX-XXXX"
                value={key}
                onChange={(e) => { setKey(e.target.value.toUpperCase()); setError(null); setSuccess(false); }}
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

            <button
              type="submit"
              disabled={submitting || success}
              className="h-9 px-5 bg-[#db0b31] hover:bg-[#b80929] text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {submitting ? "Activating…" : "Activate"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
