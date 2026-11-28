import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { User, Session } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SITE } from "@/lib/site";

type AppRole = Database["public"]["Enums"]["app_role"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Mode = "help_seeker" | "helper";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  /** All of the member's roles. Read through RLS, so it only ever reflects the database. */
  roles: AppRole[];
  /** First community role, kept for older call sites. */
  role: AppRole | null;
  isAdmin: boolean;
  /** True until the session has been restored. */
  loading: boolean;
  /** True until profile and roles have loaded for the signed-in member. */
  accountLoading: boolean;
  mode: Mode | null;
  setMode: (mode: Mode) => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const MODE_KEY = "ginie_mode";

function readSavedMode(): Mode | null {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    return saved === "help_seeker" || saved === "helper" ? saved : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [mode, setModeState] = useState<Mode | null>(null);
  const [loading, setLoading] = useState(true);
  const [accountLoading, setAccountLoading] = useState(false);
  const loadedFor = useRef<string | null>(null);

  const user = session?.user ?? null;

  const clearAccount = useCallback(() => {
    setProfile(null);
    setRoles([]);
    setModeState(null);
    loadedFor.current = null;
    try {
      localStorage.removeItem(MODE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const loadAccount = useCallback(
    async (userId: string) => {
      setAccountLoading(true);
      const [{ data: profileRow }, { data: roleRows }] = await Promise.all([
        supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
      ]);

      // Suspension and deletion are enforced by the database; this explains them and ends the session.
      if (profileRow?.deleted_at) {
        toast("This account has been deleted.", { duration: 6000 });
        await supabase.auth.signOut();
        clearAccount();
        setAccountLoading(false);
        return;
      }
      if (profileRow?.is_deleted) {
        toast.error(`Your account has been suspended. To appeal, email ${SITE.contactEmail}`, { duration: 8000 });
        await supabase.auth.signOut();
        clearAccount();
        setAccountLoading(false);
        return;
      }

      setProfile(profileRow ?? null);
      setRoles((roleRows ?? []).map((r) => r.role));
      setAccountLoading(false);
    },
    [clearAccount],
  );

  const refreshProfile = useCallback(async () => {
    if (user) await loadAccount(user.id);
  }, [user, loadAccount]);

  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    // onAuthStateChange emits INITIAL_SESSION first, so this is the single source of truth.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      const nextUser = nextSession?.user ?? null;

      if (nextUser) {
        setModeState((current) => current ?? readSavedMode());
        if (loadedFor.current !== nextUser.id) {
          loadedFor.current = nextUser.id;
          setAccountLoading(true);
          // Defer Supabase calls out of the auth callback (avoids a known client deadlock).
          setTimeout(() => void loadAccount(nextUser.id), 0);
        }
      } else {
        clearAccount();
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [loadAccount, clearAccount]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    clearAccount();
  }, [clearAccount]);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      session,
      profile,
      roles,
      role: roles.find((r) => r !== "admin") ?? roles[0] ?? null,
      isAdmin: roles.includes("admin"),
      loading,
      accountLoading,
      mode,
      setMode,
      signOut,
      refreshProfile,
    }),
    [user, session, profile, roles, loading, accountLoading, mode, setMode, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
