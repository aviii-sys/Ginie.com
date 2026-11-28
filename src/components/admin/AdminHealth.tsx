import { useMemo, useState } from "react";
import { Bug, ChevronDown, Scale } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ginie/States";
import { adminReconcileLedger } from "@/lib/api/actions";
import { formatDateTime, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  memberName,
  useAdminClientErrors,
  useAdminLedger,
  useAdminRefresh,
  useProfileMap,
  type AdminClientError,
  type LedgerMismatch,
} from "./adminData";
import { ConfirmAction, FilterChips, ListState, MemberCell, Panel, Pill, Td, Th, Tr } from "./AdminUi";

type Range = "24h" | "7d" | "all";
const HOURS: Record<Range, number | null> = { "24h": 24, "7d": 24 * 7, all: null };

interface ErrorGroup {
  message: string;
  items: AdminClientError[];
  latest: string;
  paths: string[];
  releases: string[];
}

function groupErrors(rows: AdminClientError[]): ErrorGroup[] {
  const groups = new Map<string, AdminClientError[]>();
  for (const row of rows) groups.set(row.message, [...(groups.get(row.message) ?? []), row]);
  return [...groups.entries()]
    .map(([message, items]) => ({
      message,
      items,
      latest: items[0].created_at,
      paths: [...new Set(items.map((i) => i.path).filter((p): p is string => !!p))],
      releases: [...new Set(items.map((i) => i.release).filter((r): r is string => !!r))],
    }))
    .sort((a, b) => (a.latest < b.latest ? 1 : -1));
}

