import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireMode?: boolean;
}

export default function ProtectedRoute({ children, requireMode = false }: ProtectedRouteProps) {
  const { user, loading, mode } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/" replace />;
  if (requireMode && !mode) return <Navigate to="/mode-select" replace />;

  return <>{children}</>;
}
