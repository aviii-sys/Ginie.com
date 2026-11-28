/**
 * Building blocks shared by the discovery pages (Explore jobs, Find helpers):
 * the search pill, the category rail, the list/map switch, skeletons, an
 * editorial empty state and pagination.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, List, Map as MapIcon, Search } from "lucide-react";
import Photo, { PhotoCredit } from "@/components/ginie/Photo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ServiceCategory } from "@/lib/categories";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Search pill
// ---------------------------------------------------------------------------

interface PillField {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: "search" | "text";
}

/** A wide, rounded search surface with one or two labelled fields. */
export function SearchPill({ fields, className }: { fields: PillField[]; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-[22px] border border-line bg-white p-1.5 shadow-soft transition-shadow focus-within:shadow-card sm:flex-row sm:items-center sm:rounded-full",
        className,
      )}
    >
      {fields.map((field, i) => (
        <div key={field.id} className={cn("flex min-w-0 items-center sm:contents")}>
          {i > 0 && <span className="mx-1 hidden h-8 w-px shrink-0 bg-line sm:block" aria-hidden="true" />}
          <label
            htmlFor={field.id}
            className={cn(
              "flex min-w-0 flex-1 cursor-text items-center gap-3 rounded-2xl px-4 py-2 transition-colors focus-within:bg-canvas sm:rounded-full sm:px-5",
              i === 0 && "sm:flex-[1.4]",
            )}
          >
            {i === 0 && <Search className="h-[18px] w-[18px] shrink-0 text-plum" aria-hidden="true" />}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink">{field.label}</span>
              <input
                id={field.id}
                type={field.type ?? "text"}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                placeholder={field.placeholder}
                aria-label={field.label}
                maxLength={60}
                className="w-full min-w-0 bg-transparent text-[15px] text-ink placeholder:text-mist focus:outline-none [&::-webkit-search-cancel-button]:cursor-pointer"
              />
            </span>
          </label>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Category rail (photo tiles) and skill chips (icons)
// ---------------------------------------------------------------------------

interface RailOption {
  value: string;
  label: string;
  category?: ServiceCategory;
}

/**
 * Horizontal row of category tiles. The photos illustrate the category only;
 * the label beside each one names it.
 */
export function CategoryRail({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: RailOption[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <div role="group" aria-label={label} className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 pt-1 sm:-mx-6 sm:scroll-px-6 sm:px-6">
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className="group w-[104px] shrink-0 snap-start text-left focus-visible:outline-none sm:w-[128px]"
            >
              <span
                className={cn(
                  "relative block aspect-[4/3] overflow-hidden rounded-2xl ring-offset-2 ring-offset-canvas transition-shadow duration-200",
                  selected ? "ring-2 ring-plum" : "ring-1 ring-line group-hover:ring-lilac",
                  "group-focus-visible:ring-2 group-focus-visible:ring-dusty",
                )}
              >
                {option.category ? (
                  <Photo slug={option.category.photo} decorative zoom sizes="128px" className="absolute inset-0" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(135deg,#EAE3F3_0%,#D5C8E5_100%)] text-plum">
                    <LayoutGrid className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                )}
                {selected && option.category && <span className="absolute inset-0 bg-plum/20" aria-hidden="true" />}
              </span>
              <span
                className={cn(
                  "mt-2 block truncate text-[13px] leading-tight transition-colors",
                  selected ? "font-semibold text-plum" : "text-ink/80 group-hover:text-ink",
                )}
              >
                {option.label}
              </span>
            </button>
          );
        })}
      </div>
      <div className="pointer-events-none absolute -right-6 top-0 hidden h-full w-16 bg-gradient-to-l from-canvas to-transparent sm:block" aria-hidden="true" />
    </div>
  );
}

/** Compact icon chips, for filters where photos would be out of place. */
export function ChipRail({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { value: string; label: string; icon?: LucideIcon }[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
    <div role="group" aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
      {options.map((option) => {
        const selected = value === option.value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
              selected ? "border-plum bg-plum text-white" : "border-line bg-white text-ink/80 hover:border-lilac hover:text-ink",
            )}
          >
            {Icon && <Icon className={cn("h-4 w-4", selected ? "text-lilac" : "text-dusty")} aria-hidden="true" />}
            {option.label}
          </button>
        );
      })}
    </div>
      <div className="pointer-events-none absolute -right-6 top-0 hidden h-full w-16 bg-gradient-to-l from-canvas to-transparent sm:block" aria-hidden="true" />
    </div>
  );
}

