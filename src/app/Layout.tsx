import { Outlet, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ArrowLeftRight, Bell, FileText, Upload,
  MapPin, Layers, Cpu, Users, ClipboardList, Settings, LogOut, Moon, Sun
} from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/features/auth/useAuth";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/alarms", label: "Alarms", icon: Bell },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/imports", label: "File Imports", icon: Upload },
  { to: "/sites", label: "Sites", icon: MapPin },
  { to: "/bays", label: "Bays", icon: Layers },
  { to: "/devices", label: "Devices", icon: Cpu },
  { to: "/users", label: "Users", icon: Users },
  { to: "/audit-logs", label: "Audit Logs", icon: ClipboardList },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Layout() {
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  const { session, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="flex h-screen min-w-[1280px] bg-background text-foreground">
      <aside className="w-56 flex flex-col border-r border-border bg-card shrink-0">
        <div className="px-4 py-3 border-b border-border">
          <span className="font-bold text-primary text-lg">FlexiDose</span>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-border p-3 flex items-center gap-2">
          <span className="text-xs text-muted-foreground flex-1 truncate">
            {session?.username ?? ""}
          </span>
          <button
            onClick={() => setDark((d) => !d)}
            className="p-1 rounded hover:bg-accent"
            title="Toggle theme"
          >
            {dark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button
            onClick={handleLogout}
            className="p-1 rounded hover:bg-accent text-muted-foreground"
            title="Logout"
          >
            <LogOut size={14} />
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
