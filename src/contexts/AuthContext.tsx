import { createContext, useContext, useEffect, useState, useRef, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { User, Session } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: AppRole | null;
  mode: "help_seeker" | "helper" | null;
  setMode: (mode: "help_seeker" | "helper") => void;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [mode, setModeState] = useState<"help_seeker" | "helper" | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (userId: string): Promise<boolean> => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .single();
    
    if (data?.is_deleted) {
      toast.error("Your account has been suspended. To appeal, email avinavnegi7@gmail.com", { duration: 8000 });
      await supabase.auth.signOut();
      setProfile(null);
      setUser(null);
      setSession(null);
      setRole(null);
      setModeState(null);
      localStorage.removeItem("ginie_mode");
      return false; // suspended
    }
    
    setProfile(data);
    return true; // active
  };

  const fetchRole = async (userId: string) => {
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .single();
    setRole(data?.role ?? null);
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  const setMode = (m: "help_seeker" | "helper") => {
    setModeState(m);
    localStorage.setItem("ginie_mode", m);
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);

      if (session?.user) {
          // Restore mode synchronously BEFORE loading becomes false
          const savedMode = localStorage.getItem("ginie_mode") as "help_seeker" | "helper" | null;
          if (savedMode) setModeState(savedMode);
          // Fetch profile/role in background (non-blocking)
          setTimeout(async () => {
            await fetchProfile(session.user.id);
            await fetchRole(session.user.id);
          }, 0);
        } else {
          setProfile(null);
          setRole(null);
          setModeState(null);
          localStorage.removeItem("ginie_mode");
        }
        setLoading(false);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
        fetchRole(session.user.id);
        const savedMode = localStorage.getItem("ginie_mode") as "help_seeker" | "helper" | null;
        if (savedMode) setModeState(savedMode);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setModeState(null);
    localStorage.removeItem("ginie_mode");
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, role, mode, setMode, loading, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
