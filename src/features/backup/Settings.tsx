import { useState, useEffect, useCallback } from "react";
import { save, open } from "@tauri-apps/plugin-dialog";
import { api, type SeverityMapRow } from "@/lib/api";
import { Button, Input, showToast, LoadingState, SeverityBadge } from "@/components/ui";
import { useAuth, canRestore } from "@/features/auth/useAuth";
import { HardDrive, Shield, Bell, Settings as SettingsIcon } from "lucide-react";

export default function Settings() {
  const { session } = useAuth();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [severityMap, setSeverityMap] = useState<SeverityMapRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [backupLoading, setBackupLoading] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, sm] = await Promise.all([api.getAppSettings(), api.getAlarmSeverityMap()]);
      setSettings(Object.fromEntries(s));
      setSeverityMap(sm);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function saveSetting(key: string, value: string) {
    setSavingKey(key);
    try { await api.setAppSetting(key, value); showToast("Setting saved", "success"); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
    finally { setSavingKey(null); }
  }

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

  async function setSeverity(alarm_type: string, alarm_code: string, severity: string) {
    try { await api.setAlarmSeverity(alarm_type, alarm_code, severity); showToast("Severity updated", "success"); load(); }
    catch (e: unknown) { showToast((e as { message?: string }).message ?? "Failed", "error"); }
  }

  if (loading) return <div className="p-6"><LoadingState /></div>;

  const sectionCls = "rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3";
  const selectCls = "h-7 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-fg)] focus:outline-none focus:ring-1 focus:ring-[#db0b31]";

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-lg font-semibold text-[var(--color-fg)] flex items-center gap-2">
        <SettingsIcon size={18} className="text-[#db0b31]" /> Settings
      </h1>

      {/* Backup */}
      <section className={sectionCls}>
        <div className="flex items-center gap-2 font-medium text-[var(--color-fg)]">
          <HardDrive size={16} className="text-[#db0b31]" /> Backup & Restore
        </div>
        <p className="text-xs text-[var(--color-fg-muted)]">
          Backup uses VACUUM INTO for a clean copy. Integrity is verified automatically.
          Never copy the live database file directly.
        </p>
        <div className="flex gap-2">
          <Button size="sm" onClick={doBackup} loading={backupLoading}>
            <HardDrive size={13} /> Create Backup
          </Button>
          {canRestore(session?.role ?? "") && (
            <Button size="sm" variant="outline" onClick={async () => {
              const path = await open({ filters: [{ name: "SQLite", extensions: ["db"] }] });
              if (path) showToast("Restore: close the app, replace the DB file, and restart. (Full restore UI planned)", "info");
            }}>
              Restore (manual)
            </Button>
          )}
        </div>
      </section>

      {/* App settings */}
      <section className={sectionCls}>
        <div className="flex items-center gap-2 font-medium text-[var(--color-fg)]">
          <Shield size={16} className="text-[#db0b31]" /> Application Settings
        </div>
        {[
          { key: "company_name", label: "Company Name", placeholder: "Your company" },
          { key: "timezone", label: "Device Timezone", placeholder: "Asia/Kolkata" },
          { key: "date_format", label: "Display Date Format", placeholder: "YYYY-MM-DD" },
          { key: "deviation_threshold_pct", label: "Deviation Threshold %", placeholder: "5" },
          { key: "duration_threshold_s", label: "Duration Threshold (seconds)", placeholder: "600" },
        ].map(({ key, label, placeholder }) => (
          <div key={key} className="flex items-end gap-2">
            <div className="flex-1">
              <Input label={label} value={settings[key] ?? ""} placeholder={placeholder}
                onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.value }))} />
            </div>
            <Button size="sm" variant="outline" loading={savingKey === key}
              onClick={() => saveSetting(key, settings[key] ?? "")}>
              Save
            </Button>
          </div>
        ))}
      </section>

      {/* Alarm severity map */}
      <section className={sectionCls}>
        <div className="flex items-center gap-2 font-medium text-[var(--color-fg)]">
          <Bell size={16} className="text-[#db0b31]" /> Alarm Severity Map
        </div>
        <p className="text-xs text-[var(--color-fg-muted)]">
          Map alarm type + code combinations to severity levels. Unmapped alarms show as "Unclassified".
        </p>
        {severityMap.length === 0 && (
          <p className="text-xs text-[var(--color-fg-muted)]">No severity mappings yet. Import alarm files to populate.</p>
        )}
        {severityMap.length > 0 && (
          <table className="w-full text-sm table-dense">
            <thead className="bg-[var(--color-bg)] border-b border-[var(--color-border)]">
              <tr>
                {["Alarm Type", "Code", "Severity", ""].map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-medium text-[var(--color-fg-muted)]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {severityMap.map((row) => (
                <tr key={`${row.alarm_type}-${row.alarm_code}`} className="hover:bg-[var(--color-bg)]">
                  <td className="px-3 py-1.5 text-[var(--color-fg)]">{row.alarm_type}</td>
                  <td className="px-3 py-1.5 text-[var(--color-fg-muted)]">{row.alarm_code}</td>
                  <td className="px-3 py-1.5"><SeverityBadge severity={row.severity} /></td>
                  <td className="px-3 py-1.5">
                    <select value={row.severity}
                      onChange={(e) => setSeverity(row.alarm_type, row.alarm_code, e.target.value)}
                      className={selectCls}>
                      <option value="info">Info</option>
                      <option value="warning">Warning</option>
                      <option value="critical">Critical</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
