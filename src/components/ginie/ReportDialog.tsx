import { cloneElement, isValidElement, useState, type FormEvent, type MouseEvent, type ReactElement } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { submitReport, type ReportReason, type ReportTarget } from "@/lib/api/actions";
import { errorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

const REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: "spam", label: "Spam", hint: "Advertising, repeated posts or something irrelevant" },
  { value: "scam", label: "Scam or fraud", hint: "Asking for money, payment details or anything suspicious" },
  { value: "inappropriate", label: "Inappropriate or offensive", hint: "Harassment, hate or explicit content" },
  { value: "unsafe", label: "Safety concern", hint: "Something that could put someone at risk" },
  { value: "other", label: "Something else", hint: "Tell us what happened below" },
];

const DETAILS_MAX = 1000;

const TITLES: Record<ReportTarget, string> = {
  job: "Report this job",
  user: "Report this member",
  message: "Report this message",
};

interface ReportDialogProps {
  targetType: ReportTarget;
  targetId: string;
  /** Shown in the dialog so people know what they're reporting (job title, member name, message excerpt). */
  targetLabel: string;
  /** Inline trigger. Guests who click it get the join prompt instead of the dialog. */
  trigger?: ReactElement<{ onClick?: (event: MouseEvent<HTMLElement>) => void }>;
  /** Controlled mode, e.g. when opened from a dropdown menu item. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Lets a member flag a job, a member or a chat message for the Ginie team.
 * The database checks who may report what, stops duplicates and rate-limits.
 */
export default function ReportDialog({ targetType, targetId, targetLabel, trigger, open, onOpenChange }: ReportDialogProps) {
  const requireAuth = useRequireAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;

  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const setOpen = (next: boolean) => {
    if (!next) {
      setReason(null);
      setDetails("");
    }
    if (onOpenChange) onOpenChange(next);
    else setInternalOpen(next);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    setSubmitting(true);
    try {
      await submitReport(targetType, targetId, reason, details.trim());
      toast.success("Thanks. Our team will review this.");
      setOpen(false);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const triggerElement =
    trigger && isValidElement(trigger)
      ? cloneElement(trigger, {
          onClick: (event: MouseEvent<HTMLElement>) => {
            trigger.props.onClick?.(event);
            if (event.defaultPrevented) return;
            if (!requireAuth("generic")) return;
            setOpen(true);
          },
        })
      : null;

  return (
    <>
      {triggerElement}
      <Dialog open={isOpen} onOpenChange={(next) => !submitting && setOpen(next)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-[24px] sm:rounded-[24px]">
          <DialogHeader className="text-left">
            <span className="mb-1 flex h-10 w-10 items-center justify-center rounded-2xl bg-wine/10 text-wine">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <DialogTitle className="text-xl">{TITLES[targetType]}</DialogTitle>
            <DialogDescription className="line-clamp-2 break-words border-l-2 border-lilac pl-3 italic text-mist">
              “{targetLabel}”
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-5">
            <fieldset>
              <legend className="text-sm font-medium text-ink">Why are you reporting this?</legend>
              <div className="mt-2.5 grid gap-2">
                {REASONS.map((r) => (
                  <label
                    key={r.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-dusty",
                      reason === r.value ? "border-plum bg-lavender/40" : "border-line hover:border-lilac",
                    )}
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      value={r.value}
                      checked={reason === r.value}
                      onChange={() => setReason(r.value)}
                      className="mt-1 h-4 w-4 shrink-0 accent-plum"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">{r.label}</span>
                      <span className="block text-xs text-mist">{r.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="report-details">
                  Details <span className="font-normal text-mist">(optional)</span>
                </Label>
                <span className="text-xs tabular-nums text-mist" aria-live="polite">
                  {details.length}/{DETAILS_MAX}
                </span>
              </div>
              <Textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value.slice(0, DETAILS_MAX))}
                maxLength={DETAILS_MAX}
                rows={3}
                placeholder="Anything that helps us understand what happened"
              />
            </div>

            <p className="flex items-start gap-2 rounded-2xl bg-canvas p-3.5 text-xs leading-relaxed text-mist">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-dusty" aria-hidden="true" />
              <span>
                Reports are confidential: the person you report isn't told who reported them. If anyone is in immediate
                danger, call <span className="font-semibold text-ink">112</span>.
              </span>
            </p>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={!reason || submitting}>
                {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
                Send report
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
