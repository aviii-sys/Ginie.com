import { useState } from "react";
import { Activity } from "lucide-react";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { matches, memberName, useAdminLogs, useProfileMap, type AdminLog } from "./adminData";
import { FilterChips, ListState, Panel, SearchField, Td, Th, Toolbar, Tr } from "./AdminUi";
import { actionLabel, actionTone } from "./logLabels";

type Filter = "all" | "user" | "job" | "escrow" | "verification";

const TARGET_LABELS: Record<string, string> = {
  user: "Member",
  job: "Job",
  escrow: "Escrow",
  verification: "Verification",
};

function ActionText({ action }: { action: string }) {
  const tone = actionTone(action);
  return (
    <span className="inline-flex items-center gap-2 font-medium">
      <span
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full",
          tone === "danger" ? "bg-wine" : tone === "credit" ? "bg-plum" : "bg-dusty",
        )}
        aria-hidden="true"
      />
      <span className={tone === "danger" ? "text-wine" : "text-ink"}>{actionLabel(action)}</span>
    </span>
  );
}

/** Read-only. Entries are written by the database functions, never by this page. */
export default function AdminLogs() {
  const logs = useAdminLogs(200);
  const profiles = useProfileMap();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const all = logs.data ?? [];
  const rows = all.filter(
    (log) =>
      (filter === "all" || log.target_type === filter) &&
      matches(search, actionLabel(log.action), log.details, memberName(profiles.byId, log.admin_id)),
  );
  const count = (f: Filter) => all.filter((l) => l.target_type === f).length;
  const target = (log: AdminLog) => TARGET_LABELS[log.target_type] ?? log.target_type;

  return (
    <div>
      <Toolbar>
        <FilterChips<Filter>
          label="Filter activity"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: all.length },
            { value: "user", label: "Members", count: count("user") },
            { value: "job", label: "Jobs", count: count("job") },
            { value: "escrow", label: "Escrow", count: count("escrow") },
            { value: "verification", label: "Verifications", count: count("verification") },
          ]}
        />
        <SearchField label="Search activity" placeholder="Search action, admin or details" value={search} onChange={setSearch} />
      </Toolbar>

      <ListState
        isLoading={logs.isLoading || profiles.isLoading}
        error={logs.error ?? profiles.error}
        isEmpty={rows.length === 0}
        onRetry={() => {
          void logs.refetch();
          void profiles.refetch();
        }}
        emptyIcon={Activity}
        emptyTitle={search || filter !== "all" ? "Nothing matches" : "No admin actions yet"}
        emptyDescription={
          search || filter !== "all" ? "Try a different search or filter." : "Every admin action will be recorded here automatically."
        }
      >
        <Panel className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="border-line hover:bg-transparent">
                <Th className="pl-4">When</Th>
                <Th>Admin</Th>
                <Th>Action</Th>
                <Th>About</Th>
                <Th className="pr-4">Details</Th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((log) => (
                <Tr key={log.id}>
                  <Td className="whitespace-nowrap text-xs tabular-nums text-mist">{formatDateTime(log.created_at)}</Td>
                  <Td className="max-w-[160px] truncate text-ink">{memberName(profiles.byId, log.admin_id)}</Td>
                  <Td className="whitespace-nowrap"><ActionText action={log.action} /></Td>
                  <Td className="text-mist">{target(log)}</Td>
                  <Td className="max-w-[420px] text-sm text-mist">
                    <span className="line-clamp-2" title={log.details ?? undefined}>{log.details || "—"}</span>
                  </Td>
                </Tr>
              ))}
            </TableBody>
          </Table>
        </Panel>

        <ul className="space-y-3 md:hidden">
          {rows.map((log) => (
            <li key={log.id} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <ActionText action={log.action} />
                <span className="shrink-0 text-xs text-mist">{target(log)}</span>
              </div>
              {log.details && <p className="mt-2 text-sm text-mist">{log.details}</p>}
              <p className="mt-3 text-xs text-mist">
                {memberName(profiles.byId, log.admin_id)} · {formatDateTime(log.created_at)}
              </p>
            </li>
          ))}
        </ul>
        {all.length >= 200 && <p className="mt-3 text-center text-xs text-mist">Showing the latest 200 actions.</p>}
      </ListState>
    </div>
  );
}
