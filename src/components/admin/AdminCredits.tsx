import { useMemo, useState, type FormEvent } from "react";
import { Check, ChevronsUpDown, Gift, Lock, RotateCcw, Send } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { CreditBadge } from "@/components/ginie/Badges";
import UserAvatar from "@/components/ginie/UserAvatar";
import { adminGrantCredits, adminRefundEscrow, adminReleaseEscrow } from "@/lib/api/actions";
import { credits, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  matches,
  memberName,
  useAdminEscrow,
  useAdminRefresh,
  useJobMap,
  useProfileMap,
  type AdminEscrow,
} from "./adminData";
import { ConfirmAction, EscrowStatus, FilterChips, ListState, Panel, SearchField, Td, Th, Toolbar, Tr } from "./AdminUi";

type Filter = "held" | "released" | "refunded" | "all";
type Pending = { kind: "release" | "refund"; escrow: AdminEscrow } | null;

function EscrowSection() {
  const escrow = useAdminEscrow();
  const jobs = useJobMap();
  const profiles = useProfileMap();
  const refresh = useAdminRefresh();
  const [filter, setFilter] = useState<Filter>("held");
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<Pending>(null);

  const all = escrow.data ?? [];
  const rows = all.filter((e) => {
    const job = jobs.byId.get(e.job_id);
    return (
      (filter === "all" || e.status === filter) &&
      matches(search, job?.title, memberName(profiles.byId, e.payer_id), memberName(profiles.byId, job?.selected_helper_id))
    );
  });
  const count = (s: Filter) => all.filter((e) => e.status === s).length;

  const target = pending?.escrow;
  const targetJob = target ? jobs.byId.get(target.job_id) : undefined;
  const payerName = target ? memberName(profiles.byId, target.payer_id) : "";
  const helperName = targetJob?.selected_helper_id ? memberName(profiles.byId, targetJob.selected_helper_id) : "";

  const confirm = async () => {
    if (!pending) return;
    if (pending.kind === "release") {
      const paid = await adminReleaseEscrow(pending.escrow.id);
      toast.success(`${credits(paid)} released to ${helperName}`);
    } else {
      const refunded = await adminRefundEscrow(pending.escrow.id);
      toast.success(`${credits(refunded)} refunded to ${payerName}`);
    }
    await refresh();
  };

  const actions = (e: AdminEscrow, full = false) => {
    if (e.status !== "held") return null;
    const job = jobs.byId.get(e.job_id);
    const hasHelper = Boolean(job?.selected_helper_id);
    return (
      <div className={cn("flex gap-2", full ? "w-full" : "justify-end")}>
        <Button
          size="sm"
          variant="outline"
          className={full ? "flex-1" : ""}
          disabled={!hasHelper}
          title={hasHelper ? undefined : "No helper has been chosen yet. Refund instead."}
          onClick={() => setPending({ kind: "release", escrow: e })}
        >
          <Send aria-hidden="true" />
          Release to helper
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={cn("text-wine hover:bg-wine/10 hover:text-wine", full && "flex-1")}
          onClick={() => setPending({ kind: "refund", escrow: e })}
        >
          <RotateCcw aria-hidden="true" />
          Refund to poster
        </Button>
      </div>
    );
  };

  const jobTitle = (e: AdminEscrow) => jobs.byId.get(e.job_id)?.title ?? "Job no longer available";
  const helperOf = (e: AdminEscrow) => {
    const id = jobs.byId.get(e.job_id)?.selected_helper_id;
    return id ? memberName(profiles.byId, id) : <span className="text-mist">Not chosen yet</span>;
  };

  return (
    <section aria-labelledby="escrow-heading">
      <h2 id="escrow-heading" className="mb-1 text-lg font-semibold">Escrow</h2>
      <p className="mb-4 text-sm text-mist">
        Credits held when a job is posted. They go to the helper when the poster confirms the job, or back to the poster if it's cancelled.
      </p>
      <Toolbar>
        <FilterChips<Filter>
          label="Filter escrow"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "held", label: "Held", count: count("held") },
            { value: "released", label: "Released", count: count("released") },
            { value: "refunded", label: "Refunded", count: count("refunded") },
            { value: "all", label: "All", count: all.length },
          ]}
        />
        <SearchField label="Search escrow" placeholder="Search job, poster or helper" value={search} onChange={setSearch} />
      </Toolbar>

      <ListState
        isLoading={escrow.isLoading || jobs.isLoading || profiles.isLoading}
        error={escrow.error ?? jobs.error ?? profiles.error}
        isEmpty={rows.length === 0}
        onRetry={() => void refresh()}
        emptyIcon={Lock}
        emptyTitle={filter === "held" && !search ? "Nothing held right now" : "Nothing matches"}
        emptyDescription={filter === "held" && !search ? "Credits appear here while a job is open or in progress." : "Try a different search or filter."}
      >
        <Panel className="hidden lg:block">
          <Table>
            <TableHeader>
              <TableRow className="border-line hover:bg-transparent">
                <Th className="pl-4">Job</Th>
                <Th>Poster (payer)</Th>
                <Th>Helper</Th>
                <Th>Amount</Th>
                <Th>Status</Th>
                <Th>Since</Th>
                <Th className="pr-4 text-right"><span className="sr-only">Actions</span></Th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => (
                <Tr key={e.id}>
                  <Td className="max-w-[240px]"><p className="truncate font-medium text-ink" title={jobTitle(e)}>{jobTitle(e)}</p></Td>
                  <Td className="max-w-[160px] truncate text-ink">{memberName(profiles.byId, e.payer_id)}</Td>
                  <Td className="max-w-[160px] truncate text-ink">{helperOf(e)}</Td>
                  <Td><CreditBadge amount={e.amount} size="sm" /></Td>
                  <Td><EscrowStatus status={e.status} /></Td>
                  <Td className="whitespace-nowrap text-mist">{formatDate(e.created_at)}</Td>
                  <Td className="text-right">{actions(e)}</Td>
                </Tr>
              ))}
            </TableBody>
          </Table>
        </Panel>

        <ul className="space-y-3 lg:hidden">
          {rows.map((e) => (
            <li key={e.id} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 font-medium text-ink">{jobTitle(e)}</p>
                <CreditBadge amount={e.amount} size="sm" />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-mist">Poster</dt>
                  <dd className="truncate text-ink">{memberName(profiles.byId, e.payer_id)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-mist">Helper</dt>
                  <dd className="truncate text-ink">{helperOf(e)}</dd>
                </div>
              </dl>
              <div className="mt-3 flex items-center justify-between text-sm">
                <EscrowStatus status={e.status} />
                <span className="text-mist">{formatDate(e.created_at)}</span>
              </div>
              {e.status === "held" && <div className="mt-4">{actions(e, true)}</div>}
            </li>
          ))}
        </ul>
      </ListState>

      <ConfirmAction
        open={pending?.kind === "release"}
        onOpenChange={(o) => !o && setPending(null)}
        title={`Release ${credits(target?.amount)} to ${helperName}?`}
        confirmLabel="Release credits"
        onConfirm={confirm}
        description={
          <>
            <p>
              {helperName} will receive {credits(target?.amount)} for{" "}
              <span className="font-medium text-ink">“{targetJob?.title}”</span>.
            </p>
            {targetJob?.status === "in_progress" && (
              <p>The job will be marked complete, as if {payerName} had confirmed it.</p>
            )}
            <p>Only do this when you're sure the work was done.</p>
          </>
        }
      />

      <ConfirmAction
        open={pending?.kind === "refund"}
        onOpenChange={(o) => !o && setPending(null)}
        title={`Refund ${credits(target?.amount)} to ${payerName}?`}
        tone="danger"
        confirmLabel="Refund credits"
        onConfirm={confirm}
        description={
          <>
            <p>
              {payerName} gets back the {credits(target?.amount)} they set aside for{" "}
              <span className="font-medium text-ink">“{targetJob?.title}”</span>.
            </p>
            {(targetJob?.status === "open" || targetJob?.status === "in_progress") && (
              <p>
                The job will be cancelled{helperName ? ` and ${helperName} will not be paid` : ""}.
              </p>
            )}
          </>
        }
      />
    </section>
  );
}

