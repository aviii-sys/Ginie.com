import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { BadgeCheck, Clock, ImageUp, Loader2, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useVerificationStatus } from "@/hooks/useVerificationStatus";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { submitVerification } from "@/lib/api/actions";
import { errorMessage } from "@/lib/api/errors";
import { uploadAadhaarImage, assertImage } from "@/lib/storage";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

// Verhoeff checksum, which every Aadhaar number carries in its last digit.
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

function isValidAadhaar(digits: string): boolean {
  if (!/^[2-9]\d{11}$/.test(digits)) return false;
  let c = 0;
  [...digits].reverse().forEach((ch, i) => {
    c = D[c][P[i % 8][Number(ch)]];
  });
  return c === 0;
}

/** Shows the number in groups of four as it is typed. */
function formatAadhaarInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 12).replace(/(\d{4})(?=\d)/g, "$1 ");
}

function FilePicker({
  id,
  label,
  file,
  onChange,
}: {
  id: string;
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const handle = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0] ?? null;
    if (next) {
      try {
        assertImage(next);
      } catch (err) {
        toast.error(errorMessage(err));
        e.target.value = "";
        return;
      }
    }
    onChange(next);
  };

  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <label
        htmlFor={id}
        className={cn(
          "flex min-h-[96px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-colors",
          "focus-within:ring-2 focus-within:ring-dusty",
          file ? "border-dusty bg-lavender/50 text-plum" : "border-lilac bg-white text-mist hover:border-dusty hover:text-plum",
        )}
      >
        <ImageUp className="h-5 w-5" aria-hidden="true" />
        <span className="max-w-full truncate text-sm">{file ? file.name : "Choose an image"}</span>
        <span className="text-xs text-mist">JPG or PNG, up to 5 MB</span>
        <input id={id} type="file" accept="image/*" onChange={handle} className="sr-only" />
      </label>
    </div>
  );
}

function StatusPanel({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: "plum" | "lavender" | "wine" | "plain";
  icon: typeof ShieldCheck;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex gap-3.5 rounded-xl border p-4",
        tone === "plum" && "border-lilac bg-lavender/60",
        tone === "lavender" && "border-line bg-lavender/40",
        tone === "wine" && "border-wine/20 bg-wine/5",
        tone === "plain" && "border-line bg-canvas",
      )}
    >
      <div
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
          tone === "wine" ? "bg-wine/10 text-wine" : "bg-white text-plum",
        )}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className={cn("font-semibold", tone === "wine" ? "text-wine" : "text-ink")}>{title}</p>
        <div className="mt-0.5 text-sm leading-relaxed text-mist">{children}</div>
      </div>
    </div>
  );
}

export default function VerificationSection() {
  const { user } = useAuth();
  const { status, notes, maskedNumber, updatedAt, loading, refetch } = useVerificationStatus(user?.id);

  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [numberError, setNumberError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const digits = number.replace(/\D/g, "");
    if (!isValidAadhaar(digits)) {
      setNumberError("Please check the number. An Aadhaar number has 12 digits.");
      return;
    }
    setNumberError("");
    if (name.trim().length < 2) {
      toast.error("Please enter your name as it appears on the card.");
      return;
    }
    if (!front || !back) {
      toast.error("Please add photos of both sides of the card.");
      return;
    }

    setSubmitting(true);
    try {
      const frontPath = await uploadAadhaarImage(user.id, front, "front");
      const backPath = await uploadAadhaarImage(user.id, back, "back");
      // Only the last four digits are sent to the server.
      await submitVerification({
        _aadhaar_name: name.trim(),
        _aadhaar_last4: digits.slice(-4),
        _front_path: frontPath,
        _back_path: backPath,
      });
      toast.success("Submitted. We'll review your documents soon.");
      setName("");
      setNumber("");
      setFront(null);
      setBack(null);
      await refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-[22px] border border-line bg-white p-5 shadow-soft sm:p-7" aria-labelledby="verification-heading">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lavender text-plum">
          <BadgeCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 id="verification-heading" className="text-lg font-semibold">Identity verification</h2>
          <p className="mt-0.5 text-sm text-mist">
            Optional. Verified members get a badge that helps neighbours trust them.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-mist" role="status">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking your status
          </div>
        ) : (
          <>
            {status === "approved" && (
              <StatusPanel tone="plum" icon={ShieldCheck} title="Your identity is verified">
                Your verified badge now shows on your profile and your offers.
                {maskedNumber && <span className="mt-1 block text-xs">Aadhaar {maskedNumber}</span>}
              </StatusPanel>
            )}

            {status === "pending" && (
              <StatusPanel tone="lavender" icon={Clock} title="We're reviewing your documents">
                Submitted {updatedAt ? `on ${formatDate(updatedAt)}` : "recently"}. An admin will check them soon, and your
                status will update here.
              </StatusPanel>
            )}

            {status === "rejected" && (
              <StatusPanel tone="wine" icon={ShieldAlert} title="We couldn't verify your documents">
                {notes ? (
                  <>
                    <span className="font-medium text-ink">Note from the reviewer:</span> {notes}
                  </>
                ) : (
                  "The photos may have been unclear or the details didn't match."
                )}{" "}
                You can submit again below.
              </StatusPanel>
            )}

            {(status === "none" || status === "rejected") && (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="aadhaar-name">Name on the card</Label>
                    <Input
                      id="aadhaar-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="As printed on your Aadhaar"
                      maxLength={100}
                      autoComplete="name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aadhaar-number">Aadhaar number</Label>
                    <Input
                      id="aadhaar-number"
                      value={number}
                      onChange={(e) => {
                        setNumber(formatAadhaarInput(e.target.value));
                        setNumberError("");
                      }}
                      placeholder="1234 5678 9012"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-invalid={numberError ? true : undefined}
                      aria-describedby="aadhaar-number-help"
                    />
                    <p id="aadhaar-number-help" className={cn("text-xs", numberError ? "text-wine" : "text-mist")}>
                      {numberError || "We check it on your device and keep only the last four digits."}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FilePicker id="aadhaar-front" label="Front of the card" file={front} onChange={setFront} />
                  <FilePicker id="aadhaar-back" label="Back of the card" file={back} onChange={setBack} />
                </div>

                <div className="flex gap-2.5 rounded-xl bg-canvas p-3.5 text-xs leading-relaxed text-mist">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
                  <p>
                    Your card photos are stored privately. Only the Ginie admins reviewing your request can open them, through a
                    link that expires after 5 minutes. They are never shown to other members. We store only the last four digits
                    of your Aadhaar number.
                  </p>
                </div>

                <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                  {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
                  {status === "rejected" ? "Submit again" : "Submit for verification"}
                </Button>
              </form>
            )}
          </>
        )}
      </div>
    </section>
  );
}
