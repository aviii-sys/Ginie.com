import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Ban, RotateCcw, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import VerifiedBadge from "@/components/VerifiedBadge";
import { RatingInline } from "@/components/ginie/Badges";
import { adminSetUserSuspended } from "@/lib/api/actions";
import { formatDate } from "@/lib/format";
import {
  matches,
  useAdminRefresh,
  useAdminRoles,
  useAdminVerifications,
  useProfileMap,
  type AdminProfile,
} from "./adminData";
import { ConfirmAction, FilterChips, ListState, MemberCell, Panel, Pill, SearchField, Td, Th, Toolbar, Tr } from "./AdminUi";

type Filter = "all" | "active" | "suspended";

export default function AdminUsers() {
  const { user } = useAuth();
  const profiles = useProfileMap();
  const roles = useAdminRoles();
  const verifications = useAdminVerifications();
  const refresh = useAdminRefresh();

  const [params] = useSearchParams();
  // Reports link here with ?q=<user id> to show one member.
  const [search, setSearch] = useState(() => params.get("q") ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const [target, setTarget] = useState<AdminProfile | null>(null);

  const adminIds = useMemo(
    () => new Set((roles.data ?? []).filter((r) => r.role === "admin").map((r) => r.user_id)),
    [roles.data],
  );
  const verifiedIds = useMemo(
    () => new Set((verifications.data ?? []).filter((v) => v.status === "approved").map((v) => v.user_id)),
    [verifications.data],
  );

  const all = profiles.data ?? [];
  const rows = all.filter(
    (p) =>
      (filter === "all" || (filter === "active" ? !p.is_deleted : p.is_deleted)) &&
      matches(search, p.full_name, p.location, p.user_id),
  );

  const suspend = target ? !target.is_deleted : true;
  const targetName = target?.full_name?.trim() || "this member";

  const confirm = async () => {
    if (!target) return;
    await adminSetUserSuspended(target.user_id, suspend);
    toast.success(suspend ? `${targetName} has been suspended` : `${targetName} has been restored`);
    await refresh();
  };

  const actionButton = (p: AdminProfile, full = false) => {
    const isSelf = p.user_id === user?.id;
    return (
      <Button
        variant={p.is_deleted ? "outline" : "ghost"}
        size="sm"
        className={full ? "w-full" : p.is_deleted ? "" : "text-wine hover:bg-wine/10 hover:text-wine"}
        disabled={isSelf}
        title={isSelf ? "You can't suspend your own account" : undefined}
        onClick={() => setTarget(p)}
      >
        {p.is_deleted ? <RotateCcw aria-hidden="true" /> : <Ban aria-hidden="true" />}
        {p.is_deleted ? "Restore" : "Suspend"}
        <span className="sr-only"> {p.full_name}</span>
      </Button>
    );
  };

  const nameCell = (p: AdminProfile) => (
    <MemberCell
      name={p.full_name?.trim() || "Unnamed member"}
      avatarUrl={p.avatar_url}
      sub={p.location || `Joined ${formatDate(p.created_at)}`}
      badge={
        <>
          {verifiedIds.has(p.user_id) && <VerifiedBadge />}
          {adminIds.has(p.user_id) && <Pill tone="soft">Admin</Pill>}
          {p.user_id === user?.id && <Pill tone="quiet">You</Pill>}
        </>
      }
    />
  );

  return (
    <div>
      <Toolbar>
        <FilterChips<Filter>
          label="Filter members"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: all.length },
            { value: "active", label: "Active", count: all.filter((p) => !p.is_deleted).length },
            { value: "suspended", label: "Suspended", count: all.filter((p) => p.is_deleted).length },
          ]}
        />
        <SearchField label="Search members" placeholder="Search by name, area or ID" value={search} onChange={setSearch} />
      </Toolbar>

      <ListState
        isLoading={profiles.isLoading}
        error={profiles.error}
        isEmpty={rows.length === 0}
        onRetry={() => void profiles.refetch()}
        emptyIcon={Users}
        emptyTitle={search || filter !== "all" ? "No members match" : "No members yet"}
        emptyDescription={search || filter !== "all" ? "Try a different search or filter." : undefined}
      >
        <Panel className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="border-line hover:bg-transparent">
                <Th className="pl-4">Member</Th>
                <Th>Joined</Th>
                <Th className="text-right">Credits</Th>
                <Th>Rating</Th>
                <Th className="text-right">Jobs done</Th>
                <Th>Status</Th>
                <Th className="pr-4 text-right"><span className="sr-only">Actions</span></Th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <Tr key={p.id}>
                  <Td className="max-w-[280px]">{nameCell(p)}</Td>
                  <Td className="whitespace-nowrap text-mist">{formatDate(p.created_at)}</Td>
                  <Td className="text-right font-medium tabular-nums text-plum">{p.credits_balance}</Td>
                  <Td><RatingInline rating={p.rating} /></Td>
                  <Td className="text-right tabular-nums text-ink">{p.completed_jobs}</Td>
                  <Td>{p.is_deleted ? <Pill tone="wine">Suspended</Pill> : <Pill tone="plum">Active</Pill>}</Td>
                  <Td className="text-right">{actionButton(p)}</Td>
                </Tr>
              ))}
            </TableBody>
          </Table>
        </Panel>

        <ul className="space-y-3 md:hidden">
          {rows.map((p) => (
            <li key={p.id} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                {nameCell(p)}
                {p.is_deleted ? <Pill tone="wine">Suspended</Pill> : <Pill tone="plum">Active</Pill>}
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-mist">Credits</dt>
                  <dd className="font-medium tabular-nums text-plum">{p.credits_balance}</dd>
                </div>
                <div>
                  <dt className="text-xs text-mist">Rating</dt>
                  <dd><RatingInline rating={p.rating} /></dd>
                </div>
                <div>
                  <dt className="text-xs text-mist">Jobs done</dt>
                  <dd className="tabular-nums text-ink">{p.completed_jobs}</dd>
                </div>
              </dl>
              <div className="mt-4">{actionButton(p, true)}</div>
            </li>
          ))}
        </ul>
      </ListState>

      <ConfirmAction
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title={suspend ? `Suspend ${targetName}?` : `Restore ${targetName}?`}
        tone={suspend ? "danger" : "default"}
        confirmLabel={suspend ? "Suspend member" : "Restore member"}
        onConfirm={confirm}
        description={
          suspend ? (
            <>
              <p>
                They will be signed out and blocked from posting jobs, offering help, chatting and uploading files.
                Their profile and open jobs will disappear from public pages.
              </p>
              <p>Credits held in escrow stay where they are. You can restore the account at any time.</p>
            </>
          ) : (
            <p>They will be able to sign in and take part again, and their public profile and open jobs will reappear.</p>
          )
        }
      />
    </div>
  );
}
