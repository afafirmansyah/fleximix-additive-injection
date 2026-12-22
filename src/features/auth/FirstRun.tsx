import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { invoke } from "@/lib/invoke";

export default function FirstRun() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setError("Passwords do not match"); return; }
    setError(null);
    setLoading(true);
    try {
      const code = await invoke<string>("first_run_setup", { username, fullName, password });
      setRecoveryCode(code);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message ?? "Setup failed");
    } finally {
      setLoading(false);
    }
  }

  const inputCls = "w-full border border-[var(--color-border)] rounded-lg px-3 py-2 bg-[var(--color-surface)] text-[var(--color-fg)] text-sm focus:outline-none focus:ring-2 focus:ring-[#db0b31]";

  if (recoveryCode) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)]">
        <div className="w-full max-w-md p-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg">
          <h1 className="text-xl font-bold text-[#db0b31] mb-4">Save Your Recovery Code</h1>
          <p className="text-sm text-[var(--color-fg-muted)] mb-4">
            Store this code securely. It will not be shown again.
          </p>
          <div className="font-mono text-lg bg-[var(--color-bg)] border border-[var(--color-border)] p-4 rounded-lg text-center tracking-widest mb-6 text-[var(--color-fg)]">
            {recoveryCode}
          </div>
          <button
            onClick={() => navigate("/login")}
            className="w-full bg-[#db0b31] hover:bg-[#b80929] text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors"
          >
            I have saved it — Continue to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)]">
      <div className="w-full max-w-sm p-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg">
        <h1 className="text-2xl font-bold text-[#db0b31] mb-2">FlexiMix Enterprise Suite Setup</h1>
        <p className="text-sm text-[var(--color-fg-muted)] mb-6">Create the Super Administrator account.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--color-fg)] mb-1">Username</label>
            <input className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--color-fg)] mb-1">Full Name</label>
            <input className={inputCls} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--color-fg)] mb-1">Password</label>
            <input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--color-fg)] mb-1">Confirm Password</label>
            <input type="password" className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
          {error && <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#db0b31] hover:bg-[#b80929] text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 transition-colors"
          >
            {loading ? "Setting up…" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
