import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useVerificationStatus } from "@/hooks/useVerificationStatus";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { BadgeCheck, Upload, Loader2, ShieldAlert, Clock, ShieldCheck, CreditCard, CheckCircle2 } from "lucide-react";

export default function VerificationSection() {
  const { user } = useAuth();
  const { status, loading: statusLoading, refetch } = useVerificationStatus(user?.id);
  const { toast } = useToast();

  const [aadhaarName, setAadhaarName] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const maskAadhaar = (num: string) => {
    const clean = num.replace(/\s/g, "");
    if (clean.length < 4) return "****";
    return "XXXX-XXXX-" + clean.slice(-4);
  };

  const handleSubmit = async () => {
    if (!user) return;
    if (!aadhaarName.trim() || !aadhaarNumber.trim() || !frontFile || !backFile) {
      toast({ title: "Missing fields", description: "Please fill all fields and upload both images.", variant: "destructive" });
      return;
    }

    const clean = aadhaarNumber.replace(/\s/g, "");
    if (clean.length !== 12 || !/^\d+$/.test(clean)) {
      toast({ title: "Invalid Aadhaar", description: "Please enter a valid 12-digit Aadhaar number.", variant: "destructive" });
      return;
    }

    setSubmitting(true);

    const frontPath = `${user.id}/aadhaar-front.${frontFile.name.split(".").pop()}`;
    const { error: frontErr } = await supabase.storage.from("aadhaar-docs").upload(frontPath, frontFile, { upsert: true });
    if (frontErr) {
      toast({ title: "Upload failed", description: frontErr.message, variant: "destructive" });
      setSubmitting(false);
      return;
    }

    const backPath = `${user.id}/aadhaar-back.${backFile.name.split(".").pop()}`;
    const { error: backErr } = await supabase.storage.from("aadhaar-docs").upload(backPath, backFile, { upsert: true });
    if (backErr) {
      toast({ title: "Upload failed", description: backErr.message, variant: "destructive" });
      setSubmitting(false);
      return;
    }

    const { error } = await supabase.from("verifications").upsert({
      user_id: user.id,
      aadhaar_name: aadhaarName.trim(),
      aadhaar_number_masked: maskAadhaar(aadhaarNumber),
      front_image_url: frontPath,
      back_image_url: backPath,
      status: "pending",
    }, { onConflict: "user_id" });

    setSubmitting(false);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Submitted!", description: "Your Aadhaar verification is now under review." });
      refetch();
    }
  };

  if (statusLoading) return null;

  return (
    <div className="rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
          <CreditCard className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-foreground">Aadhaar Verification</h2>
          <p className="text-xs text-muted-foreground">
            Verify your identity to build trust with users. Upload your Aadhaar card for admin review.
          </p>
        </div>
      </div>

      {/* ===== STATUS SECTION ===== */}

      {/* Approved / Verified */}
      {status === "approved" && (
        <div className="flex items-center gap-3 rounded-xl bg-primary/10 border border-primary/20 p-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/20">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="text-base font-semibold text-primary flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> You are Verified!
            </p>
            <p className="text-sm text-muted-foreground">
              Your Aadhaar has been verified by our admin team. A verified badge is now visible on your profile, bids, and map marker.
            </p>
          </div>
        </div>
      )}

      {/* Pending / Under Processing */}
      {status === "pending" && (
        <div className="flex items-center gap-3 rounded-xl bg-accent/10 border border-accent/20 p-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/20">
            <Clock className="h-6 w-6 text-accent animate-pulse" />
          </div>
          <div>
            <p className="text-base font-semibold text-accent">📄 Aadhaar Submitted — Under Processing</p>
            <p className="text-sm text-muted-foreground">
              Your documents have been posted successfully! Our admin team is currently reviewing your Aadhaar card. You'll be notified once verification is complete.
            </p>
          </div>
        </div>
      )}

      {/* Rejected */}
      {status === "rejected" && (
        <div className="flex items-center gap-3 rounded-xl bg-destructive/10 border border-destructive/20 p-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/20">
            <ShieldAlert className="h-6 w-6 text-destructive" />
          </div>
          <div>
            <p className="text-base font-semibold text-destructive">⚠ Verification Rejected</p>
            <p className="text-sm text-muted-foreground">
              Your documents couldn't be verified. Please resubmit with clear, correct Aadhaar images below.
            </p>
          </div>
        </div>
      )}

      {/* Not submitted yet */}
      {status === "none" && (
        <div className="flex items-center gap-3 rounded-xl bg-secondary/50 border border-border p-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <BadgeCheck className="h-6 w-6 text-muted-foreground" />
          </div>
          <div>
            <p className="text-base font-semibold text-foreground">Not Verified Yet</p>
            <p className="text-sm text-muted-foreground">
              Submit your Aadhaar card below to get a verified badge on your profile. It's optional but helps build trust!
            </p>
          </div>
        </div>
      )}

      {/* ===== FORM: show only if not approved and not pending ===== */}
      {(status === "none" || status === "rejected") && (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4">
          <p className="text-sm font-medium text-foreground">Submit Aadhaar for Verification</p>

          <div className="space-y-1.5">
            <Label>Name as per Aadhaar *</Label>
            <Input value={aadhaarName} onChange={e => setAadhaarName(e.target.value)} placeholder="Enter your full name" maxLength={100} />
          </div>

          <div className="space-y-1.5">
            <Label>Aadhaar Number *</Label>
            <Input value={aadhaarNumber} onChange={e => setAadhaarNumber(e.target.value)} placeholder="XXXX XXXX XXXX" maxLength={14} />
            <p className="text-xs text-muted-foreground">Your number will be masked (e.g. XXXX-XXXX-1234) for privacy.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Aadhaar Front *</Label>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border p-4 text-muted-foreground hover:border-primary hover:text-primary transition-colors">
                <Upload className="h-6 w-6 mb-1" />
                <span className="text-xs">{frontFile ? frontFile.name : "Upload front image"}</span>
                <input type="file" accept="image/*" onChange={e => setFrontFile(e.target.files?.[0] || null)} className="hidden" />
              </label>
            </div>
            <div className="space-y-1.5">
              <Label>Aadhaar Back *</Label>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border p-4 text-muted-foreground hover:border-primary hover:text-primary transition-colors">
                <Upload className="h-6 w-6 mb-1" />
                <span className="text-xs">{backFile ? backFile.name : "Upload back image"}</span>
                <input type="file" accept="image/*" onChange={e => setBackFile(e.target.files?.[0] || null)} className="hidden" />
              </label>
            </div>
          </div>

          <Button onClick={handleSubmit} disabled={submitting} className="w-full gradient-primary-bg text-primary-foreground">
            {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BadgeCheck className="mr-2 h-4 w-4" />}
            Post Aadhaar for Verification
          </Button>
        </div>
      )}
    </div>
  );
}
