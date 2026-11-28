import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import AuthFrame from "@/components/ginie/content/AuthFrame";
import { DEFAULT_AFTER_LOGIN, takeRememberedRedirect } from "@/lib/auth-redirect";
import { usePageTitle } from "@/hooks/usePageTitle";

/** Landing page for email confirmation links. Signs the member in and sends them where they were going. */
export default function AuthCallback() {
  usePageTitle("Confirming your account");
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (cancelled) return;
      navigate(takeRememberedRedirect() ?? DEFAULT_AFTER_LOGIN, { replace: true });
    };

    const run = async () => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const linkError = hash.get("error_description") ?? new URLSearchParams(window.location.search).get("error_description");
      if (linkError) {
        setError(linkError);
        return;
      }

      const code = new URLSearchParams(window.location.search).get("code");
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          setError(exchangeError.message);
          return;
        }
      }

      const { data } = await supabase.auth.getSession();
      if (data.session) return finish();

      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session) finish();
      });
      unsubscribe = () => sub.subscription.unsubscribe();
      timer = setTimeout(() => !cancelled && setError("This link has expired or was already used."), 8000);
    };

    run().catch(() => setError("We couldn't confirm your account."));

    return () => {
      cancelled = true;
      unsubscribe?.();
      if (timer) clearTimeout(timer);
    };
  }, [navigate]);

  return (
    <AuthFrame photo="garden-friends" line={<>Good neighbours make life <em>easier.</em></>}>
      <div className="animate-fade-up">
        {error ? (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-wine/10 text-wine">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="mt-6 font-serif text-[34px] leading-[1.1] tracking-[-0.01em] text-ink sm:text-[40px]">We couldn't confirm that link</h1>
            <p role="alert" className="mt-3 text-[15px] leading-relaxed text-wine">{error}</p>
            <Button asChild size="lg" variant="outline" className="mt-7">
              <Link to="/auth?mode=login">Go to log in</Link>
            </Button>
          </>
        ) : (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-lavender text-plum">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            </span>
            <h1 className="mt-6 font-serif text-[34px] leading-[1.1] tracking-[-0.01em] text-ink sm:text-[40px]">Confirming your account</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mist" role="status">
              One moment. We'll take you straight back to where you were.
            </p>
          </>
        )}
      </div>
    </AuthFrame>
  );
}
