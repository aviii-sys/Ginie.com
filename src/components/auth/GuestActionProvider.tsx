import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { GuestActionContext, type GuestIntent } from "@/contexts/GuestActionContext";
import GuestActionDialog from "@/components/auth/GuestActionDialog";
import { authPath } from "@/lib/auth-redirect";

/**
 * The one place that decides whether a visitor may take part.
 * Pages call useRequireAuth() instead of checking `user` themselves.
 *
 * This only shapes the experience. Every protected action is also enforced by
 * Supabase Auth, RLS and the database functions, so bypassing the UI gains nothing.
 */
export default function GuestActionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState<{ intent: GuestIntent; redirect: string } | null>(null);

  const requireAuth = useCallback(
    (intent: GuestIntent, redirectTo?: string) => {
      if (user) return true;
      setState({ intent, redirect: redirectTo ?? `${location.pathname}${location.search}` });
      return false;
    },
    [user, location.pathname, location.search],
  );

  const value = useMemo(() => ({ requireAuth }), [requireAuth]);

  return (
    <GuestActionContext.Provider value={value}>
      {children}
      <GuestActionDialog
        open={state !== null}
        intent={state?.intent ?? "generic"}
        onOpenChange={(open) => !open && setState(null)}
        onChoose={(mode) => {
          const redirect = state?.redirect;
          setState(null);
          navigate(authPath(mode, redirect));
        }}
      />
    </GuestActionContext.Provider>
  );
}
