import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Editorial serif title, for public pages. */
  serif?: boolean;
  className?: string;
}

export default function PageHeader({ eyebrow, title, description, actions, serif = false, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className={cn("text-balance", serif ? "display-2" : "text-[28px] font-semibold leading-tight sm:text-[34px]")}>{title}</h1>
        {description && (
          <p className={cn("max-w-2xl text-pretty leading-relaxed text-mist", serif ? "lede mt-4" : "mt-2 text-[15px]")}>{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
