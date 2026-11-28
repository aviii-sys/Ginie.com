import { Sparkles } from "lucide-react";
import { findCategory, SERVICE_CATEGORIES } from "@/lib/categories";
import { categoryLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * A designed composition for a job that has no photos of its own: a tonal
 * field, ripples spreading from a point (help travelling outward through a
 * neighbourhood) and the category's mark. It is deliberately graphic, so it
 * can never be mistaken for a photo of the job.
 */

const TONES = [
  { field: "bg-[linear-gradient(135deg,#EAE3F3_0%,#D5C8E5_100%)]", ink: "text-plum", ring: "text-plum/[0.13]", chip: "bg-white/80 text-plum" },
  { field: "bg-[linear-gradient(135deg,#493568_0%,#302442_100%)]", ink: "text-lilac", ring: "text-lilac/[0.16]", chip: "bg-white/15 text-white" },
  { field: "bg-[linear-gradient(200deg,#D5C8E5_0%,#EAE3F3_100%)]", ink: "text-plum/70", ring: "text-plum/[0.14]", chip: "bg-white text-plum" },
  { field: "bg-[linear-gradient(135deg,#D5C8E5_0%,#8B78A8_100%)]", ink: "text-white", ring: "text-white/[0.22]", chip: "bg-white/85 text-plum" },
  { field: "bg-[linear-gradient(140deg,#746A7D_0%,#493568_100%)]", ink: "text-lavender", ring: "text-lavender/[0.16]", chip: "bg-white/15 text-white" },
] as const;

function toneFor(category: string) {
  const found = findCategory(category);
  const index = found ? SERVICE_CATEGORIES.indexOf(found) : 0;
  return { tone: TONES[index % TONES.length], found };
}

interface CategoryArtProps {
  category: string;
  className?: string;
  /** Show the category name in a chip (off when the card shows it elsewhere). */
  label?: boolean;
  /** Bigger mark for feature layouts. */
  size?: "md" | "lg";
}

export default function CategoryArt({ category, className, label = true, size = "md" }: CategoryArtProps) {
  const { tone, found } = toneFor(category);
  const Icon = found?.icon ?? Sparkles;
  const name = categoryLabel(category) || found?.label || "Something else";

  return (
    <div className={cn("relative isolate overflow-hidden", tone.field, className)} aria-hidden="true">
      <svg className={cn("absolute -right-[18%] -top-[30%] h-[160%] w-auto", tone.ring)} viewBox="0 0 400 400" fill="none">
        {[40, 80, 120, 160, 200].map((r) => (
          <circle key={r} cx="200" cy="200" r={r} stroke="currentColor" strokeWidth="1.25" />
        ))}
        <circle cx="200" cy="200" r="6" fill="currentColor" />
      </svg>
      <Icon
        className={cn(
          "absolute -bottom-[14%] right-[6%] -rotate-[8deg] transition-transform duration-700 ease-out group-hover:-rotate-[4deg] group-hover:scale-105 motion-reduce:transform-none",
          tone.ink,
          size === "lg" ? "h-[78%] w-auto" : "h-[70%] w-auto",
        )}
        strokeWidth={1}
      />
      {label && (
        <span className={cn("absolute left-4 top-4 inline-flex max-w-[70%] items-center gap-1.5 truncate rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur", tone.chip)}>
          <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span className="truncate">{name}</span>
        </span>
      )}
    </div>
  );
}
