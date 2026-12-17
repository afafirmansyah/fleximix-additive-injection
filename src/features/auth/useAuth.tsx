import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { invoke } from "@/lib/invoke";

export interface Session {
  user_id: string;
  username: string;
  full_name: string;
  role: string;
  must_change_password: boolean;
}

interface AuthCtx {
  session: Session | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<Session>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      const s = await invoke<Session | null>("get_session");
      setSession(s);
    } catch {
      setSession(null);
    }
  }

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  async function login(username: string, password: string): Promise<Session> {
    const s = await invoke<Session>("login", { username, password });
    setSession(s);
    return s;
  }

  async function logout() {
    await invoke("logout");
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** Role hierarchy for permission checks */
export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  operator: "Operator",
  viewer: "Viewer",
};

export function canImport(role: string) {
  return ["super_admin", "admin", "operator"].includes(role);
}
export function canManageMaster(role: string) {
  return ["super_admin", "admin"].includes(role);
}
export function canManageUsers(role: string) {
  return ["super_admin", "admin"].includes(role);
}
export function canSettings(role: string) {
  return ["super_admin", "admin"].includes(role);
}
export function canRestore(role: string) {
  return role === "super_admin";
}
