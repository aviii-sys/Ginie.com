import { BadgeCheck } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface VerifiedBadgeProps {
  size?: "sm" | "md";
  /** "light" for dark surfaces. */
  tone?: "default" | "light";
  className?: string;
}

export default function VerifiedBadge({ size = "sm", tone = "default", className }: VerifiedBadgeProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("inline-flex items-center", className)} role="img" tabIndex={0} aria-label="Identity verified">
          <BadgeCheck
            className={cn(size === "sm" ? "h-4 w-4" : "h-5 w-5", tone === "light" ? "fill-white text-plum" : "fill-plum text-white")}
            aria-hidden="true"
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <p className="text-xs">Identity verified by Ginie</p>
      </TooltipContent>
    </Tooltip>
  );
}
