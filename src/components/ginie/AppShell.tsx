import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Repeat2,
  Shield,
  User,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Logo from "@/components/ginie/Logo";
import UserAvatar from "@/components/ginie/UserAvatar";
import { CreditGlyph } from "@/components/ginie/Badges";
import NotificationsBell from "@/components/ginie/NotificationsBell";
import { authPath } from "@/lib/auth-redirect";
import { cn } from "@/lib/utils";

type NavItem = { to: string; label: string; end?: boolean };

const GUEST_NAV: NavItem[] = [
  { to: "/", label: "Home", end: true },
  { to: "/jobs", label: "Explore Jobs" },
  { to: "/helpers", label: "Find Helpers" },
  { to: "/how-it-works", label: "How It Works" },
  { to: "/about", label: "About" },
];

const MEMBER_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/jobs", label: "Explore Jobs" },
  { to: "/helpers", label: "Find Helpers" },
  { to: "/how-it-works", label: "How It Works" },
];

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "rounded-lg px-3 py-2 text-sm transition-colors",
    isActive ? "bg-lavender font-medium text-plum" : "text-mist hover:bg-lavender/60 hover:text-ink",
  );

function CreditPill({ balance }: { balance: number }) {
  return (
    <Link
      to="/wallet"
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-semibold tabular-nums text-plum transition-colors hover:border-lilac"
      aria-label={`Wallet: ${balance} credits`}
    >
      <CreditGlyph className="h-4 w-4" />
      {balance}
    </Link>
  );
}

