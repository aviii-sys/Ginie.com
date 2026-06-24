import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().trim().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const signupSchema = loginSchema.extend({
  fullName: z.string().trim().min(1, "Name is required").max(100),
  confirmPassword: z.string(),
  role: z.enum(["help_seeker", "helper"] as const),
}).refine(d => d.password === d.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type AuthMode = "login" | "signup" | "forgot";

export default function AuthPage() {
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"help_seeker" | "helper">("help_seeker");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogin = async () => {
    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.issues.forEach(i => { fieldErrors[i.path[0] as string] = i.message; });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
    } else {
      navigate("/mode-select");
    }
  };

  const handleSignup = async () => {
    const result = signupSchema.safeParse({ email, password, confirmPassword, fullName, role });
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.issues.forEach(i => { fieldErrors[i.path[0] as string] = i.message; });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setLoading(false);
      toast({ title: "Signup failed", description: error.message, variant: "destructive" });
      return;
    }

    if (data.user) {
      await supabase.from("user_roles").insert({ user_id: data.user.id, role });
    }

    setLoading(false);
    toast({ title: "Check your email!", description: "We've sent a confirmation link to verify your account." });
    setAuthMode("login");
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      setErrors({ email: "Email is required" });
      return;
    }
    setErrors({});
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Email sent", description: "Check your inbox for the reset link." });
      setAuthMode("login");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === "login") handleLogin();
    else if (authMode === "signup") handleSignup();
    else handleForgot();
  };

  return (
    <div className="flex min-h-screen">
      {/* Left side — Hero image */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200&h=900&fit=crop&q=80"
          alt="People collaborating"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-primary/80 via-primary/50 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12">
          <h2 className="text-4xl font-bold text-white mb-3">Get things done<br />with GINIE</h2>
          <p className="text-lg text-white/85">Find skilled helpers or offer your expertise. A trusted marketplace for everyday services.</p>
        </div>
      </div>

      {/* Right side — Form */}
      <div className="flex flex-1 items-center justify-center p-6" style={{ background: "var(--gradient-hero)" }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="glass-card w-full max-w-md rounded-2xl p-8"
        >
          {/* Logo */}
          <div className="mb-8 text-center">
           <div className="mb-3 flex flex-col items-center gap-3">
              <img src="/assets/logo.png" alt="GINIE" className="h-14 w-14 object-contain" />
              <h1 className="brand-name text-4xl">GINIE</h1>
              <p className="text-xs text-muted-foreground tracking-wide">Your wish is our command.</p>
            </div>
            <p className="text-sm text-muted-foreground">
              {authMode === "login" && "Welcome back, make a wish."}
              {authMode === "signup" && "Create your account."}
              {authMode === "forgot" && "Reset your password."}
            </p>
          </div>

          <AnimatePresence mode="wait">
            <motion.form
              key={authMode}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              {authMode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input id="fullName" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name" />
                  {errors.fullName && <p className="text-xs text-destructive">{errors.fullName}</p>}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
                {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
              </div>

              {authMode !== "forgot" && (
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                </div>
              )}

              {authMode === "signup" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <Input id="confirmPassword" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" />
                    {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label>I want to be a...</Label>
                    <div className="grid grid-cols-2 gap-3">
                      {(["help_seeker", "helper"] as const).map(r => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRole(r)}
                          className={`rounded-xl border p-3 text-sm font-medium transition-all ${
                            role === r
                              ? "border-primary bg-primary/5 text-primary shadow-sm"
                              : "border-border bg-secondary/30 text-muted-foreground hover:border-primary/40"
                          }`}
                        >
                          {r === "help_seeker" ? "🙋 Help Seeker" : "🤝 Helper"}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <Button type="submit" className="w-full gradient-primary-bg text-primary-foreground hover:opacity-90" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {authMode === "login" && "Sign In"}
                {authMode === "signup" && "Create Account"}
                {authMode === "forgot" && "Send Reset Link"}
              </Button>
            </motion.form>
          </AnimatePresence>

          <div className="mt-6 space-y-2 text-center text-sm">
            {authMode === "login" && (
              <>
                <button onClick={() => setAuthMode("forgot")} className="block w-full text-muted-foreground hover:text-primary transition-colors">
                  Forgot password?
                </button>
                <p className="text-muted-foreground">
                  Don't have an account?{" "}
                  <button onClick={() => setAuthMode("signup")} className="text-primary hover:underline font-medium">
                    Sign up
                  </button>
                </p>
              </>
            )}
            {(authMode === "signup" || authMode === "forgot") && (
              <p className="text-muted-foreground">
                Back to{" "}
                <button onClick={() => setAuthMode("login")} className="text-primary hover:underline font-medium">
                  Sign in
                </button>
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
