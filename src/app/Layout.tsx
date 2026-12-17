import { Outlet, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ArrowLeftRight, Bell, FileText, Upload,
  MapPin, Layers, Cpu, Users, ClipboardList, Settings, LogOut,
  Moon, Sun, ChevronLeft, ChevronRight, KeyRound,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth, ROLE_LABELS, canImport, canManageMaster, canManageUsers, canSettings } from "@/features/auth/useAuth";
import HectronicIcon from "@/components/HectronicIcon";
import logoBlack from "@/assets/brand/Hectronic Logo Black.png";
import logoWhite from "@/assets/brand/Hectronic Logo White.png";
import { ToastContainer, ConfirmDialog } from "@/components/ui";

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
      { to: "/reports", label: "Reports", icon: FileText },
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
      { to: "/settings", label: "Settings", icon: Settings, show: canSettings },
    ],
  },
];

export default function Layout() {
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("sidebar") === "collapsed");
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const { session, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    localStorage.setItem("sidebar", collapsed ? "collapsed" : "expanded");
  }, [collapsed]);

  async function handleLogout() {
    setLogoutConfirm(false);
    await logout();
    navigate("/login", { replace: true });
  }

  const role = session?.role ?? "viewer";

  return (
    <div className="flex h-screen min-w-[1280px] bg-background text-foreground overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`flex flex-col border-r shrink-0 transition-all duration-200 ${
          collapsed ? "w-14" : "w-56"
        }`}
        style={{ background: "hsl(var(--sidebar))", borderColor: "hsl(var(--sidebar-border))" }}
      >
        {/* Logo */}
        <div
          className={`flex items-center border-b h-12 shrink-0 ${collapsed ? "justify-center px-0" : "px-4"}`}
          style={{ borderColor: "hsl(var(--sidebar-border))" }}
        >
          {collapsed ? (
            <HectronicIcon size={22} className="text-foreground shrink-0" />
          ) : (
            <img
              src={dark ? logoWhite : logoBlack}
              alt="Hectronic"
              className="h-5 object-contain"
            />
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-2 space-y-4">
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter((item) => !item.show || item.show(role));
            if (visible.length === 0) return null;
            return (
              <div key={group.label}>
                {!collapsed && (
                  <p className="px-4 mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </p>
                )}
                {visible.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 mx-1 rounded text-sm transition-colors ${
                        isActive
                          ? "bg-[#db0b31]/10 text-[#db0b31] font-medium"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      } ${collapsed ? "justify-center" : ""}`
                    }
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
        <div className="border-t p-2 space-y-1" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
          {!collapsed && (
            <div className="px-2 py-1.5">
              <p className="text-xs font-medium text-foreground truncate">{session?.full_name}</p>
              <p className="text-[10px] text-muted-foreground">{ROLE_LABELS[role] ?? role}</p>
            </div>
          )}
          <div className={`flex ${collapsed ? "flex-col items-center gap-1" : "items-center gap-1"}`}>
            <button
              onClick={() => navigate("/change-password")}
              className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
              title="Change password"
            >
              <KeyRound size={14} />
            </button>
            <button
              onClick={() => setDark((d) => !d)}
              className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
              title="Toggle theme"
            >
              {dark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button
              onClick={() => setLogoutConfirm(true)}
              className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
              title="Logout"
            >
              <LogOut size={14} />
            </button>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground ml-auto"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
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
