import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { GUEST_INTENT_COPY, type GuestIntent } from "@/contexts/GuestActionContext";
import { LogoMark } from "@/components/ginie/Logo";

interface GuestActionDialogProps {
  open: boolean;
  intent: GuestIntent;
  onOpenChange: (open: boolean) => void;
  onChoose: (mode: "signup" | "login") => void;
}

export default function GuestActionDialog({ open, intent, onOpenChange, onChoose }: GuestActionDialogProps) {
  const copy = GUEST_INTENT_COPY[intent];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md gap-0 overflow-hidden rounded-[24px] p-0" data-testid="guest-action-dialog">
        <div className="relative isolate overflow-hidden bg-lavender px-6 pb-6 pt-7 sm:px-8 sm:pt-8">
          <svg className="absolute -right-16 -top-16 -z-10 h-56 w-56 text-lilac" viewBox="0 0 200 200" fill="none" aria-hidden="true">
            {[30, 55, 80].map((r) => (
              <circle key={r} cx="100" cy="100" r={r} stroke="currentColor" strokeWidth="1.5" />
            ))}
          </svg>
          <LogoMark className="mb-5 h-10 w-10" />
          <DialogHeader className="space-y-2 text-left">
            <DialogTitle className="font-serif text-[28px] font-normal leading-tight tracking-[-0.01em]">{copy.title}</DialogTitle>
            <DialogDescription className="text-[15px] leading-relaxed text-ink/75">{copy.body}</DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex flex-col gap-2.5 px-6 pb-6 pt-6 sm:px-8 sm:pb-8">
          <Button size="lg" onClick={() => onChoose("signup")}>
            Create account
          </Button>
          <Button size="lg" variant="outline" onClick={() => onChoose("login")}>
            Log in
          </Button>
          <Button variant="quiet" className="mt-1" onClick={() => onOpenChange(false)}>
            Continue exploring
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
