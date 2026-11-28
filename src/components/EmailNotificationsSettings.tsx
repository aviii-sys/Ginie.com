import { useState } from "react";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/api/errors";

/** Lets members switch notification emails on or off. In-app notifications always stay on. */
export default function EmailNotificationsSettings() {
  const { profile, user, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const enabled = profile?.email_notifications ?? true;

  const onChange = async (next: boolean) => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ email_notifications: next }).eq("user_id", user.id);
    setSaving(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    await refreshProfile();
    toast.success(next ? "Notification emails are on." : "Notification emails are off.");
  };

  return (
    <section aria-labelledby="email-heading" className="rounded-[22px] border border-line bg-white p-5 shadow-soft sm:p-7">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lavender text-plum">
          <Mail className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="email-heading" className="text-lg font-semibold">Email notifications</h2>
          <p className="mt-1 text-sm leading-relaxed text-mist">
            We email you about new offers, being chosen, messages and job updates, but only if you haven't seen them in
            Ginie within 10 minutes. Sign-in and password emails are always sent.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <Switch id="email-notifications" checked={enabled} disabled={saving || !profile} onCheckedChange={onChange} />
            <Label htmlFor="email-notifications" className="text-sm text-ink">
              {enabled ? "Emails on" : "Emails off"}
            </Label>
          </div>
        </div>
      </div>
    </section>
  );
}