function ClientErrors() {
  const [range, setRange] = useState<Range>("24h");
  const errors = useAdminClientErrors(HOURS[range]);
  const profiles = useProfileMap();
  const [expanded, setExpanded] = useState<string | null>(null);
  const groups = useMemo(() => groupErrors(errors.data ?? []), [errors.data]);
  const total = errors.data?.length ?? 0;

  return (
    <section aria-labelledby="errors-heading">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="errors-heading" className="text-lg font-semibold">Client errors</h2>
          <p className="mt-0.5 text-sm text-mist">
            Errors people hit in their browser, grouped by message. Showing up to the latest 200.
          </p>
        </div>
        <FilterChips<Range>
          label="Time window"
          value={range}
          onChange={(v) => {
            setRange(v);
            setExpanded(null);
          }}
          options={[
            { value: "24h", label: "Last 24 h" },
            { value: "7d", label: "7 days" },
            { value: "all", label: "All" },
          ]}
        />
      </div>

      <ListState
        isLoading={errors.isLoading}
        error={errors.error}
        isEmpty={groups.length === 0}
        onRetry={() => void errors.refetch()}
        emptyIcon={Bug}
        emptyTitle="No errors reported"
        emptyDescription={range === "all" ? "Nobody has hit an error yet." : "Nothing in this time window."}
      >
        <Panel>
          <p className="border-b border-line bg-canvas/70 px-5 py-2.5 text-xs text-mist">
            {total} {total === 1 ? "error" : "errors"} in {groups.length} {groups.length === 1 ? "group" : "groups"}
          </p>
          <ul className="divide-y divide-line">
            {groups.map((group) => {
              const open = expanded === group.message;
              const panelId = `error-${group.items[0].id}`;
              return (
                <li key={group.message}>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setExpanded(open ? null : group.message)}
                    className="flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-canvas/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-dusty"
                  >
                    <span className="mt-0.5 inline-flex h-6 min-w-[2.25rem] shrink-0 items-center justify-center rounded-full bg-wine/10 px-2 text-xs font-semibold tabular-nums text-wine">
                      ×{group.items.length}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 break-words font-mono text-[13px] text-ink">{group.message}</span>
                      <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-mist">
                        <span>Latest {timeAgo(group.latest)}</span>
                        {group.paths.length > 0 && (
                          <span className="truncate">
                            {group.paths.slice(0, 3).join(", ")}
                            {group.paths.length > 3 && ` +${group.paths.length - 3}`}
                          </span>
                        )}
                        {group.releases.length > 0 && <span>Release {group.releases.join(", ")}</span>}
                      </span>
                    </span>
                    <ChevronDown
                      className={cn("mt-1 h-4 w-4 shrink-0 text-dusty transition-transform", open && "rotate-180")}
                      aria-hidden="true"
                    />
                  </button>

                  {open && (
                    <div id={panelId} className="space-y-3 border-t border-line bg-canvas/40 px-5 py-4">
                      {group.items.slice(0, 5).map((item) => (
                        <div key={item.id} className="rounded-xl border border-line bg-white p-3.5">
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mist">
                            <span className="tabular-nums">{formatDateTime(item.created_at)}</span>
                            <span>{item.user_id ? memberName(profiles.byId, item.user_id) : "Guest"}</span>
                            {item.path && <span className="font-mono">{item.path}</span>}
                            {item.release && <span>Release {item.release}</span>}
                          </div>
                          {item.user_agent && <p className="mt-1.5 break-words text-xs text-mist">{item.user_agent}</p>}
                          {item.stack ? (
                            <pre className="relative mt-2.5 max-h-56 overflow-auto rounded-lg bg-canvas p-3 font-mono text-[11px] leading-relaxed text-ink">
                              {item.stack}
                            </pre>
                          ) : (
                            <p className="mt-2 text-xs text-mist">No stack trace was sent.</p>
                          )}
                        </div>
                      ))}
                      {group.items.length > 5 && (
                        <p className="text-xs text-mist">Showing the 5 most recent of {group.items.length}.</p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      </ListState>
    </section>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

function Ledger() {
  const ledger = useAdminLedger();
  const profiles = useProfileMap();
  const refresh = useAdminRefresh();
  const [confirming, setConfirming] = useState(false);
  const rows: LedgerMismatch[] = ledger.data ?? [];

  const reconcile = async () => {
    const recorded = await adminReconcileLedger();
    toast.success(
      recorded > 0
        ? `Recorded opening balances for ${recorded} ${recorded === 1 ? "member" : "members"}`
        : "Nothing to record: every balance already matches",
    );
    await refresh();
  };

  return (
    <section aria-labelledby="ledger-heading">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="ledger-heading" className="text-lg font-semibold">Ledger</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-mist">
            Members whose balance doesn't equal the sum of their wallet history, usually because of activity from before
            the ledger existed.
          </p>
        </div>
        <Button onClick={() => setConfirming(true)} disabled={ledger.isLoading || rows.length === 0}>
          <Scale aria-hidden="true" /> Record opening balances
        </Button>
      </div>

      {!ledger.isLoading && !ledger.error && rows.length === 0 ? (
        <EmptyState icon={Scale} title="All balances match their ledger" description="Every member's wallet history adds up to what they hold." />
      ) : (
        <ListState
          isLoading={ledger.isLoading}
          error={ledger.error}
          isEmpty={false}
          onRetry={() => void ledger.refetch()}
          emptyIcon={Scale}
          emptyTitle=""
        >
          <Panel className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-line hover:bg-transparent">
                  <Th>Member</Th>
                  <Th className="text-right">Balance</Th>
                  <Th className="text-right">Ledger total</Th>
                  <Th className="text-right">Difference</Th>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <Tr key={r.user_id}>
                    <Td>
                      <MemberCell name={r.full_name?.trim() || memberName(profiles.byId, r.user_id)} avatarUrl={profiles.byId.get(r.user_id)?.avatar_url} />
                    </Td>
                    <Td className="text-right tabular-nums text-ink">{r.balance}</Td>
                    <Td className="text-right tabular-nums text-mist">{r.ledger_total}</Td>
                    <Td className="text-right">
                      <Pill tone={r.difference < 0 ? "wine" : "plum"}>{signed(r.difference)}</Pill>
                    </Td>
                  </Tr>
                ))}
              </TableBody>
            </Table>
          </Panel>
          <ul className="space-y-3 md:hidden">
            {rows.map((r) => (
              <li key={r.user_id} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
                <MemberCell name={r.full_name?.trim() || memberName(profiles.byId, r.user_id)} avatarUrl={profiles.byId.get(r.user_id)?.avatar_url} />
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div><dt className="text-xs text-mist">Balance</dt><dd className="tabular-nums text-ink">{r.balance}</dd></div>
                  <div><dt className="text-xs text-mist">Ledger</dt><dd className="tabular-nums text-ink">{r.ledger_total}</dd></div>
                  <div><dt className="text-xs text-mist">Difference</dt><dd><Pill tone={r.difference < 0 ? "wine" : "plum"}>{signed(r.difference)}</Pill></dd></div>
                </dl>
              </li>
            ))}
          </ul>
        </ListState>
      )}

      <ConfirmAction
        open={confirming}
        onOpenChange={setConfirming}
        title="Record opening balances?"
        description={
          <>
            <p>
              This adds one “opening balance” entry to the wallet history of each of the {rows.length}{" "}
              {rows.length === 1 ? "member" : "members"} listed, so their history adds up to what they already hold.
            </p>
            <p className="font-medium text-ink">No balance changes. Nobody gains or loses credits.</p>
          </>
        }
        confirmLabel="Record opening balances"
        onConfirm={reconcile}
      />
    </section>
  );
}

export default function AdminHealth() {
  return (
    <div className="space-y-12">
      <ClientErrors />
      <Ledger />
    </div>
  );
}
