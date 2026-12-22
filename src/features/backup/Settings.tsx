import { useState } from "react";
import { save, open } from "@tauri-apps/plugin-dialog";
import { api } from "@/lib/api";
import { Button, showToast } from "@/components/ui";
import { useAuth, canRestore } from "@/features/auth/useAuth";
import { HardDrive } from "lucide-react";

export default function Settings() {
  const { session } = useAuth();
  const [backupLoading, setBackupLoading] = useState(false);

  async function doBackup() {
    const path = await save({
      defaultPath: `fleximix-backup-${new Date().toISOString().slice(0, 10)}.db`,
      filters: [{ name: "SQLite Database", extensions: ["db"] }],
    });
    if (!path) return;
    setBackupLoading(true);
    try {
      const sha = await api.createBackup(path);
      showToast(`Backup saved. SHA-256: ${sha.slice(0, 16)}…`, "success");
    } catch (e: unknown) {
      showToast((e as { message?: string }).message ?? "Backup failed", "error");
    } finally { setBackupLoading(false); }
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
        <HardDrive size={18} className="text-[#db0b31]" /> Backup & Restore
      </h1>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3 max-w-lg">
        <p className="text-xs text-[var(--color-fg-muted)]">
          Backup uses <code className="bg-[var(--color-bg)] px-1 rounded">VACUUM INTO</code> for a clean, consistent copy.
          Integrity is verified automatically with SHA-256 recorded.
          Never copy the live database file directly while the app is running.
        </p>
        <div className="flex gap-2">
          <Button size="sm" onClick={doBackup} loading={backupLoading}>
            <HardDrive size={13} /> Create Backup
          </Button>
          {canRestore(session?.role ?? "") && (
            <Button size="sm" variant="outline" onClick={async () => {
              const path = await open({ filters: [{ name: "SQLite", extensions: ["db"] }] });
              if (path) showToast("Restore: close the app, replace the DB file, and restart.", "info");
            }}>
              Restore (manual)
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