/** A short introduction to the chosen category, shown above filtered results. */
export function CategorySpotlight({ category }: { category: ServiceCategory }) {
  const named = category.key !== "Other";
  return (
    <div className="flex flex-col overflow-hidden rounded-[22px] border border-line bg-white shadow-soft sm:flex-row">
      <div className="relative shrink-0 sm:w-[280px]">
        <Photo slug={category.photo} decorative sizes="(min-width: 640px) 280px, 100vw" className="aspect-[16/8] sm:aspect-auto sm:h-full" />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-2 p-6 sm:p-7">
        <p className="eyebrow inline-flex items-center gap-2">
          <category.icon className="h-4 w-4" aria-hidden="true" /> Category
        </p>
        <h2 className="display-3">{category.label}</h2>
        <p className="max-w-2xl text-pretty text-[15px] leading-relaxed text-mist">{category.intro}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          {named ? (
            <Link
              to={`/services/${encodeURIComponent(category.key)}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-plum underline-offset-4 hover:underline"
            >
              Kinds of help and fair rewards <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
          <PhotoCredit slug={category.photo} className="text-mist" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// List / map switch
// ---------------------------------------------------------------------------

export function ViewToggle({ value, onChange }: { value: "list" | "map"; onChange: (value: "list" | "map") => void }) {
  const item =
    "h-9 gap-1.5 rounded-full px-3.5 text-sm text-mist hover:bg-transparent hover:text-ink data-[state=on]:bg-plum data-[state=on]:text-white";
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as "list" | "map")}
      className="shrink-0 rounded-full border border-line bg-white p-1 shadow-soft"
      aria-label="View"
    >
      <ToggleGroupItem value="list" aria-label="List view" className={item}>
        <List className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">List</span>
      </ToggleGroupItem>
      <ToggleGroupItem value="map" aria-label="Map view" className={item}>
        <MapIcon className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Map</span>
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

// ---------------------------------------------------------------------------
// Loading, empty and paging
// ---------------------------------------------------------------------------

export function JobGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading jobs">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[20px] border border-line bg-white">
          <Skeleton className="aspect-[16/9] rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HelperGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading helpers">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[22px] border border-line bg-white">
          <Skeleton className="h-24 rounded-none" />
          <div className="space-y-3 p-6 pt-0">
            <Skeleton className="-mt-8 h-16 w-16 rounded-full ring-4 ring-white" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DiscoveryEmpty({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="relative isolate overflow-hidden rounded-[28px] border border-line bg-white px-6 py-14 text-center shadow-soft sm:px-12 sm:py-20">
      <svg
        className="absolute left-1/2 top-1/2 -z-10 h-[150%] w-auto -translate-x-1/2 -translate-y-1/2 text-lilac/50"
        viewBox="0 0 400 400"
        fill="none"
        aria-hidden="true"
      >
        {[50, 95, 140, 185].map((r) => (
          <circle key={r} cx="200" cy="200" r={r} stroke="currentColor" strokeWidth="1" />
        ))}
      </svg>
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lavender text-plum">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="display-3 mx-auto mt-5 max-w-md text-balance">{title}</h2>
      {description && <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-mist">{description}</p>}
      {action && <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">{action}</div>}
    </div>
  );
}

export function Pagination({ page, pageCount, onPage }: { page: number; pageCount: number; onPage: (page: number) => void }) {
  return (
    <nav className="mt-12 flex items-center justify-center gap-2 sm:gap-3" aria-label="Pagination">
      <Button variant="outline" className="rounded-full" disabled={page === 0} onClick={() => onPage(page - 1)}>
        <ChevronLeft /> <span className="hidden sm:inline">Previous</span>
        <span className="sr-only sm:hidden">Previous page</span>
      </Button>
      <span className="rounded-full border border-line bg-white px-4 py-2 text-sm tabular-nums text-ink">
        Page {page + 1} <span className="text-mist">of {pageCount}</span>
      </span>
      <Button variant="outline" className="rounded-full" disabled={page + 1 >= pageCount} onClick={() => onPage(page + 1)}>
        <span className="hidden sm:inline">Next</span>
        <span className="sr-only sm:hidden">Next page</span> <ChevronRight />
      </Button>
    </nav>
  );
}