function GrantCreditsSection() {
  const { user, refreshProfile } = useAuth();
  const profiles = useProfileMap();
  const refresh = useAdminRefresh();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);

  const members = useMemo(() => (profiles.data ?? []).filter((p) => !p.is_deleted), [profiles.data]);
  const selected = memberId ? profiles.byId.get(memberId) : undefined;
  const value = Number(amount);
  const amountValid = Number.isInteger(value) && value >= 1 && value <= 500;
  const reasonValid = reason.trim().length >= 3;
  const valid = Boolean(selected) && amountValid && reasonValid;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) setConfirming(true);
  };

  const grant = async () => {
    if (!selected) return;
    const balance = await adminGrantCredits(selected.user_id, value, reason.trim());
    toast.success(`Granted ${credits(value)} to ${memberName(profiles.byId, selected.user_id)}. New balance: ${balance}.`);
    setAmount("");
    setReason("");
    setMemberId(null);
    if (selected.user_id === user?.id) await refreshProfile();
    await refresh();
  };

  return (
    <section aria-labelledby="grant-heading">
      <h2 id="grant-heading" className="mb-1 text-lg font-semibold">Grant credits</h2>
      <p className="mb-4 text-sm text-mist">
        For corrections and goodwill, such as making up for a failed exchange. Every grant is recorded in the member's
        wallet and in the activity log.
      </p>

      <Panel className="p-5 sm:p-6">
        <form onSubmit={submit} className="grid gap-5 md:grid-cols-[1.4fr_0.6fr]" noValidate>
          <div className="space-y-1.5">
            <Label id="grant-member-label">Member</Label>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={pickerOpen}
                  aria-labelledby="grant-member-label"
                  className="h-11 w-full justify-between px-3.5 font-normal"
                >
                  {selected ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <UserAvatar src={selected.avatar_url} name={selected.full_name} size="xs" />
                      <span className="truncate">{memberName(profiles.byId, selected.user_id)}</span>
                      <span className="shrink-0 text-xs text-mist">· {selected.credits_balance} credits</span>
                    </span>
                  ) : (
                    <span className="text-mist">{profiles.isLoading ? "Loading members…" : "Choose a member"}</span>
                  )}
                  <ChevronsUpDown className="text-dusty" aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] rounded-xl border-line p-0" align="start">
                <Command
                  filter={(itemValue, search) => (matches(search, itemValue) ? 1 : 0)}
                >
                  <CommandInput placeholder="Search members…" />
                  <CommandList>
                    <CommandEmpty>No member found.</CommandEmpty>
                    <CommandGroup>
                      {members.map((p) => (
                        <CommandItem
                          key={p.user_id}
                          value={`${p.full_name} ${p.location ?? ""} ${p.user_id}`}
                          onSelect={() => {
                            setMemberId(p.user_id);
                            setPickerOpen(false);
                          }}
                          className="gap-2"
                        >
                          <UserAvatar src={p.avatar_url} name={p.full_name} size="xs" />
                          <span className="truncate">{p.full_name?.trim() || "Unnamed member"}</span>
                          <span className="ml-auto shrink-0 text-xs tabular-nums text-mist">{p.credits_balance}</span>
                          {p.user_id === memberId && <Check className="h-4 w-4 text-plum" aria-hidden="true" />}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="grant-amount">Credits (1–500)</Label>
            <Input
              id="grant-amount"
              type="number"
              inputMode="numeric"
              min={1}
              max={500}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={amount !== "" && !amountValid}
              aria-describedby="grant-amount-hint"
            />
            {amount !== "" && !amountValid && (
              <p id="grant-amount-hint" className="text-xs text-wine">Enter a whole number from 1 to 500.</p>
            )}
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="grant-reason">Reason (the member sees this in their wallet)</Label>
            <Textarea
              id="grant-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              rows={2}
              placeholder="e.g. Refund for a job the helper could not complete"
            />
          </div>

          <div className="md:col-span-2">
            <Button type="submit" disabled={!valid}>
              <Gift aria-hidden="true" />
              Grant credits
            </Button>
          </div>
        </form>
      </Panel>

      <ConfirmAction
        open={confirming}
        onOpenChange={setConfirming}
        title={`Grant ${credits(value)}?`}
        confirmLabel="Grant credits"
        onConfirm={grant}
        description={
          <>
            <p>
              {selected ? memberName(profiles.byId, selected.user_id) : "This member"}'s balance will go from{" "}
              {selected?.credits_balance ?? 0} to {(selected?.credits_balance ?? 0) + (amountValid ? value : 0)} credits.
            </p>
            <p>Reason: “{reason.trim()}”</p>
          </>
        }
      />
    </section>
  );
}

export default function AdminCredits() {
  return (
    <div className="space-y-12">
      <EscrowSection />
      <GrantCreditsSection />
    </div>
  );
}
