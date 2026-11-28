import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Briefcase, Check, ExternalLink, Flag, MessageSquareText, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { adminResolveReport } from "@/lib/api/actions";
import { formatDateTime, timeAgo } from "@/lib/format";
import {
  matches,
  memberName,
  useAdminRefresh,
  useAdminReports,
  useJobMap,
  useProfileMap,
  type AdminJob,
  type AdminProfile,
  type AdminReport,
} from "./adminData";
import { ConfirmAction, FilterChips, ListState, MemberCell, Panel, Pill, SearchField, Td, Th, Toolbar, Tr } from "./AdminUi";

type Filter = "open" | "resolved" | "dismissed" | "all";
type Pending = { report: AdminReport; status: "resolved" | "dismissed" } | null;

const REASONS: Record<string, string> = {
  spam: "Spam",
  scam: "Scam or fraud",
  inappropriate: "Inappropriate",
  unsafe: "Safety concern",
  other: "Other",
};

const reasonLabel = (reason: string) => REASONS[reason] ?? reason;

/** The member behind the reported thing: the sender, the job's poster, or the member reported. */
function ownerId(report: AdminReport, jobs: Map<string, AdminJob>): string | null {
  if (report.target_owner_id) return report.target_owner_id;
  if (report.target_type === "user") return report.target_id;
  if (report.target_type === "job") return jobs.get(report.target_id)?.poster_id ?? null;
  return null;
}

const OWNER_ROLE: Record<string, string> = { job: "Posted by", message: "Sent by" };

function targetName(report: AdminReport, jobs: Map<string, AdminJob>, profiles: Map<string, AdminProfile>): string {
  if (report.target_type === "job") return jobs.get(report.target_id)?.title || report.snapshot || "A job";
  if (report.target_type === "user") return profiles.get(report.target_id)?.full_name?.trim() || report.snapshot || "A member";
  return report.snapshot || "A message";
}

function StatusPill({ status }: { status: string }) {
  if (status === "open") return <Pill tone="plum">Open</Pill>;
  if (status === "resolved") return <Pill tone="quiet"><Check className="h-3 w-3" aria-hidden="true" />Resolved</Pill>;
  return <Pill tone="soft">Dismissed</Pill>;
}

/** What was reported, with a link to the public page where there is one. */
function ReportedThing({
  report,
  jobs,
  profiles,
}: {
  report: AdminReport;
  jobs: Map<string, AdminJob>;
  profiles: Map<string, AdminProfile>;
}) {
  const name = targetName(report, jobs, profiles);
  const owner = ownerId(report, jobs);
  const ownerLine =
    owner && report.target_type !== "user" ? (
      <p className="mt-1 text-xs text-mist">
        {OWNER_ROLE[report.target_type]}{" "}
        <span className="font-medium text-ink">{profiles.get(owner)?.full_name?.trim() || "an unknown member"}</span>
      </p>
    ) : null;
  const external = (to: string, children: ReactNode) => (
    <Link
      to={to}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-w-0 max-w-full items-center gap-1 font-medium text-ink hover:text-plum"
    >
      <span className="truncate">{children}</span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </Link>
  );

  if (report.target_type === "job") {
    return (
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-xs text-mist"><Briefcase className="h-3.5 w-3.5" aria-hidden="true" />Job</p>
        {external(`/job/${report.target_id}`, name)}
        {ownerLine}
      </div>
    );
  }
  if (report.target_type === "user") {
    return (
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-xs text-mist"><User className="h-3.5 w-3.5" aria-hidden="true" />Member</p>
        {external(`/helpers/${report.target_id}`, name)}
      </div>
    );
  }
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-xs text-mist">
        <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />Chat message
      </p>
      <blockquote className="mt-1 line-clamp-3 border-l-2 border-lilac pl-2.5 text-sm italic text-ink">
        “{report.snapshot || "No text"}”
      </blockquote>
      {ownerLine}
      <p className="mt-1 text-xs text-mist">As it was when reported. Admins can't open private chats.</p>
    </div>
  );
}

