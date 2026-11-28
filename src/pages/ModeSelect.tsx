import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Check, HandHeart, LogOut, Search } from "lucide-react";
import { useAuth, type Mode } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import Logo from "@/components/ginie/Logo";
import Photo from "@/components/ginie/Photo";
import type { PhotoSlug } from "@/lib/photos";
import { safeRedirect } from "@/lib/auth-redirect";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

const OPTIONS: { mode: Mode; icon: typeof Search; title: string; body: string; photo: PhotoSlug }[] = [
  {
    mode: "help_seeker",
    icon: Search,
    photo: "moving-boxes",
    title: "I need a hand",
    body: "Post a request, hear from people nearby, and choose someone you trust.",
  },
  {
    mode: "helper",
    icon: HandHeart,
    photo: "tablet-help",
    title: "I'd like to help",
    body: "Find requests in your neighbourhood and earn community credits for your time.",
  },
];

export default function ModeSelect() {
  usePageTitle("Welcome");
  const { setMode, signOut, profile, mode: currentMode } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = safeRedirect(params.get("redirect"));
  const givenName = profile?.full_name?.trim().split(/\s+/)[0];

  const choose = (mode: Mode) => {
    setMode(mode);
    navigate(destination, { replace: true });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/", { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="page-wide flex h-16 items-center justify-between">
        <Link to="/" aria-label="Ginie home" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty">
          <Logo />
        </Link>
        <Button variant="quiet" onClick={handleSignOut}>
          <LogOut aria-hidden="true" /> Sign out
        </Button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16 pt-6 sm:px-6">
        <div className="w-full max-w-5xl animate-fade-up">
          <div className="text-center">
            <p className="eyebrow">Welcome{givenName ? `, ${givenName}` : ""}</p>
            <h1 className="display-2 mx-auto mt-4 max-w-2xl text-balance">
              How would you like to use Ginie <em>today?</em>
            </h1>
            <p className="lede mx-auto mt-4 max-w-md">You can do both, and switch any time from your dashboard.</p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:gap-6">
            {OPTIONS.map((o) => {
              const isCurrent = currentMode === o.mode;
              return (
                <button
                  key={o.mode}
                  type="button"
                  onClick={() => choose(o.mode)}
                  aria-describedby={`${o.mode}-body`}
                  className={cn(
                    "group flex flex-col overflow-hidden rounded-[24px] border bg-white text-left shadow-soft transition-[border-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty focus-visible:ring-offset-2 motion-reduce:hover:translate-y-0",
                    isCurrent ? "border-plum ring-1 ring-plum" : "border-line hover:border-lilac",
                  )}
                >
                  {/* Buttons don't stretch their children, so the frame needs an explicit width. */}
                  <div className="relative w-full">
                    <Photo slug={o.photo} decorative zoom sizes="(min-width: 1024px) 490px, (min-width: 640px) 50vw, 100vw" className="aspect-[16/10] w-full" />
                    <span className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-plum shadow-soft backdrop-blur">
                      <o.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    {isCurrent && (
                      <span className="photo-pill absolute right-4 top-4">
                        <Check className="h-3.5 w-3.5 text-plum" aria-hidden="true" /> Current
                      </span>
                    )}
                  </div>
                  <div className="flex w-full flex-1 flex-col p-6 sm:p-7">
                    <h2 className="display-3">{o.title}</h2>
                    <p id={`${o.mode}-body`} className="mt-2 text-[15px] leading-relaxed text-mist">
                      {o.body}
                    </p>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-plum">
                      Continue <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-6 text-center text-xs text-mist">
            Photos are illustrative.{" "}
            <Link to="/credits" className="underline underline-offset-2 hover:text-plum">
              Photo credits
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
