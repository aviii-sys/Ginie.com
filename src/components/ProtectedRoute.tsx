import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { authPath } from "@/lib/auth-redirect";
import { PageLoader } from "@/components/ginie/States";

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** Ask the member to pick "seeking help" or "helping" first (dashboard only). */
  requireMode?: boolean;
}

/**
 * Pages that show private data. Guests are sent to sign in and brought back
 * here afterwards. The data on these pages is also protected by RLS.
 */
export default function ProtectedRoute({ children, requireMode = false }: ProtectedRouteProps) {
  const { user, loading, mode } = useAuth();
  const location = useLocation();
  const here = `${location.pathname}${location.search}`;

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={authPath("login", here)} replace />;
  if (requireMode && !mode) {
    return <Navigate to={`/mode-select?redirect=${encodeURIComponent(here)}`} replace />;
  }

  return <>{children}</>;
}
