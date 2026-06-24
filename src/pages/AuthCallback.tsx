import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

export default function AuthCallback() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // Check for error in URL hash (e.g., expired link)
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const errorDescription = hashParams.get("error_description");
        if (errorDescription) {
          setError(errorDescription);
          setTimeout(() => navigate("/"), 3000);
          return;
        }

        // Check for code-based flow (PKCE)
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setError(error.message);
            setTimeout(() => navigate("/"), 3000);
            return;
          }
        }

        // For implicit/hash flow, Supabase client auto-detects tokens in hash
        // Wait for session to be established
        const { data: { session } } = await supabase.auth.getSession();

        if (session) {
          navigate("/mode-select", { replace: true });
        } else {
          // Session might take a moment via onAuthStateChange
          const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (_event, session) => {
              if (session) {
                subscription.unsubscribe();
                navigate("/mode-select", { replace: true });
              }
            }
          );

          // Timeout fallback — redirect to login
          setTimeout(() => {
            subscription.unsubscribe();
            navigate("/", { replace: true });
          }, 5000);
        }
      } catch (err) {
        console.error("Auth callback error:", err);
        setError("Authentication failed. Redirecting to login...");
        setTimeout(() => navigate("/"), 3000);
      }
    };

    handleCallback();
  }, [navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background gap-4">
      {error ? (
        <>
          <p className="text-destructive text-sm">{error}</p>
          <p className="text-muted-foreground text-xs">Redirecting to login...</p>
        </>
      ) : (
        <>
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">Verifying your account...</p>
        </>
      )}
    </div>
  );
}
