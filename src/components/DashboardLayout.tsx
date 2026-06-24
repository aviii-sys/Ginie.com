import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { User, Wallet, LogOut, ArrowLeftRight, LayoutDashboard, Briefcase, Shield, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useIsMobile } from "@/hooks/use-mobile";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { signOut, profile, mode, user } = useAuth();
  const location = useLocation();
  const [isAdmin, setIsAdmin] = useState(false);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!user) return;
    supabase.rpc("has_role", { _user_id: user.id, _role: "admin" }).then(({ data }) => {
      setIsAdmin(!!data);
    });
  }, [user]);

  const mainNavItems = [
    { path: "/dashboard", label: "Home", icon: LayoutDashboard },
    { path: "/jobs", label: "Jobs", icon: Briefcase },
    { path: "/nearby", label: "Map", icon: MapPin },
    { path: "/wallet", label: "Wallet", icon: Wallet },
    { path: "/profile", label: "Profile", icon: User },
  ];

  const desktopNavItems = [
    ...mainNavItems,
    ...(isAdmin ? [{ path: "/admin", label: "Admin", icon: Shield }] : []),
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Top nav */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/90 backdrop-blur-sm shadow-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-3 sm:px-4 sm:h-16">
          <Link to="/dashboard" className="flex items-center gap-2 shrink-0">
            <img src="/assets/logo.png" alt="GINIE" className="h-7 w-7 sm:h-8 sm:w-8 object-contain" />
            <span className="brand-name text-lg">GINIE</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {desktopNavItems.map(item => (
              <Link key={item.path} to={item.path}>
                <Button
                  variant="ghost"
                  size="sm"
                  className={`px-3 h-9 ${location.pathname === item.path
                    ? "bg-primary/5 text-primary font-medium"
                    : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <item.icon className="h-4 w-4 mr-1.5" />
                  <span className="text-sm">{item.label}</span>
                </Button>
              </Link>
            ))}
            <Link to="/mode-select">
              <Button variant="ghost" size="sm" className="px-3 h-9 text-muted-foreground hover:text-foreground">
                <ArrowLeftRight className="h-4 w-4 mr-1.5" />
                <span className="text-sm">Switch</span>
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={signOut} className="px-3 h-9 text-muted-foreground hover:text-foreground">
              <LogOut className="h-4 w-4" />
            </Button>
          </nav>

          {/* Mobile top-right actions */}
          <div className="flex md:hidden items-center gap-1">
            {isAdmin && (
              <Link to="/admin">
                <Button variant="ghost" size="sm" className="px-2 h-9 text-muted-foreground">
                  <Shield className="h-4 w-4" />
                </Button>
              </Link>
            )}
            <Link to="/mode-select">
              <Button variant="ghost" size="sm" className="px-2 h-9 text-muted-foreground">
                <ArrowLeftRight className="h-4 w-4" />
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={signOut} className="px-2 h-9 text-muted-foreground">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Mode badge */}
      {mode && (
        <div className="mx-auto max-w-6xl px-4 pt-3 sm:pt-4">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            mode === "help_seeker" ? "bg-primary/5 text-primary" : "bg-accent/10 text-accent-foreground"
          }`}>
            {mode === "help_seeker" ? "🙋 Seeking Help" : "🤝 Helping Others"}
          </span>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-4 sm:py-6 pb-24 md:pb-6">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden border-t border-border bg-card/95 backdrop-blur-md safe-area-bottom">
        <div className="flex items-center justify-around h-16 px-2">
          {mainNavItems.map(item => {
            const isActive = location.pathname === item.path;
            return (
              <Link key={item.path} to={item.path} className="flex-1">
                <div className={`flex flex-col items-center gap-0.5 py-1 transition-colors ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}>
                  <div className={`flex items-center justify-center h-8 w-8 rounded-xl transition-all ${
                    isActive ? "bg-primary/10 scale-110" : ""
                  }`}>
                    <item.icon className={`h-5 w-5 ${isActive ? "stroke-[2.5]" : ""}`} />
                  </div>
                  <span className={`text-[10px] leading-tight ${isActive ? "font-semibold" : "font-medium"}`}>
                    {item.label}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
