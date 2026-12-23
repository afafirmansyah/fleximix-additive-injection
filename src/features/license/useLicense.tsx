import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { invoke } from "@/lib/invoke";

export type LicenseStatus =
  | { status: "trial"; days_remaining: number }
  | { status: "active" }
  | { status: "expired" };

interface LicenseCtx {
  license: LicenseStatus | null;
  refresh: () => Promise<void>;
}

const LicenseContext = createContext<LicenseCtx | null>(null);

export function LicenseProvider({ children }: { children: ReactNode }) {
  const [license, setLicense] = useState<LicenseStatus | null>(null);

  const refresh = useCallback(async () => {
    try {
      const raw = await invoke<
        { trial: { days_remaining: number } } | "active" | "expired"
      >("get_license_status");

      if (raw === "active") {
        setLicense({ status: "active" });
      } else if (raw === "expired") {
        setLicense({ status: "expired" });
      } else if (typeof raw === "object" && "trial" in raw) {
        setLicense({ status: "trial", days_remaining: raw.trial.days_remaining });
      }
    } catch {
      // If DB not ready yet, leave null — LicenseGate handles it
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <LicenseContext.Provider value={{ license, refresh }}>
      {children}
    </LicenseContext.Provider>
  );
}

export function useLicense() {
  const ctx = useContext(LicenseContext);
  if (!ctx) throw new Error("useLicense must be used within LicenseProvider");
  return ctx;
}
