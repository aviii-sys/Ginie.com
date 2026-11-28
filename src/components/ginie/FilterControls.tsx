import type { ReactNode } from "react";
import { LocateFixed, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FilterField({ label, htmlFor, children, className }: { label: string; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/75">
        {label}
      </Label>
      {children}
    </div>
  );
}

interface Option {
  value: string;
  label: string;
}

export function FilterSelect({
  id,
  value,
  onChange,
  options,
  label,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  label: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        id={id}
        aria-label={label}
        className="h-11 rounded-xl border-line bg-white text-ink transition-colors hover:border-lilac data-[state=open]:border-lilac"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-2xl border-line p-1 shadow-raised">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="rounded-lg">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const RADIUS_OPTIONS: Option[] = [
  { value: "off", label: "Anywhere" },
  { value: "2", label: "Within ~2 km" },
  { value: "5", label: "Within ~5 km" },
  { value: "10", label: "Within ~10 km" },
  { value: "25", label: "Within ~25 km" },
];

/** "Near me" control: asks for location only when chosen, and explains the rounding. */
export function NearMeControl({
  radius,
  onRadiusChange,
  status,
  onLocate,
}: {
  radius: string;
  onRadiusChange: (value: string) => void;
  status: "idle" | "locating" | "ready" | "denied" | "unsupported";
  onLocate: () => void;
}) {
  const active = radius !== "off";
  return (
    <div className="space-y-2">
      <FilterSelect
        id="near"
        label="Distance"
        value={radius}
        options={RADIUS_OPTIONS}
        onChange={(value) => {
          onRadiusChange(value);
          if (value !== "off" && status !== "ready") onLocate();
        }}
      />
      {active && status === "locating" && <p className="text-xs text-mist">Finding your approximate area…</p>}
      {active && status === "denied" && (
        <p className="text-xs text-wine">
          Location is blocked in your browser. <button type="button" className="underline" onClick={onLocate}>Try again</button>
        </p>
      )}
      {active && status === "unsupported" && <p className="text-xs text-wine">Your browser can't share a location.</p>}
      {active && status === "ready" && (
        <p className="inline-flex items-center gap-1 text-xs text-mist">
          <LocateFixed className="h-3 w-3 text-dusty" aria-hidden="true" /> Using your area, rounded to ~1 km
        </p>
      )}
    </div>
  );
}

export function ClearFiltersButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="quiet" size="sm" onClick={onClick} className="px-2">
      <X /> Clear filters
    </Button>
  );
}
