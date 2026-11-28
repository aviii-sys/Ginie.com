import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Flag, MoreVertical, User } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import type { PublicProfile } from "@/lib/api/public";
import UserAvatar from "@/components/ginie/UserAvatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import ReportDialog from "@/components/ginie/ReportDialog";
import { StatusBadge } from "@/components/ginie/Badges";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Job = Database["public"]["Tables"]["jobs"]["Row"];

interface ChatHeaderProps {
  job: Job;
  other: PublicProfile | null;
  /** Whether the other person posted the job or is helping with it. */
  otherRole: "poster" | "helper";
}

export default function ChatHeader({ job, other, otherRole }: ChatHeaderProps) {
  const name = other?.full_name || (otherRole === "poster" ? "The poster" : "Your helper");
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <header className="flex items-center gap-3 border-b border-line bg-white px-3 py-3 sm:px-5 sm:py-4">
      <Link
        to={`/job/${job.id}`}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-mist transition-colors hover:bg-lavender hover:text-plum focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
        aria-label="Back to job"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </Link>

      <UserAvatar src={other?.avatar_url} name={other?.full_name} size="md" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {other ? (
            <Link to={`/helpers/${other.user_id}`} className="truncate font-semibold text-ink hover:text-plum">
              {name}
            </Link>
          ) : (
            <span className="truncate font-semibold text-ink">{name}</span>
          )}
          {other?.is_verified && <VerifiedBadge />}
        </div>
        <p className="truncate text-xs text-mist">
          <span className="font-medium text-plum">{otherRole === "poster" ? "Posted this job" : "Your helper"}</span>
          <span aria-hidden="true"> · </span>
          <Link to={`/job/${job.id}`} className="hover:text-plum hover:underline">
            {job.title}
          </Link>
        </p>
      </div>

      <StatusBadge status={job.status} className="hidden shrink-0 sm:inline-flex" />

      {other && (
        <>
          {/* Non-modal so opening the report dialog from a menu item doesn't fight the menu's focus trap. */}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-mist transition-colors hover:bg-lavender hover:text-plum focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
              aria-label="Conversation options"
            >
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-xl border-line p-1.5">
              <DropdownMenuItem asChild>
                <Link to={`/helpers/${other.user_id}`}>
                  <User className="mr-2 h-4 w-4" aria-hidden="true" /> View profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setReportOpen(true)} className="text-wine focus:text-wine">
                <Flag className="mr-2 h-4 w-4" aria-hidden="true" /> Report member
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ReportDialog
            targetType="user"
            targetId={other.user_id}
            targetLabel={name}
            open={reportOpen}
            onOpenChange={setReportOpen}
          />
        </>
      )}
    </header>
  );
}
