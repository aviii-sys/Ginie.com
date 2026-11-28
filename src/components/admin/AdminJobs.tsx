import { useState } from "react";
import { Briefcase, Ban, ExternalLink, MoreHorizontal, Trash2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CategoryChip, CreditBadge, StatusBadge } from "@/components/ginie/Badges";
import { adminRemoveJob, cancelJob } from "@/lib/api/actions";
import { credits, formatDate } from "@/lib/format";
import { matches, memberName, useAdminJobs, useAdminRefresh, useHeldByJob, useProfileMap, type AdminJob } from "./adminData";
import { ConfirmAction, FilterChips, ListState, Panel, SearchField, Td, Th, Toolbar, Tr } from "./AdminUi";

type Filter = "all" | "open" | "in_progress" | "completed" | "cancelled";
type Pending = { kind: "cancel" | "remove"; job: AdminJob } | null;

const canCancel = (job: AdminJob) => job.status === "open" || job.status === "in_progress";

export default function AdminJobs() {
  const jobs = useAdminJobs();
  const profiles = useProfileMap();
  const held = useHeldByJob();
  const refresh = useAdminRefresh();

  const [params] = useSearchParams();
  // Reports link here with ?q=<job id> to show one job.
  const [search, setSearch] = useState(() => params.get("q") ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const [pending, setPending] = useState<Pending>(null);
  const [reason, setReason] = useState("");

  const all = jobs.data ?? [];
  const rows = all.filter(
    (j) =>
      (filter === "all" || j.status === filter) &&
      matches(search, j.title, j.category, j.location_text, memberName(profiles.byId, j.poster_id), j.id),
  );
  const count = (status: Filter) => all.filter((j) => j.status === status).length;

  const open = (kind: "cancel" | "remove", job: AdminJob) => {
    setReason("");
    setPending({ kind, job });
  };

  const job = pending?.job;
  const heldAmount = job ? held.byJob.get(job.id) ?? 0 : 0;
  const posterName = job ? memberName(profiles.byId, job.poster_id) : "";
  const helperName = job?.selected_helper_id ? memberName(profiles.byId, job.selected_helper_id) : null;
  const refundSentence =
    heldAmount > 0
      ? `${credits(heldAmount)} held in escrow will be refunded to ${posterName}.`
      : "No credits are held for this job, so nothing will be refunded.";

  const confirm = async () => {
    if (!pending) return;
    if (pending.kind === "cancel") {
      const refunded = await cancelJob(pending.job.id, reason.trim());
      toast.success(`Job cancelled. ${refunded > 0 ? `${credits(refunded)} refunded to ${posterName}.` : "Nothing to refund."}`);
    } else {
      const refunded = await adminRemoveJob(pending.job.id);
      toast.success(`Job removed. ${refunded > 0 ? `${credits(refunded)} refunded to ${posterName}.` : ""}`.trim());
    }
    await refresh();
  };

  const actions = (j: AdminJob) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${j.title}`}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 rounded-xl border-line p-1.5">
        <DropdownMenuItem asChild>
          <Link to={`/job/${j.id}`}>
            <ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />
            View job page
          </Link>
        </DropdownMenuItem>
        {canCancel(j) && (
          <DropdownMenuItem onSelect={() => open("cancel", j)}>
            <Ban className="mr-2 h-4 w-4" aria-hidden="true" />
            Cancel &amp; refund
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => open("remove", j)} className="text-wine focus:bg-wine/10 focus:text-wine">
          <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
          Remove job
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const people = (j: AdminJob) => (
    <>
      <span className="text-ink">{memberName(profiles.byId, j.poster_id)}</span>
      {j.selected_helper_id && (
        <span className="text-mist"> → {memberName(profiles.byId, j.selected_helper_id)}</span>
      )}
    </>
  );

  return (
    <div>
      <Toolbar>
        <FilterChips<Filter>
          label="Filter jobs by status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: all.length },
            { value: "open", label: "Open", count: count("open") },
            { value: "in_progress", label: "In progress", count: count("in_progress") },
            { value: "completed", label: "Completed", count: count("completed") },
            { value: "cancelled", label: "Cancelled", count: count("cancelled") },
          ]}
        />
        <SearchField label="Search jobs" placeholder="Search title, category or poster" value={search} onChange={setSearch} />
      </Toolbar>

      <ListState
        isLoading={jobs.isLoading || profiles.isLoading}
        error={jobs.error ?? profiles.error}
        isEmpty={rows.length === 0}
        onRetry={() => void refresh()}
        emptyIcon={Briefcase}
        emptyTitle={search || filter !== "all" ? "No jobs match" : "No jobs yet"}
        emptyDescription={search || filter !== "all" ? "Try a different search or filter." : undefined}
      >
        <Panel className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="border-line hover:bg-transparent">
                <Th className="pl-4">Job</Th>
                <Th>Poster → helper</Th>
                <Th>Reward</Th>
                <Th className="text-right">Held</Th>
                <Th>Status</Th>
                <Th>Posted</Th>
                <Th className="pr-4 text-right"><span className="sr-only">Actions</span></Th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((j) => (
                <Tr key={j.id}>
                  <Td className="max-w-[300px]">
                    <p className="truncate font-medium text-ink" title={j.title}>{j.title}</p>
                    <CategoryChip category={j.category} className="mt-1" />
                  </Td>
                  <Td className="max-w-[220px] truncate text-sm">{people(j)}</Td>
                  <Td><CreditBadge amount={j.credit_reward} size="sm" /></Td>
                  <Td className="text-right tabular-nums text-mist">{held.byJob.get(j.id) ?? 0}</Td>
                  <Td><StatusBadge status={j.status} /></Td>
                  <Td className="whitespace-nowrap text-mist">{formatDate(j.created_at)}</Td>
                  <Td className="text-right">{actions(j)}</Td>
                </Tr>
              ))}
            </TableBody>
          </Table>
        </Panel>

        <ul className="space-y-3 md:hidden">
          {rows.map((j) => (
            <li key={j.id} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{j.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={j.status} />
                    <CategoryChip category={j.category} />
                  </div>
                </div>
                {actions(j)}
              </div>
              <p className="mt-3 truncate text-sm">{people(j)}</p>
              <div className="mt-3 flex items-center justify-between text-sm text-mist">
                <CreditBadge amount={j.credit_reward} size="sm" />
                <span>{(held.byJob.get(j.id) ?? 0) > 0 ? `${held.byJob.get(j.id)} held` : formatDate(j.created_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      </ListState>

      <ConfirmAction
        open={pending?.kind === "cancel"}
        onOpenChange={(o) => !o && setPending(null)}
        title="Cancel this job and refund?"
        tone="danger"
        confirmLabel="Cancel & refund"
        confirmDisabled={reason.trim().length < 3}
        onConfirm={confirm}
        description={
          <>
            <p>
              <span className="font-medium text-ink">“{job?.title}”</span> will be cancelled and closed to new offers.
              {helperName && ` ${helperName} will no longer be assigned.`}
            </p>
            <p>{refundSentence}</p>
          </>
        }
      >
        <div className="space-y-1.5">
          <Label htmlFor="cancel-reason">Reason (saved in the activity log)</Label>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="e.g. Helper became unavailable; poster asked for a refund"
          />
        </div>
      </ConfirmAction>

      <ConfirmAction
        open={pending?.kind === "remove"}
        onOpenChange={(o) => !o && setPending(null)}
        title="Remove this job permanently?"
        tone="danger"
        confirmLabel="Remove job"
        onConfirm={confirm}
        description={
          <>
            <p>
              <span className="font-medium text-ink">“{job?.title}”</span> will be deleted along with its offers,
              messages and ratings. This can't be undone.
            </p>
            <p>{heldAmount > 0 ? `First, ${refundSentence.charAt(0).toLowerCase()}${refundSentence.slice(1)}` : refundSentence}</p>
          </>
        }
      />
    </div>
  );
}
