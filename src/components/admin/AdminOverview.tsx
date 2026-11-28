import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, BadgeCheck, Bug, CheckCircle2, CircleDot, Flag, Lock, Send, Timer, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ginie/States";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  useAdminEscrow,
  useAdminJobs,
  useAdminLogs,
  useAdminReports,
  useAdminVerifications,
  useClientErrorCount,
  useProfileMap,
  memberName,
  type AdminTab,
} from "./adminData";
import { Panel } from "./AdminUi";
import { actionLabel } from "./logLabels";

interface TileProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  hint?: ReactNode;
  onClick?: () => void;
  emphasis?: boolean;
}

function Tile({ label, value, icon: Icon, hint, onClick, emphasis }: TileProps) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <span className="text-sm text-mist">{label}</span>
        <span className={cn("flex h-8 w-8 items-center justify-center rounded-full", emphasis ? "bg-plum text-white" : "bg-lavender text-plum")}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 font-serif text-[34px] leading-none tabular-nums text-ink">{typeof value === "number" ? value.toLocaleString("en-IN") : value}</p>
      {hint && <p className="mt-1 text-xs text-mist">{hint}</p>}
    </>
  );

  const className = cn(
    "rounded-[20px] border bg-white p-5 text-left shadow-soft",
    emphasis ? "border-plum/40 bg-[linear-gradient(160deg,#FFFFFF_0%,#F7F5FA_100%)]" : "border-line",
  );
  if (!onClick) return <div className={className}>{body}</div>;
  return (
    <button type="button" onClick={onClick} className={cn(className, "card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty")}>
      {body}
    </button>
  );
}

export default function AdminOverview({ onNavigate }: { onNavigate: (tab: AdminTab) => void }) {
  const profiles = useProfileMap();
  const jobs = useAdminJobs();
  const escrow = useAdminEscrow();
  const verifications = useAdminVerifications();
  const logs = useAdminLogs(6);
  const reports = useAdminReports();
  // Errors are informational: if this count fails to load, the rest of the overview still shows.
  const errors24h = useClientErrorCount(24);

  const queries = [profiles, jobs, escrow, verifications, reports];
  const isLoading = queries.some((q) => q.isLoading);
  const failed = queries.find((q) => q.error);

  if (failed) {
    return (
      <ErrorState
        message={errorMessage(failed.error)}
        onRetry={() => queries.forEach((q) => void q.refetch())}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" role="status" aria-label="Loading">
        {Array.from({ length: 9 }, (_, i) => (
          <Skeleton key={i} className="h-[120px] rounded-[20px]" />
        ))}
      </div>
    );
  }

  const memberList = profiles.data ?? [];
  const jobList = jobs.data ?? [];
  const escrowList = escrow.data ?? [];
  const suspended = memberList.filter((p) => p.is_deleted).length;
  const countJobs = (status: string) => jobList.filter((j) => j.status === status).length;
  const sumEscrow = (status: string) => escrowList.filter((e) => e.status === status).reduce((s, e) => s + e.amount, 0);
  const pending = (verifications.data ?? []).filter((v) => v.status === "pending").length;
  const openReports = (reports.data ?? []).filter((r) => r.status === "open").length;
  const errorCount = errors24h.isLoading ? "…" : errors24h.error ? "—" : errors24h.data ?? 0;
  const awaitingConfirmation = jobList.filter((j) => j.status === "in_progress" && j.helper_marked_done_at).length;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tile
          label="Members"
          value={memberList.length}
          icon={Users}
          hint={suspended > 0 ? `${suspended} suspended` : "None suspended"}
          onClick={() => onNavigate("members")}
        />
        <Tile label="Open jobs" value={countJobs("open")} icon={CircleDot} onClick={() => onNavigate("jobs")} />
        <Tile
          label="In progress"
          value={countJobs("in_progress")}
          icon={Timer}
          hint={awaitingConfirmation > 0 ? `${awaitingConfirmation} awaiting the poster's confirmation` : undefined}
          onClick={() => onNavigate("jobs")}
        />
        <Tile label="Completed" value={countJobs("completed")} icon={CheckCircle2} onClick={() => onNavigate("jobs")} />
        <Tile
          label="Credits held in escrow"
          value={sumEscrow("held")}
          icon={Lock}
          hint={`${escrowList.filter((e) => e.status === "held").length} active holds`}
          onClick={() => onNavigate("credits")}
        />
        <Tile label="Credits released to helpers" value={sumEscrow("released")} icon={Send} onClick={() => onNavigate("credits")} />
        <Tile
          label="Pending verifications"
          value={pending}
          icon={BadgeCheck}
          emphasis={pending > 0}
          hint={pending > 0 ? "Waiting for review" : "All caught up"}
          onClick={() => onNavigate("verifications")}
        />
        <Tile
          label="Open reports"
          value={openReports}
          icon={Flag}
          emphasis={openReports > 0}
          hint={openReports > 0 ? "Flagged by members" : "Nothing flagged"}
          onClick={() => onNavigate("reports")}
        />
        <Tile
          label="Errors (24 h)"
          value={errorCount}
          icon={Bug}
          hint={errors24h.error ? "Couldn't load the count" : "Reported from browsers"}
          onClick={() => onNavigate("health")}
        />
      </div>

      <section aria-labelledby="recent-activity">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="recent-activity" className="text-lg font-semibold">Recent admin activity</h2>
          <Button variant="link" className="h-auto p-0" onClick={() => onNavigate("activity")}>
            View all <ArrowRight aria-hidden="true" />
          </Button>
        </div>
        <Panel>
          {logs.isLoading ? (
            <div className="space-y-3 p-5" role="status" aria-label="Loading">
              {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-4 w-full" />)}
            </div>
          ) : (logs.data ?? []).length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-mist">No admin actions yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {(logs.data ?? []).map((log) => (
                <li key={log.id} className="flex flex-col gap-0.5 px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
                  <span className="w-44 shrink-0 text-xs tabular-nums text-mist">{formatDateTime(log.created_at)}</span>
                  <span className="text-sm text-ink">
                    <span className="font-medium">{memberName(profiles.byId, log.admin_id)}</span>{" "}
                    <span className="text-mist">{actionLabel(log.action).toLowerCase()}</span>
                  </span>
                  {log.details && <span className="truncate text-sm text-mist sm:ml-auto sm:max-w-[45%]">{log.details}</span>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>
    </div>
  );
}
