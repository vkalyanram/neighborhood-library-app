"use client";
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

// ── Credentials ───────────────────────────────────────────────────────────────
// Simple hardcoded admin credentials for this take-home project.
const VALID_USERNAME = "admin";
const VALID_PASSWORD = "admin";
const SESSION_KEY = "library_auth";

// ── Types ─────────────────────────────────────────────────────────────────────
interface AuthContextType {
  isLoggedIn: boolean;
  username: string | null;
  login: (username: string, password: string) => boolean;
  logout: () => void;
}

// ── Context ───────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [username, setUsername] = useState<string | null>(null);
  const router = useRouter();

  // Restore session on page refresh
  useEffect(() => {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) setUsername(stored);
  }, []);

  const login = useCallback((user: string, pass: string): boolean => {
    if (user === VALID_USERNAME && pass === VALID_PASSWORD) {
      sessionStorage.setItem(SESSION_KEY, user);
      setUsername(user);
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setUsername(null);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider value={{ isLoggedIn: !!username, username, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
