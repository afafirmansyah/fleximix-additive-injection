import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./useAuth";
import logoWhite from "@/assets/brand/Hectronic Logo White.png";
import logoBlack from "@/assets/brand/Hectronic Logo Black.png";
import { Eye, EyeOff, Lock, User } from "lucide-react";

export default function Login() {
  const { login, session, loading } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && session) {
      navigate(session.must_change_password ? "/change-password" : "/", { replace: true });
    }
  }, [session, loading, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const s = await login(username, password);
      navigate(s.must_change_password ? "/change-password" : "/", { replace: true });
    } catch (err: unknown) {
      const e = err as { message?: string; code?: string };
      setError(
        e.code === "LOCKED"
          ? "Account locked after too many failed attempts. Try again later."
          : e.code === "LICENSE_EXPIRED"
          ? "License expired. Contact Hectronic India Pvt Ltd to activate your license."
          : (e.message ?? "Invalid username or password.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return null;

  const inputCls =
    "w-full h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-fg)] focus:outline-none focus:ring-2 focus:ring-[#db0b31]/40 focus:border-[#db0b31] transition-colors";

  return (
    <div className="min-h-screen flex bg-[var(--color-bg)]">

      {/* ── Left panel: dark slate brand ── */}
      <div
        className="hidden lg:flex flex-col justify-between w-[400px] shrink-0 p-10"
        style={{ background: "linear-gradient(160deg, #1e293b 0%, #0f172a 100%)" }}
      >
        <img src={logoWhite} alt="Hectronic" className="h-7 object-contain object-left" />

        <div className="space-y-4">
          <div className="w-10 h-1 rounded-full bg-[#db0b31]" />
          <h1 className="text-white text-2xl font-bold leading-snug">
            FlexiMix<br />Enterprise Suite
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed">
            Offline additive dosing transaction management and reporting system for FlexiMix devices.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {["Transactions", "Alarms", "Reports", "Imports"].map((f) => (
              <span key={f} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
                {f}
              </span>
            ))}
          </div>
        </div>

        <p className="text-slate-600 text-xs">© {new Date().getFullYear()} Hectronic India Pvt Ltd</p>
      </div>

      {/* ── Right panel: clean form ── */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-[var(--color-bg)]">

        <div className="w-full max-w-[360px]">

          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <img src={logoBlack} alt="Hectronic" className="h-7" />
          </div>

          {/* Heading */}
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-[var(--color-fg)] mb-1">Sign in</h2>
            <p className="text-sm text-[var(--color-fg-muted)]">
              Enter your credentials to access the system.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Username */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--color-fg-muted)] uppercase tracking-wide">
                Username
              </label>
              <div className="relative">
                <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-subtle)]" />
                <input
                  className={`${inputCls} pl-9 pr-3`}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoFocus
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--color-fg-muted)] uppercase tracking-wide">
                Password
              </label>
              <div className="relative">
                <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-subtle)]" />
                <input
                  type={showPw ? "text" : "password"}
                  className={`${inputCls} pl-9 pr-10`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-subtle)] hover:text-[var(--color-fg-muted)]"
                  tabIndex={-1}
                >
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                <span className="shrink-0 mt-0.5">⚠</span>
                <span>{error}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 bg-[#db0b31] hover:bg-[#b80929] active:bg-[#9a0726] text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              {submitting && (
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
              )}
              {submitting ? "Signing in…" : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
