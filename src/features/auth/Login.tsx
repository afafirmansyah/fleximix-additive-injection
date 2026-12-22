import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./useAuth";
import logoBlack from "@/assets/brand/Hectronic Logo Black.png";
import logoWhite from "@/assets/brand/Hectronic Logo White.png";
import { Eye, EyeOff, Lock, User, Moon, Sun } from "lucide-react";

export default function Login() {
  const { login, session, loading } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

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
      if (e.code === "LOCKED") {
        setError("Account is locked due to too many failed attempts. Try again later.");
      } else {
        setError(e.message ?? "Invalid username or password.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return null;

  return (
    <div className="min-h-screen flex bg-[var(--color-bg)]">
      {/* Left panel – brand */}
      <div className="hidden lg:flex flex-col justify-between w-[420px] bg-[#db0b31] p-10 shrink-0">
        <div>
          <img src={logoWhite} alt="Hectronic" className="h-8 object-contain" />
        </div>
        <div>
          <h1 className="text-white text-3xl font-bold leading-tight mb-3">
            FlexiMix Enterprise Suite
          </h1>
          <p className="text-white/70 text-sm leading-relaxed">
            Offline additive dosing transaction management and reporting system.
          </p>
        </div>
        <p className="text-white/40 text-xs">© {new Date().getFullYear()} Hectronic India Pvt Ltd</p>
      </div>

      {/* Right panel – form */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 relative">
        <button
          onClick={() => setDark((d) => !d)}
          className="absolute top-4 right-4 p-2 rounded-lg text-[var(--color-fg-muted)] hover:bg-[var(--color-border-subtle)]"
          title="Toggle theme"
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <img src={dark ? logoWhite : logoBlack} alt="Hectronic" className="h-7" />
          </div>

          <h2 className="text-2xl font-bold text-[var(--color-fg)] mb-1">Sign in</h2>
          <p className="text-sm text-[var(--color-fg-muted)] mb-7">
            Enter your credentials to access the system.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[var(--color-fg)]">Username</label>
              <div className="relative">
                <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-muted)]" />
                <input
                  className="w-full h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] pl-9 pr-3 text-sm text-[var(--color-fg)] focus:outline-none focus:ring-2 focus:ring-[#db0b31]"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoFocus
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[var(--color-fg)]">Password</label>
              <div className="relative">
                <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-muted)]" />
                <input
                  type={showPw ? "text" : "password"}
                  className="w-full h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] pl-9 pr-9 text-sm text-[var(--color-fg)] focus:outline-none focus:ring-2 focus:ring-[#db0b31]"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                  tabIndex={-1}
                >
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 bg-[#db0b31] hover:bg-[#b80929] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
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
