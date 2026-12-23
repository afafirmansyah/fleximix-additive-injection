import { type ReactNode } from "react";
import { useLicense } from "./useLicense";
import { useAuth } from "@/features/auth/useAuth";
import { AlertTriangle, ShieldOff } from "lucide-react";

export function LicenseGate({ children }: { children: ReactNode }) {
  const { license } = useLicense();
  const { session } = useAuth();

  // Not loaded yet — let app render normally
  if (!license) return <>{children}</>;

  // Active — no UI change
  if (license.status === "active") return <>{children}</>;

  // Expired — block only non-super_admin who are already logged in.
  // If no session yet, render normally so Super Admin can reach the login form.
  if (license.status === "expired" && session && session.role !== "super_admin") {
    return <ExpiredBlock />;
  }

  // Trial — render children with banner
  if (license.status === "trial") {
    return (
      <>
        <TrialBanner daysRemaining={license.days_remaining} />
        {children}
      </>
    );
  }

  return <>{children}</>;
}

function TrialBanner({ daysRemaining }: { daysRemaining: number }) {
  const urgent = daysRemaining <= 3;
  return (
    <div
      className={`flex items-center gap-2 px-4 py-2 text-xs font-medium ${
        urgent
          ? "bg-red-600 text-white"
          : "bg-amber-50 border-b border-amber-200 text-amber-800"
      }`}
    >
      <AlertTriangle size={13} className="shrink-0" />
      <span>
        Trial license —{" "}
        <strong>{daysRemaining} day{daysRemaining !== 1 ? "s" : ""} remaining</strong>.
        Contact Hectronic to activate your license.
      </span>
    </div>
  );
}

function ExpiredBlock() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[var(--color-bg)] p-8 text-center">
      <ShieldOff size={48} className="text-red-500" />
      <h1 className="text-2xl font-bold text-[var(--color-fg)]">License Expired</h1>
      <p className="text-sm text-[var(--color-fg-muted)] max-w-sm">
        Your 14-day trial has ended. Please contact Hectronic India Pvt Ltd to obtain a
        license key and ask your Super Administrator to activate it.
      </p>
      <p className="text-xs text-[var(--color-fg-subtle)]">
        Super Administrators can still sign in to activate the license.
      </p>
    </div>
  );
}
