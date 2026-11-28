import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Check, Loader2, Search } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState } from "@/components/ginie/States";
import { Skeleton } from "@/components/ui/skeleton";
import UserAvatar from "@/components/ginie/UserAvatar";
import { errorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

/** White surface that holds a table or a list. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("overflow-hidden rounded-[20px] border border-line bg-white shadow-soft", className)}>{children}</div>;
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <TableHead className={cn("h-10 border-b border-line bg-canvas text-[11px] font-semibold uppercase tracking-[0.12em] text-mist", className)}>
      {children}
    </TableHead>
  );
}

export function Tr({ children, className }: { children: ReactNode; className?: string }) {
  return <TableRow className={cn("border-line hover:bg-canvas/60", className)}>{children}</TableRow>;
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <TableCell className={cn("px-4 py-3 align-middle", className)}>{children}</TableCell>;
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dusty" aria-hidden="true" />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-full bg-white pl-10"
      />
    </div>
  );
}

export interface FilterOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** A compact segmented control. Scrolls sideways on small screens. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: FilterOption<NoInfer<T>>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <div role="radiogroup" aria-label={label} className="flex w-max gap-1.5">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
                active ? "border-plum bg-plum text-white" : "border-line bg-white text-mist hover:border-lilac hover:text-ink",
              )}
            >
              {option.label}
              {typeof option.count === "number" && (
                <span className={cn("tabular-nums text-xs", active ? "text-white/80" : "text-mist")}>{option.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">{children}</div>;
}

export function MemberCell({
  name,
  avatarUrl,
  sub,
  badge,
}: {
  name: string;
  avatarUrl?: string | null;
  sub?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <UserAvatar src={avatarUrl} name={name} size="sm" />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-medium text-ink">{name}</span>
          {badge}
        </div>
        {sub && <div className="truncate text-xs text-mist">{sub}</div>}
      </div>
    </div>
  );
}

export function Pill({ children, tone = "plum" }: { children: ReactNode; tone?: "plum" | "soft" | "quiet" | "wine" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        tone === "plum" && "bg-lavender text-plum",
        tone === "soft" && "bg-lilac/60 text-plum-deep",
        tone === "quiet" && "border border-line bg-white text-mist",
        tone === "wine" && "bg-wine/10 text-wine",
      )}
    >
      {children}
    </span>
  );
}

export function EscrowStatus({ status }: { status: string }) {
  if (status === "held") return <Pill tone="plum">Held</Pill>;
  if (status === "released") return <Pill tone="quiet"><Check className="h-3 w-3" aria-hidden="true" />Released</Pill>;
  if (status === "refunded") return <Pill tone="soft">Refunded</Pill>;
  return <Pill tone="quiet">{status}</Pill>;
}

interface ListStateProps {
  isLoading: boolean;
  error: unknown;
  isEmpty: boolean;
  onRetry: () => void;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription?: string;
  children: ReactNode;
}

/** Uniform loading / error / empty handling for every admin list. */
export function ListState({
  isLoading,
  error,
  isEmpty,
  onRetry,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  children,
}: ListStateProps) {
  if (isLoading) {
    return (
      <Panel className="p-4">
        <div className="space-y-3" role="status" aria-label="Loading">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-8 w-8 rounded-full" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
            </div>
          ))}
        </div>
      </Panel>
    );
  }
  if (error) return <ErrorState message={errorMessage(error)} onRetry={onRetry} />;
  if (isEmpty) return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />;
  return <>{children}</>;
}

interface ConfirmActionProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  tone?: "default" | "danger";
  confirmDisabled?: boolean;
  /** Extra fields, e.g. a reason box. */
  children?: ReactNode;
  /** Throw to keep the dialog open; the error is shown inside it. */
  onConfirm: () => Promise<void>;
}

/**
 * Confirmation step for every admin action. Stays open while the request runs
 * and shows the database's own message if it refuses.
 */
export function ConfirmAction({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  tone = "default",
  confirmDisabled,
  children,
  onConfirm,
}: ConfirmActionProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenChange = (next: boolean) => {
    if (pending) return;
    if (!next) setError(null);
    onOpenChange(next);
  };

  const run = async () => {
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="font-display text-xl text-ink">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-[15px] leading-relaxed text-mist">{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {error && (
          <p role="alert" className="rounded-lg bg-wine/10 px-3 py-2 text-sm text-wine">
            {error}
          </p>
        )}
        <AlertDialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={pending}>
            Keep as is
          </Button>
          <Button
            variant={tone === "danger" ? "destructive" : "default"}
            onClick={run}
            disabled={pending || confirmDisabled}
          >
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
