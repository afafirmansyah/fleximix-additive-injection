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

  if (recoveryCode) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-full max-w-md p-8 rounded-lg border border-border bg-card shadow">
          <h1 className="text-xl font-bold text-primary mb-4">Save Your Recovery Code</h1>
          <p className="text-sm text-muted-foreground mb-4">
            Store this code securely. It will not be shown again.
          </p>
          <div className="font-mono text-lg bg-muted p-4 rounded text-center tracking-widest mb-6">
            {recoveryCode}
          </div>
          <button
            onClick={() => navigate("/login")}
            className="w-full bg-primary text-primary-foreground rounded px-4 py-2 text-sm font-medium"
          >
            I have saved it — Continue to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-sm p-8 rounded-lg border border-border bg-card shadow">
        <h1 className="text-2xl font-bold text-primary mb-2">FlexiMix Enterprise Suite Setup</h1>
        <p className="text-sm text-muted-foreground mb-6">Create the Super Administrator account.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Username</label>
            <input className="w-full border border-input rounded px-3 py-2 bg-background text-sm"
              value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Full Name</label>
            <input className="w-full border border-input rounded px-3 py-2 bg-background text-sm"
              value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input type="password" className="w-full border border-input rounded px-3 py-2 bg-background text-sm"
              value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Confirm Password</label>
            <input type="password" className="w-full border border-input rounded px-3 py-2 bg-background text-sm"
              value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full bg-primary text-primary-foreground rounded px-4 py-2 text-sm font-medium disabled:opacity-50">
            {loading ? "Setting up…" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
