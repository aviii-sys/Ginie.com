import { Check, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { categoryLabel } from "@/lib/format";

/** A community-credit token: a circle with a small spark. Deliberately not a coin. */
export function CreditGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", className)}>
      <circle cx="8" cy="8" r="6.6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 4.6 8.95 7.05 11.4 8 8.95 8.95 8 11.4 7.05 8.95 4.6 8 7.05 7.05Z" fill="currentColor" />
    </svg>
  );
}

export function CreditBadge({
  amount,
  size = "md",
  className,
}: {
  amount: number | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const value = Number(amount ?? 0);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-lavender font-semibold tabular-nums text-plum",
        size === "sm" && "px-2 py-0.5 text-xs",
        size === "md" && "px-2.5 py-1 text-sm",
        size === "lg" && "px-3.5 py-1.5 text-base",
        className,
      )}
      aria-label={`${value} ${value === 1 ? "credit" : "credits"}`}
    >
      <CreditGlyph className={size === "lg" ? "h-4 w-4" : undefined} />
      {value}
      <span className="font-normal text-plum">{value === 1 ? "credit" : "credits"}</span>
    </span>
  );
}

const STATUS: Record<string, { label: string; className: string }> = {
  open: { label: "Open", className: "bg-lavender text-plum" },
  in_progress: { label: "In progress", className: "bg-lilac/60 text-plum-deep" },
  completed: { label: "Completed", className: "border border-line bg-white text-mist" },
  cancelled: { label: "Cancelled", className: "bg-wine/10 text-wine" },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = STATUS[status] ?? { label: status.replace("_", " "), className: "bg-lavender text-plum" };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", s.className, className)}>
      {status === "completed" && <Check className="h-3 w-3" aria-hidden="true" />}
      {status === "in_progress" && <span className="h-1.5 w-1.5 rounded-full bg-plum" aria-hidden="true" />}
      {s.label}
    </span>
  );
}

export function CategoryChip({ category, className }: { category: string; className?: string }) {
  return (
    <span className={cn("inline-flex max-w-full items-center truncate rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-medium text-mist", className)}>
      {categoryLabel(category)}
    </span>
  );
}

export function UrgencyTag({ urgency }: { urgency: string }) {
  if (urgency !== "urgent" && urgency !== "high") return null;
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", urgency === "urgent" ? "bg-wine/10 text-wine" : "bg-lilac/50 text-plum")}>
      {urgency === "urgent" ? "Urgent" : "Soon"}
    </span>
  );
}

export function RatingInline({
  rating,
  count,
  className,
}: {
  rating: number | null | undefined;
  count?: number | null;
  className?: string;
}) {
  const r = Number(rating ?? 0);
  const isNew = !r || count === 0;
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm text-mist", className)}>
      <Star className={cn("h-3.5 w-3.5", isNew ? "text-lilac" : "fill-plum text-plum")} aria-hidden="true" />
      {isNew ? (
        <span>New</span>
      ) : (
        <>
          <span className="font-medium text-ink">{r.toFixed(1)}</span>
          {typeof count === "number" && <span>({count})</span>}
        </>
      )}
    </span>
  );
}
