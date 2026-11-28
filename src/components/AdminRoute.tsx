import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { authPath } from "@/lib/auth-redirect";
import { PageLoader } from "@/components/ginie/States";

/**
 * Hides the admin UI from everyone else. The real boundary is in the
 * database: every admin read is an RLS policy and every admin write is a
 * function that checks has_role(auth.uid(), 'admin').
 */
export default function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, accountLoading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading || (user && accountLoading)) return <PageLoader />;
  if (!user) return <Navigate to={authPath("login", location.pathname)} replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  return <>{children}</>;
}
