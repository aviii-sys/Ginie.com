import { useState, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Eye, EyeOff, HandHeart, Loader2, MailCheck, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type Mode } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AuthFrame from "@/components/ginie/content/AuthFrame";
import { PageLoader } from "@/components/ginie/States";
import { DEFAULT_AFTER_LOGIN, rememberRedirect, safeRedirect } from "@/lib/auth-redirect";
import { errorMessage } from "@/lib/api/errors";
import type { PhotoSlug } from "@/lib/photos";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

const signupSchema = loginSchema
  .extend({
    fullName: z.string().trim().min(1, "Please tell us your name").max(100),
    password: z.string().min(8, "Use at least 8 characters").max(72, "Use 72 characters or fewer"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "Passwords don't match", path: ["confirmPassword"] });

type View = "login" | "signup" | "forgot" | "check-email";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-wine">
      {message}
    </p>
  );
}

export default function AuthPage() {
  const { user, loading, setMode } = useAuth();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const redirect = safeRedirect(params.get("redirect"), DEFAULT_AFTER_LOGIN);
  const initial = params.get("mode") === "signup" ? "signup" : params.get("mode") === "forgot" ? "forgot" : "login";
  const [view, setView] = useState<View>(initial);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [intent, setIntent] = useState<Mode>("help_seeker");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  usePageTitle(view === "signup" ? "Join Ginie" : view === "forgot" ? "Reset your password" : view === "check-email" ? "Check your email" : "Log in");

  if (loading) return <PageLoader />;
  // Already signed in (or just signed in): continue to where they were going.
  if (user && view !== "check-email") return <Navigate to={redirect} replace />;

  const switchView = (next: View) => {
    setView(next);
    setErrors({});
    setFormError(null);
    setNotice(null);
    if (next === "login" || next === "signup") {
      setParams((prev) => {
        const p = new URLSearchParams(prev);
        p.set("mode", next);
        return p;
      }, { replace: true });
    }
  };

  const collect = (issues: z.ZodIssue[]) => {
    const out: Record<string, string> = {};
    issues.forEach((i) => (out[String(i.path[0])] = i.message));
    setErrors(out);
  };

  const handleLogin = async () => {
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) return collect(parsed.error.issues);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password });
    setBusy(false);
    if (error) {
      setFormError(/invalid login/i.test(error.message) ? "That email and password don't match. Try again or reset your password." : errorMessage(error));
      return;
    }
    navigate(redirect, { replace: true });
  };

  const handleSignup = async () => {
    const parsed = signupSchema.safeParse({ email, password, confirmPassword, fullName });
    if (!parsed.success) return collect(parsed.error.issues);
    setBusy(true);
    // The role travels as signup metadata. The database trigger assigns it and
    // only accepts the two community roles, so nobody can sign up as admin.
    rememberRedirect(redirect);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password,
      options: {
        data: { full_name: parsed.data.fullName, role: intent },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setBusy(false);
    if (error) {
      setFormError(errorMessage(error));
      return;
    }
    setMode(intent);
    if (data.session) {
      // Email confirmation is off for this project: they're signed in already.
      navigate(redirect, { replace: true });
    } else {
      setView("check-email");
    }
  };

  const handleForgot = async () => {
    const parsed = loginSchema.shape.email.safeParse(email);
    if (!parsed.success) return setErrors({ email: parsed.error.issues[0].message });
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) return setFormError(errorMessage(error));
    setNotice("If an account exists for that email, a reset link is on its way.");
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    if (view === "login") void handleLogin();
    else if (view === "signup") void handleSignup();
    else if (view === "forgot") void handleForgot();
  };

  const titles: Record<View, { title: string; sub: string }> = {
    login: { title: "Welcome back", sub: "Log in to post requests, offer help and chat with neighbours." },
    signup: { title: "Join your neighbourhood", sub: "Free to join. Start with 10 welcome credits." },
    forgot: { title: "Reset your password", sub: "We'll email you a link to choose a new one." },
    "check-email": { title: "Check your email", sub: "" },
  };

  const panel: Record<View, { photo: PhotoSlug; line: ReactNode; focus?: string }> = {
    login: { photo: "neighbour-visit", focus: "30% 35%", line: <>Welcome back to the <em>neighbourhood.</em></> },
    signup: { photo: "garden-friends", line: <>Good neighbours make life <em>easier.</em></> },
    forgot: { photo: "neighbour-visit", focus: "30% 35%", line: <>Let's get you back <em>in.</em></> },
    "check-email": { photo: "garden-friends", line: <>Almost there. <em>Check your inbox.</em></> },
  };

  return (
    <AuthFrame
      photo={panel[view].photo}
      focus={panel[view].focus}
      line={panel[view].line}
      points={[
        "Ask for a hand with everyday tasks",
        "Share what you know and earn credits",
        "Credits held safely until the job is done",
      ]}
      topAction={
        <Button asChild variant="quiet" size="sm">
          <Link to="/jobs">Continue exploring</Link>
        </Button>
      }
    >
      {view === "check-email" ? (
        <div className="animate-fade-up text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-lavender text-plum">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-6 font-serif text-[34px] leading-tight text-ink">Check your email</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-mist">
            We sent a confirmation link to <span className="font-medium text-ink">{email}</span>. Open it on this device
            and we'll bring you right back to where you were.
          </p>
          <Button variant="outline" className="mt-8" onClick={() => switchView("login")}>Back to log in</Button>
        </div>
      ) : (
        <div className="animate-fade-up">
          <h1 className="font-serif text-[34px] leading-[1.1] tracking-[-0.01em] text-ink sm:text-[40px]">{titles[view].title}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-mist">{titles[view].sub}</p>

          {(view === "login" || view === "signup") && (
            <div className="mt-8 grid grid-cols-2 rounded-full border border-line bg-white p-1 shadow-soft" role="tablist" aria-label="Log in or sign up">
              {(["login", "signup"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => switchView(v)}
                  className={cn(
                    "rounded-full py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
                    view === v ? "bg-plum font-medium text-white shadow-soft" : "text-mist hover:text-ink",
                  )}
                >
                  {v === "login" ? "Log in" : "Create account"}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
            {view === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Your name</Label>
                <Input id="fullName" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} aria-invalid={!!errors.fullName} aria-describedby="fullName-error" placeholder="As your neighbours know you" />
                <FieldError id="fullName-error" message={errors.fullName} />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} aria-describedby="email-error" placeholder="you@example.com" />
              <FieldError id="email-error" message={errors.email} />
            </div>

            {view !== "forgot" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  {view === "login" && (
                    <button type="button" onClick={() => switchView("forgot")} className="text-xs text-mist hover:text-plum">
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={view === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={!!errors.password}
                    aria-describedby="password-error"
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-mist hover:bg-lavender hover:text-plum"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <FieldError id="password-error" message={errors.password} />
              </div>
            )}

            {view === "signup" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
                  <Input id="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} aria-invalid={!!errors.confirmPassword} aria-describedby="confirm-error" />
                  <FieldError id="confirm-error" message={errors.confirmPassword} />
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-ink">Mostly, I'd like to…</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { value: "help_seeker", label: "Get help", icon: Search },
                      { value: "helper", label: "Help others", icon: HandHeart },
                    ] as const).map((o) => (
                      <label
                        key={o.value}
                        className={cn(
                          "flex cursor-pointer items-center gap-2.5 rounded-xl border bg-white p-3.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-dusty",
                          intent === o.value ? "border-plum bg-lavender/60 font-medium text-plum" : "border-line text-ink hover:border-lilac",
                        )}
                      >
                        <input type="radio" name="intent" value={o.value} checked={intent === o.value} onChange={() => setIntent(o.value)} className="sr-only" />
                        <o.icon className="h-4 w-4" aria-hidden="true" />
                        {o.label}
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-mist">You can do both, and switch any time.</p>
                </fieldset>
              </>
            )}

            {formError && <p role="alert" className="rounded-lg bg-wine/10 px-3 py-2 text-sm text-wine">{formError}</p>}
            {notice && <p role="status" className="rounded-lg bg-lavender px-3 py-2 text-sm text-plum">{notice}</p>}

            <Button type="submit" size="lg" className="h-12 w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {view === "login" ? "Log in" : view === "signup" ? "Create account" : "Send reset link"}
            </Button>

            {view === "forgot" && (
              <button type="button" onClick={() => switchView("login")} className="w-full text-center text-sm text-mist hover:text-plum">
                Back to log in
              </button>
            )}
          </form>

          {view === "signup" && (
            <p className="mt-6 text-center text-xs leading-relaxed text-mist">
              By creating an account you agree to the{" "}
              <Link to="/terms" className="text-plum underline decoration-lilac underline-offset-4 hover:decoration-plum">Terms</Link> and confirm you've read the{" "}
              <Link to="/privacy" className="text-plum underline decoration-lilac underline-offset-4 hover:decoration-plum">Privacy</Link> page. You must be 18 or over.
            </p>
          )}
        </div>
      )}
    </AuthFrame>
  );
}