export default function AdminReports() {
  const reports = useAdminReports();
  const profiles = useProfileMap();
  const jobs = useJobMap();
  const refresh = useAdminRefresh();
  const [, setParams] = useSearchParams();

  const [filter, setFilter] = useState<Filter>("open");
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<Pending>(null);
  const [notes, setNotes] = useState("");

  const all = reports.data ?? [];
  const count = (status: Filter) => all.filter((r) => r.status === status).length;
  const rows = all.filter(
    (r) =>
      (filter === "all" || r.status === filter) &&
      matches(
        search,
        reasonLabel(r.reason),
        r.details,
        r.snapshot,
        r.target_type,
        memberName(profiles.byId, r.reporter_id),
        targetName(r, jobs.byId, profiles.byId),
        memberName(profiles.byId, ownerId(r, jobs.byId)),
      ),
  );

  const showIn = (tab: "members" | "jobs", id: string) => setParams({ tab, q: id }, { replace: true });

  const openDialog = (report: AdminReport, status: "resolved" | "dismissed") => {
    setNotes("");
    setPending({ report, status });
  };

  const confirm = async () => {
    if (!pending) return;
    await adminResolveReport(pending.report.id, pending.status, notes.trim());
    toast.success(pending.status === "resolved" ? "Report resolved" : "Report dismissed");
    await refresh();
  };

  const shortcuts = (r: AdminReport) => {
    const owner = ownerId(r, jobs.byId);
    const memberLabel = r.target_type === "message" ? "Show sender" : r.target_type === "job" ? "Show poster" : "Show member";
    if (!owner && r.target_type !== "job") return null;
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {r.target_type === "job" && (
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => showIn("jobs", r.target_id)}>
            Show job
          </Button>
        )}
        {owner && (
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => showIn("members", owner)}>
            {memberLabel}
          </Button>
        )}
      </div>
    );
  };

  const actions = (r: AdminReport, full = false) =>
    r.status === "open" ? (
      <div className={full ? "grid grid-cols-2 gap-2" : "flex justify-end gap-2"}>
        <Button size="sm" onClick={() => openDialog(r, "resolved")}>Resolve</Button>
        <Button size="sm" variant="outline" onClick={() => openDialog(r, "dismissed")}>Dismiss</Button>
      </div>
    ) : null;

  const closedNote = (r: AdminReport) =>
    r.status !== "open" ? (
      <p className="mt-1 text-xs text-mist">
        {r.resolved_by ? `${memberName(profiles.byId, r.resolved_by)}, ` : ""}
        {r.resolved_at ? timeAgo(r.resolved_at) : ""}
        {r.admin_notes ? ` — ${r.admin_notes}` : ""}
      </p>
    ) : null;

  const reporterCell = (r: AdminReport) => {
    const reporter = profiles.byId.get(r.reporter_id);
    return <MemberCell name={memberName(profiles.byId, r.reporter_id)} avatarUrl={reporter?.avatar_url} sub={timeAgo(r.created_at)} />;
  };

  const pendingName = pending ? targetName(pending.report, jobs.byId, profiles.byId) : "";

  return (
    <section aria-labelledby="reports-heading">
      <h2 id="reports-heading" className="sr-only">Reports</h2>
      <Toolbar>
        <FilterChips<Filter>
          label="Filter reports by status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "open", label: "Open", count: count("open") },
            { value: "resolved", label: "Resolved", count: count("resolved") },
            { value: "dismissed", label: "Dismissed", count: count("dismissed") },
            { value: "all", label: "All", count: all.length },
          ]}
        />
        <SearchField value={search} onChange={setSearch} label="Search reports" placeholder="Search reason, member or text" />
      </Toolbar>

      <ListState
        isLoading={reports.isLoading || profiles.isLoading || jobs.isLoading}
        error={reports.error || profiles.error || jobs.error}
        isEmpty={rows.length === 0}
        onRetry={() => void refresh()}
        emptyIcon={Flag}
        emptyTitle={filter === "open" && !search ? "No open reports" : "No reports match"}
        emptyDescription={filter === "open" && !search ? "When members report a job, a member or a message, it appears here." : "Try another filter or search."}
      >
        {/* Desktop */}
        <Panel className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="border-line hover:bg-transparent">
                <Th>Reported</Th>
                <Th>Reason</Th>
                <Th>Reported by</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <Tr key={r.id}>
                  <Td className="max-w-[300px] align-top">
                    <ReportedThing report={r} jobs={jobs.byId} profiles={profiles.byId} />
                    <div className="mt-1.5">{shortcuts(r)}</div>
                  </Td>
                  <Td className="max-w-[280px] align-top">
                    <Pill tone={r.reason === "unsafe" || r.reason === "scam" ? "wine" : "soft"}>{reasonLabel(r.reason)}</Pill>
                    {r.details && <p className="mt-1.5 line-clamp-3 text-sm text-ink">{r.details}</p>}
                  </Td>
                  <Td className="align-top">
                    {reporterCell(r)}
                    <p className="mt-1 text-xs tabular-nums text-mist">{formatDateTime(r.created_at)}</p>
                  </Td>
                  <Td className="max-w-[200px] align-top">
                    <StatusPill status={r.status} />
                    {closedNote(r)}
                  </Td>
                  <Td className="align-top">{actions(r)}</Td>
                </Tr>
              ))}
            </TableBody>
          </Table>
        </Panel>

        {/* Mobile */}
        <ul className="space-y-3 md:hidden">
          {rows.map((r) => (
            <li key={r.id} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <Pill tone={r.reason === "unsafe" || r.reason === "scam" ? "wine" : "soft"}>{reasonLabel(r.reason)}</Pill>
                <StatusPill status={r.status} />
              </div>
              <div className="mt-3"><ReportedThing report={r} jobs={jobs.byId} profiles={profiles.byId} /></div>
              {r.details && (
                <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-sm text-ink">
                  <span className="sr-only">Reporter's details: </span>{r.details}
                </p>
              )}
              <div className="mt-3">{reporterCell(r)}</div>
              {closedNote(r)}
              <div className="mt-2">{shortcuts(r)}</div>
              {r.status === "open" && <div className="mt-4">{actions(r, true)}</div>}
            </li>
          ))}
        </ul>
      </ListState>

      <ConfirmAction
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.status === "resolved" ? "Resolve this report?" : "Dismiss this report?"}
        description={
          pending?.status === "resolved" ? (
            <p>
              Mark the report about <span className="font-medium text-ink">{pendingName}</span> as dealt with. Take any action
              (suspend the member, cancel or remove the job) from its tab first; resolving doesn't do that for you.
            </p>
          ) : (
            <p>
              Close the report about <span className="font-medium text-ink">{pendingName}</span> without action, for example if it
              doesn't break any rules.
            </p>
          )
        }
        confirmLabel={pending?.status === "resolved" ? "Resolve report" : "Dismiss report"}
        onConfirm={confirm}
      >
        <div className="space-y-1.5">
          <Label htmlFor="report-notes">Notes, saved with the report (optional)</Label>
          <Textarea
            id="report-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder={pending?.status === "resolved" ? "e.g. Suspended the member after a second complaint" : "e.g. Normal disagreement about timing"}
          />
        </div>
      </ConfirmAction>
    </section>
  );
}
