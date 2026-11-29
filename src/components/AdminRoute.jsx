import { Navigate, useLocation } from "react-router-dom";
import { canOpen, firstAllowedPath } from "@/lib/adminAccess";
import { NAV_PATHS } from "@/screens/AdminLayout";
import { useAdminAuth } from "@/context/AdminAuthContext";

// Shows a blank screen while the initial token refresh is in-flight,
// then redirects to login if no valid admin session exists.
export default function AdminRoute({ children }) {
  const { isAuthenticated, loading, user, logout } = useAdminAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="text-sm text-gray-400">Loading…</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // A team account opening a page its role doesn't include: send it to its first allowed page,
  // or say it has none yet.
  if (!canOpen(user, location.pathname)) {
    const home = firstAllowedPath(user, NAV_PATHS);
    if (home && home !== location.pathname) return <Navigate to={home} replace />;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-brand-page px-6 text-center">
        <h1 className="text-xl font-bold text-brand-dark">No pages yet</h1>
        <p className="max-w-sm text-sm text-brand-muted">
          Your role doesn&rsquo;t include any pages. Ask the super admin to give your role access.
        </p>
        <button type="button" onClick={logout} className="mt-2 rounded-xl border border-brand-cream bg-white px-4 py-2 text-sm font-semibold">
          Sign out
        </button>
      </div>
    );
  }

  return children;
}
