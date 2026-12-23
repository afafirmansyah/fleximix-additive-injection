import { Outlet, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ArrowLeftRight, Bell, Upload,
  MapPin, Layers, Cpu, Users, ClipboardList, HardDrive, LogOut,
  ChevronLeft, ChevronRight, KeyRound,
} from "lucide-react";
import { useState } from "react";
import { useAuth, ROLE_LABELS, canImport, canManageMaster, canManageUsers, canSettings } from "@/features/auth/useAuth";
import HectronicIcon from "@/components/HectronicIcon";
import logoWhite from "@/assets/brand/Hectronic Logo White.png";
import { ToastContainer, ConfirmDialog } from "@/components/ui";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  end?: boolean;
  show?: (role: string) => boolean;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Operations",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
      { to: "/alarms", label: "Alarms", icon: Bell },
      { to: "/imports", label: "File Imports", icon: Upload, show: canImport },
    ],
  },
  {
    label: "Master Data",
    items: [
      { to: "/sites", label: "Sites", icon: MapPin, show: canManageMaster },
      { to: "/bays", label: "Bays", icon: Layers, show: canManageMaster },
      { to: "/devices", label: "Devices", icon: Cpu, show: canManageMaster },
    ],
  },
  {
    label: "Administration",
    items: [
      { to: "/users", label: "Users", icon: Users, show: canManageUsers },
      { to: "/audit-logs", label: "Audit Logs", icon: ClipboardList, show: canManageUsers },
      { to: "/settings", label: "Backup & Restore", icon: HardDrive, show: canSettings },
      { to: "/license", label: "License", icon: KeyRound, show: canSettings },
    ],
  },
];

export default function Layout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("sidebar") === "collapsed");
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const { session, logout } = useAuth();
  const navigate = useNavigate();

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("sidebar", next ? "collapsed" : "expanded");
  }

  async function handleLogout() {
    setLogoutConfirm(false);
    await logout();
    navigate("/login", { replace: true });
  }

  const role = session?.role ?? "viewer";

  return (
    <div className="flex h-screen min-w-[1280px] bg-[var(--color-bg)] text-[var(--color-fg)] overflow-hidden">

      {/* ── Sidebar ── */}
      <aside className={cn(
        "flex flex-col border-r shrink-0 transition-all duration-200",
        "bg-[var(--color-sidebar)] border-[var(--color-sidebar-border)]",
        collapsed ? "w-14" : "w-56"
      )}>

        {/* Logo */}
        <div className="flex items-center justify-center border-b border-[var(--color-sidebar-border)] h-12 shrink-0 px-3">
          {collapsed
            ? <HectronicIcon size={22} className="text-white shrink-0" />
            : <img src={logoWhite} alt="Hectronic" className="h-5 object-contain" />
          }
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 space-y-4">
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter((item) => !item.show || item.show(role));
            if (visible.length === 0) return null;
            return (
              <div key={group.label}>
                {!collapsed && (
                  <p className="px-4 mb-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--color-sidebar-fg-muted)]">
                    {group.label}
                  </p>
                )}
                {visible.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) => cn(
                      "flex items-center gap-2.5 px-3 py-2 mx-1.5 rounded-lg text-sm transition-colors",
                      isActive
                        ? "bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-fg)] font-medium"
                        : "text-[var(--color-sidebar-fg)] hover:bg-[var(--color-sidebar-hover-bg)] hover:text-white",
                      collapsed && "justify-center"
                    )}
                  >
                    <Icon size={16} className="shrink-0" />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className="border-t border-[var(--color-sidebar-border)] p-2 space-y-1">
          {!collapsed && (
            <div className="px-2 py-1.5">
              <p className="text-xs font-medium text-white truncate">{session?.full_name}</p>
              <p className="text-[10px] text-[var(--color-sidebar-fg-muted)]">{ROLE_LABELS[role] ?? role}</p>
            </div>
          )}
          <div className={cn("flex", collapsed ? "flex-col items-center gap-1" : "items-center gap-1")}>
            <button
              onClick={() => navigate("/change-password")}
              className="p-1.5 rounded-lg hover:bg-[var(--color-sidebar-hover-bg)] text-[var(--color-sidebar-fg)] hover:text-white"
              title="Change password"
            >
              <KeyRound size={14} />
            </button>
            <button
              onClick={() => setLogoutConfirm(true)}
              className="p-1.5 rounded-lg hover:bg-[var(--color-sidebar-hover-bg)] text-[var(--color-sidebar-fg)] hover:text-white"
              title="Logout"
            >
              <LogOut size={14} />
            </button>
            <button
              onClick={toggleCollapsed}
              className="p-1.5 rounded-lg hover:bg-[var(--color-sidebar-hover-bg)] text-[var(--color-sidebar-fg)] hover:text-white ml-auto"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>

      <ToastContainer />

      <ConfirmDialog
        open={logoutConfirm}
        onClose={() => setLogoutConfirm(false)}
        onConfirm={handleLogout}
        title="Sign Out"
        message="Are you sure you want to sign out?"
        confirmLabel="Sign Out"
        variant="danger"
      />
    </div>
  );
}
