import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { invoke } from "@/lib/invoke";

export interface Session {
  user_id: string;
  username: string;
  role: string;
}

interface AuthCtx {
  session: Session | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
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

  async function login(username: string, password: string) {
    const s = await invoke<Session>("login", { username, password });
    setSession(s);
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
