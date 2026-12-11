import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { authApi } from "@/api/auth.api";
import { setAccessToken, getAccessToken, onSessionExpired } from "@/api/client";

// Only the display profile is cached, so a refresh can render the shell before
// the silent token refresh resolves. The access token itself stays in memory.
const PROFILE_KEY = "yulo_admin_profile";

function readProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [user, setUser] = useState(readProfile);
  const [loading, setLoading] = useState(() => Boolean(readProfile()));

  useEffect(() => {
    if (user) localStorage.setItem(PROFILE_KEY, JSON.stringify(user));
    else localStorage.removeItem(PROFILE_KEY);
  }, [user]);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  // A rejected refresh means the 7-day cookie is gone — drop the cached
  // profile rather than leaving the UI signed in with no usable token.
  useEffect(() => {
    onSessionExpired(clearSession);
    return () => onSessionExpired(null);
  }, [clearSession]);

  // On mount: profile cached but no token in memory (page reload) — try to
  // mint a fresh access token from the refreshToken cookie.
  useEffect(() => {
    if (!user || getAccessToken()) {
      setLoading(false);
      return;
    }
    authApi
      .refresh()
      .then(({ data }) => setAccessToken(data.data.accessToken))
      .then(refreshAccess)
      .catch(clearSession)
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // A team account's pages come from its role, which the super admin can change at any time —
  // re-read them on every load and whenever the tab comes back into view.
  async function refreshAccess() {
    const { data } = await authApi.me();
    const { user: u, sections } = data.data;
    setUser((prev) => (prev ? { ...prev, ...u, sections } : prev));
  }
  useEffect(() => {
    if (!user || user.role !== "admin_member") return undefined;
    const onFocus = () => {
      if (getAccessToken()) refreshAccess().catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [user?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async ({ email, password }) => {
    const { data } = await authApi.login({ email, password });
    const { user: u, accessToken } = data.data;
    setAccessToken(accessToken);
    setUser(u);
    return u;
  }, []);

  // Team accounts: phone + 6-digit PIN. The answer carries the pages the account may use.
  const pinLogin = useCallback(async ({ phone, pin }) => {
    const { data } = await authApi.pinLogin({ phone, pin });
    const { user: u, sections, accessToken } = data.data;
    setAccessToken(accessToken);
    const profile = { ...u, sections };
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Already invalid server-side — clear locally regardless.
    }
    clearSession();
  }, [clearSession]);

  return (
    <AdminAuthContext.Provider
      value={{ user, loading, login, pinLogin, logout, isAuthenticated: !!user }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be inside AdminAuthProvider");
  return ctx;
}

/**
 * Downloads (CSV / Excel exports, reports, PDFs) are for the super admin only — team accounts
 * ('admin_member') don't get the buttons, and the API refuses them too (NO_DOWNLOAD).
 */
export function useCanDownload() {
  const ctx = useContext(AdminAuthContext);
  // Outside the provider (a screen rendered on its own in a test) there is no account to
  // restrict; in the app the provider always wraps every screen, and the API is the real lock.
  if (!ctx) return true;
  return ctx.user?.role === "admin";
}

/**
 * Money entries (expenses, GST payments, penalties, QR stands…) are typed in by the super admin
 * only (client, 11 Dec 2026); the API refuses team accounts too.
 */
export function useIsSuperAdmin() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) return true;
  return ctx.user?.role === "admin";
}
