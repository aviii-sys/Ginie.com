import { BadgeCheck } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface VerifiedBadgeProps {
  size?: "sm" | "md";
}

export default function VerifiedBadge({ size = "sm" }: VerifiedBadgeProps) {
  const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex items-center gap-0.5 text-primary">
          <BadgeCheck className={`${iconSize} fill-primary text-primary-foreground`} />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <p className="text-xs">Aadhaar Verified Helper</p>
      </TooltipContent>
    </Tooltip>
  );
}
