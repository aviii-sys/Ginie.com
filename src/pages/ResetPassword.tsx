import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KeyRound, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AuthFrame from "@/components/ginie/content/AuthFrame";
import { errorMessage } from "@/lib/api/errors";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function ResetPassword() {
  usePageTitle("Choose a new password");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(() => window.location.hash.includes("type=recovery"));
  const navigate = useNavigate();

  useEffect(() => {
    // Newer Supabase links arrive as ?code=…; the client emits PASSWORD_RECOVERY.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("Passwords don't match.");
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) return setError(errorMessage(updateError));
    toast.success("Password updated. You're signed in.");
    navigate("/dashboard", { replace: true });
  };

  return (
    <AuthFrame photo="planting-hands" line={<>A fresh start, <em>a new password.</em></>}>
      <div className="animate-fade-up">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-lavender text-plum">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </span>
        {ready ? (
          <>
            <h1 className="mt-6 font-serif text-[34px] leading-[1.1] tracking-[-0.01em] text-ink sm:text-[40px]">Choose a new password</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mist">Use at least 8 characters. You'll be signed in straight after.</p>
            <form onSubmit={onSubmit} className="mt-7 space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">New password</Label>
                <Input id="newPassword" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmNew">Confirm password</Label>
                <Input id="confirmNew" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
              {error && <p role="alert" className="rounded-lg bg-wine/10 px-3 py-2 text-sm text-wine">{error}</p>}
              <Button type="submit" size="lg" className="h-12 w-full" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Update password
              </Button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-6 font-serif text-[34px] leading-[1.1] tracking-[-0.01em] text-ink sm:text-[40px]">This reset link isn't valid</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mist">It may have expired or already been used. Request a new one and try again.</p>
            <Button asChild size="lg" variant="outline" className="mt-7">
              <Link to="/auth?mode=forgot">Request a new link</Link>
            </Button>
          </>
        )}
      </div>
    </AuthFrame>
  );
}
