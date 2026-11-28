import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Building blocks for signed-in pages. Member pages use designed surfaces
 * (tonal fields, the ripple motif, the credit glyph) rather than library
 * photos, so nothing here could be mistaken for a member or a real job.
 */

/** Ripples spreading from a point: help travelling outward through a neighbourhood. */
export function Ripples({ className, rings = [40, 80, 120, 160, 200] }: { className?: string; rings?: number[] }) {
  return (
    <svg className={cn("pointer-events-none", className)} viewBox="0 0 400 400" fill="none" aria-hidden="true">
      {rings.map((r) => (
        <circle key={r} cx="200" cy="200" r={r} stroke="currentColor" strokeWidth="1.25" />
      ))}
      <circle cx="200" cy="200" r="5" fill="currentColor" />
    </svg>
  );
}

interface MemberHeroProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons or controls under the words. */
  actions?: ReactNode;
  /** Right-hand column on wide screens (a balance, a summary). Stacks below on phones. */
  aside?: ReactNode;
  /** "deep": ink-to-plum field with white text. "soft": lavender field with ink text. */
  tone?: "deep" | "soft";
  className?: string;
}

/** The welcoming header card at the top of a member page. */
export function MemberHero({ eyebrow, title, description, actions, aside, tone = "deep", className }: MemberHeroProps) {
  const deep = tone === "deep";
  return (
    <section
      className={cn(
        "relative isolate overflow-hidden rounded-[28px] p-6 sm:p-9 lg:p-10",
        deep
          ? "bg-plum bg-[linear-gradient(135deg,#493568_0%,#302442_100%)] text-white shadow-photo"
          : "border border-line bg-[linear-gradient(135deg,#FFFFFF_0%,#EAE3F3_100%)] shadow-soft",
        className,
      )}
    >
      <Ripples
        className={cn(
          "absolute -right-24 -top-28 -z-10 h-[460px] w-[460px] sm:-right-16",
          deep ? "text-lilac/[0.14]" : "text-plum/[0.08]",
        )}
      />
      <div className={cn("grid grid-cols-1 gap-8", aside && "lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end")}>
        <div className="min-w-0">
          {eyebrow && (
            <p className={cn("text-xs font-semibold uppercase tracking-[0.16em]", deep ? "text-lilac" : "text-plum")}>{eyebrow}</p>
          )}
          <h1
            className={cn(
              "mt-3 text-balance font-serif text-[34px] font-normal leading-[1.05] tracking-[-0.015em] sm:text-[44px]",
              deep ? "text-white [&_em]:text-lilac" : "text-ink [&_em]:text-plum",
            )}
            style={{ fontVariationSettings: '"opsz" 120' }}
          >
            {title}
          </h1>
          {description && (
            <p className={cn("mt-3 max-w-xl text-pretty text-[15px] leading-relaxed sm:text-base", deep ? "text-white/80" : "text-mist")}>
              {description}
            </p>
          )}
          {actions && <div className="mt-6 flex flex-wrap items-center gap-2.5">{actions}</div>}
        </div>
        {aside && <div className="min-w-0">{aside}</div>}
      </div>
    </section>
  );
}

interface SectionCardProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
  /** Rendered as the section's accessible name when there's no visible title. */
  label?: string;
}

/** A calm white card with an optional icon-led header. */
export function SectionCard({ title, description, icon: Icon, action, children, className, bodyClassName, id, label }: SectionCardProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={title && headingId ? headingId : undefined}
      aria-label={!title ? label : undefined}
      className={cn("rounded-[22px] border border-line bg-white p-5 shadow-soft sm:p-7", className)}
    >
      {(title || action) && (
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lavender text-plum">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h2 id={headingId} className="text-lg font-semibold leading-snug">
                  {title}
                </h2>
              )}
              {description && <p className="mt-0.5 text-sm leading-relaxed text-mist">{description}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn(title || action ? "mt-5" : undefined, bodyClassName)}>{children}</div>
    </section>
  );
}

/** A small figure: label, big tabular number, hint. */
export function Figure({
  label,
  value,
  hint,
  icon: Icon,
  className,
  invert = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon | ((props: { className?: string }) => JSX.Element);
  className?: string;
  invert?: boolean;
}) {
  return (
    <div className={className}>
      <div className={cn("flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em]", invert ? "text-lilac" : "text-mist")}>
        {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
        {label}
      </div>
      <div className={cn("mt-2 font-serif text-[34px] leading-none tabular-nums", invert ? "text-white" : "text-ink")}>{value}</div>
      {hint && <p className={cn("mt-1.5 text-xs", invert ? "text-white/70" : "text-mist")}>{hint}</p>}
    </div>
  );
}