function SiteHeader() {
  const { user, profile, loading, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const here = `${location.pathname}${location.search}`;
  const nav = user ? MEMBER_NAV : GUEST_NAV;

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/90 backdrop-blur supports-[backdrop-filter]:bg-canvas/75">
      <div className="page-wide flex h-16 items-center justify-between gap-4">
        <Link to="/" className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty" aria-label="Ginie home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {!loading && !user && (
            <>
              <Button asChild variant="ghost" className="hidden sm:inline-flex">
                <Link to={authPath("login", here)}>Log in</Link>
              </Button>
              <Button asChild size="sm" className="h-9">
                <Link to={authPath("signup", here)}>Join Ginie</Link>
              </Button>
            </>
          )}

          {!loading && user && (
            <>
              <Button asChild size="sm" className="hidden h-9 md:inline-flex">
                <Link to="/post-job">
                  <Plus /> Post a job
                </Link>
              </Button>
              <CreditPill balance={profile?.credits_balance ?? 0} />
              <NotificationsBell userId={user.id} />
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty md:block"
                  aria-label="Account menu"
                >
                  <UserAvatar src={profile?.avatar_url} name={profile?.full_name} size="sm" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-xl border-line p-1.5">
                  <DropdownMenuLabel className="font-normal">
                    <p className="truncate text-sm font-medium text-ink">{profile?.full_name || "Your account"}</p>
                    <p className="truncate text-xs text-mist">{user.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild><Link to="/dashboard"><LayoutDashboard className="mr-2 h-4 w-4" />Dashboard</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/profile"><User className="mr-2 h-4 w-4" />Profile</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/wallet"><Wallet className="mr-2 h-4 w-4" />Wallet</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/mode-select"><Repeat2 className="mr-2 h-4 w-4" />Switch mode</Link></DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem asChild><Link to="/admin"><Shield className="mr-2 h-4 w-4" />Admin</Link></DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleSignOut}><LogOut className="mr-2 h-4 w-4" />Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu className="!h-5 !w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-[300px] flex-col border-line bg-canvas p-0">
              <SheetHeader className="border-b border-line px-5 py-4 text-left">
                <SheetTitle><Logo /></SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 p-3" aria-label="Mobile">
                {nav.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) => cn(navLinkClass({ isActive }), "px-3 py-2.5 text-[15px]")}
                  >
                    {item.label}
                  </NavLink>
                ))}
                {user && (
                  <>
                    <div className="my-2 border-t border-line" />
                    {[
                      { to: "/profile", label: "Profile" },
                      { to: "/wallet", label: "Wallet" },
                      { to: "/mode-select", label: "Switch mode" },
                      ...(isAdmin ? [{ to: "/admin", label: "Admin" }] : []),
                    ].map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMenuOpen(false)}
                        className={({ isActive }) => cn(navLinkClass({ isActive }), "px-3 py-2.5 text-[15px]")}
                      >
                        {item.label}
                      </NavLink>
                    ))}
                  </>
                )}
              </nav>
              <div className="mt-auto flex flex-col gap-2 border-t border-line p-4">
                {user ? (
                  <Button variant="outline" onClick={handleSignOut}>
                    <LogOut /> Sign out
                  </Button>
                ) : (
                  <>
                    <Button asChild onClick={() => setMenuOpen(false)}>
                      <Link to={authPath("signup", here)}>Join Ginie</Link>
                    </Button>
                    <Button asChild variant="outline" onClick={() => setMenuOpen(false)}>
                      <Link to={authPath("login", here)}>Log in</Link>
                    </Button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

const TABS = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/jobs", label: "Explore", icon: Compass },
  { to: "/post-job", label: "Post", icon: Plus, primary: true },
  { to: "/helpers", label: "Helpers", icon: Users },
  { to: "/profile", label: "Profile", icon: User },
];

/** Bottom tab bar for signed-in members on small screens. */
function MemberTabBar() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <nav
      className="safe-area-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur md:hidden"
      aria-label="Quick navigation"
    >
      <div className="mx-auto flex h-16 max-w-md items-center justify-around px-2">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              cn(
                "flex flex-1 flex-col items-center gap-0.5 py-1 text-[11px] font-medium transition-colors",
                isActive ? "text-plum" : "text-mist",
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    "flex h-8 w-11 items-center justify-center rounded-full transition-colors",
                    tab.primary ? "bg-plum text-white" : isActive && "bg-lavender",
                  )}
                >
                  <tab.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                {tab.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function SiteFooter() {
  const year = new Date().getFullYear();
  const columns = [
    {
      title: "Explore",
      links: [
        { to: "/jobs", label: "Jobs nearby" },
        { to: "/helpers", label: "Find helpers" },
        { to: "/services", label: "Categories" },
      ],
    },
    {
      title: "Learn",
      links: [
        { to: "/how-it-works", label: "How it works" },
        { to: "/how-it-works#credits", label: "How credits work" },
        { to: "/about", label: "About Ginie" },
        { to: "/privacy", label: "Privacy" },
        { to: "/terms", label: "Terms" },
        { to: "/credits", label: "Photo credits" },
      ],
    },
  ];

  return (
    <footer className="mt-24 border-t border-line bg-white/60">
      <div className="page-wide grid grid-cols-2 gap-10 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-mist">
            Good neighbours make life easier. Exchange time and skills with the people around you.
          </p>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-plum">Help each other. Grow together.</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <p className="text-sm font-semibold text-ink">{col.title}</p>
            <ul className="mt-3 space-y-2">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-sm text-mist transition-colors hover:text-plum">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="page-wide flex flex-col gap-1 py-5 text-xs text-mist sm:flex-row sm:justify-between">
          <span>© {year} Ginie · Photos are illustrative, from <Link to="/credits" className="underline underline-offset-2 hover:text-plum">Unsplash photographers</Link></span>
          <span>Credits are for exchanging help. They are not money and cannot be bought or cashed out.</span>
        </div>
      </div>
    </footer>
  );
}

interface AppShellProps {
  children: ReactNode;
  footer?: boolean;
  className?: string;
}

export default function AppShell({ children, footer = true, className }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-plum px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className={cn("flex-1 pb-24 md:pb-0", className)}>
        {children}
      </main>
      {footer && <SiteFooter />}
      <MemberTabBar />
    </div>
  );
}
