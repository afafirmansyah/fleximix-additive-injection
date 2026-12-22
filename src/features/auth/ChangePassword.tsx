import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { invoke } from "@/lib/invoke";
import { useAuth } from "./useAuth";
import { Eye, EyeOff, ArrowLeft } from "lucide-react";

export default function ChangePassword() {
  const { session, refresh } = useAuth();
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) { setError("New passwords do not match."); return; }
    if (next.length < 8) { setError("Password must be at least 8 characters."); return; }
    setError(null);
    setLoading(true);
    try {
      await invoke("change_password", { currentPassword: current, newPassword: next });
      await refresh();
      navigate("/", { replace: true });
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message ?? "Failed to change password.");
    } finally {
      setLoading(false);
    }
  }

  const inputCls = "w-full h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 pr-9 text-sm text-[var(--color-fg)] focus:outline-none focus:ring-2 focus:ring-[#db0b31]";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)] p-8">
      <div className="w-full max-w-sm">
        {!session?.must_change_password && (
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-xs text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] mb-5"
          >
            <ArrowLeft size={14} /> Back
          </button>
        )}
        <h2 className="text-xl font-bold text-[var(--color-fg)] mb-1">Change Password</h2>
        <p className="text-sm text-[var(--color-fg-muted)] mb-6">
          {session?.must_change_password
            ? "You must set a new password before continuing."
            : "Update your account password."}
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[var(--color-fg)]">Current Password</label>
            <div className="relative">
              <input type={showCur ? "text" : "password"} className={inputCls}
                value={current} onChange={(e) => setCurrent(e.target.value)} required />
              <button type="button" onClick={() => setShowCur((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-fg-muted)]" tabIndex={-1}>
                {showCur ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[var(--color-fg)]">New Password</label>
            <div className="relative">
              <input type={showNew ? "text" : "password"} className={inputCls}
                value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
              <button type="button" onClick={() => setShowNew((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-fg-muted)]" tabIndex={-1}>
                {showNew ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[var(--color-fg)]">Confirm New Password</label>
            <input type="password"
              className="w-full h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-fg)] focus:outline-none focus:ring-2 focus:ring-[#db0b31]"
              value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full h-9 bg-[#db0b31] hover:bg-[#b80929] text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors">
            {loading ? "Saving…" : "Set New Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
