import { useEffect, useState } from "react";
import { BadgeCheck, CheckCircle2, Eye, ImageOff, Loader2, ShieldAlert, XCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { adminReviewVerification } from "@/lib/api/actions";
import { errorMessage } from "@/lib/api/errors";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  matches,
  memberName,
  useAdminRefresh,
  useAdminVerifications,
  useProfileMap,
  type AdminVerification,
} from "./adminData";
import { FilterChips, ListState, MemberCell, Panel, Pill, SearchField, Td, Th, Toolbar, Tr } from "./AdminUi";

type Filter = "pending" | "approved" | "rejected" | "all";

function VerificationStatus({ status }: { status: string }) {
  if (status === "approved") return <Pill tone="plum"><CheckCircle2 className="h-3 w-3" aria-hidden="true" />Approved</Pill>;
  if (status === "rejected") return <Pill tone="wine">Rejected</Pill>;
  return <Pill tone="soft">Pending</Pill>;
}

/**
 * Loads one document through a 5-minute signed URL. The URL lives only in this
 * component's state, is never linked or cached, and is dropped on close.
 */
function DocumentImage({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setFailed(false);
    if (!path) {
      setFailed(true);
      return;
    }
    supabase.storage
      .from("aadhaar-docs")
      .createSignedUrl(path, 300)
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data?.signedUrl) setFailed(true);
        else setUrl(data.signedUrl);
      });
    return () => {
      active = false;
      setUrl(null);
    };
  }, [path]);

  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 text-xs font-medium text-mist">{label}</figcaption>
      <div className="flex aspect-[1.6] items-center justify-center overflow-hidden rounded-xl border border-line bg-canvas">
        {url ? (
          <img
            src={url}
            alt={label}
            referrerPolicy="no-referrer"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="h-full w-full select-none object-contain"
          />
        ) : failed ? (
          <span className="flex flex-col items-center gap-1 text-xs text-mist">
            <ImageOff className="h-5 w-5 text-dusty" aria-hidden="true" />
            Couldn't load this document
          </span>
        ) : (
          <Skeleton className="h-full w-full rounded-none" />
        )}
      </div>
    </figure>
  );
}

function ReviewDialog({
  item,
  memberLabel,
  onClose,
  onDone,
}: {
  item: AdminVerification | null;
  memberLabel: string;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [notes, setNotes] = useState("");
  const [acting, setActing] = useState<"approved" | "rejected" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNotes(item?.admin_notes ?? "");
    setError(null);
  }, [item]);

  const decide = async (status: "approved" | "rejected") => {
    if (!item) return;
    if (status === "rejected" && notes.trim().length < 3) {
      setError("Please explain why, so the member knows what to fix.");
      return;
    }
    setActing(status);
    setError(null);
    try {
      await adminReviewVerification(item.id, status, notes.trim());
      toast.success(status === "approved" ? `${memberLabel} is now verified` : `Verification for ${memberLabel} rejected`);
      await onDone();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setActing(null);
    }
  };

  const canApprove = item?.status === "pending";
  const canReject = item?.status === "pending" || item?.status === "approved";

  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && !acting && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle>Review identity verification</DialogTitle>
          <DialogDescription>
            {memberLabel} · submitted {formatDateTime(item?.created_at)}
          </DialogDescription>
        </DialogHeader>

        {item && (
          <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-4 rounded-xl bg-canvas p-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-mist">Name on card</dt>
                <dd className="font-medium text-ink">{item.aadhaar_name || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-mist">Number</dt>
                <dd className="font-mono text-ink">{item.aadhaar_number_masked}</dd>
              </div>
              <div>
                <dt className="text-xs text-mist">Status</dt>
                <dd className="mt-0.5"><VerificationStatus status={item.status} /></dd>
              </div>
            </dl>

            <div className="grid gap-4 sm:grid-cols-2">
              <DocumentImage path={item.front_image_url} label="Front of card" />
              <DocumentImage path={item.back_image_url} label="Back of card" />
            </div>
            <p className="flex items-start gap-2 text-xs text-mist">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
              These images are private. They load through links that expire in 5 minutes and are never saved. Don't
              download, screenshot or share them.
            </p>

            {(canApprove || canReject) ? (
              <div className="space-y-1.5">
                <Label htmlFor="verification-notes">
                  Note to the member {canApprove ? "(required if you reject)" : "(required)"}
                </Label>
                <Textarea
                  id="verification-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="e.g. The photo of the back is blurred. Please upload a clearer one."
                />
              </div>
            ) : (
              item.admin_notes && (
                <div className="rounded-xl border border-line p-4 text-sm">
                  <p className="text-xs text-mist">Note sent to the member</p>
                  <p className="mt-1 text-ink">{item.admin_notes}</p>
                </div>
              )
            )}

            {error && (
              <p role="alert" className="rounded-lg bg-wine/10 px-3 py-2 text-sm text-wine">{error}</p>
            )}

            {(canApprove || canReject) && (
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                {canReject && (
                  <Button variant="outline" className="text-wine hover:text-wine" disabled={acting !== null} onClick={() => decide("rejected")}>
                    {acting === "rejected" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <XCircle aria-hidden="true" />}
                    {item.status === "approved" ? "Revoke verification" : "Reject"}
                  </Button>
                )}
                {canApprove && (
                  <Button disabled={acting !== null} onClick={() => decide("approved")}>
                    {acting === "approved" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                    Approve
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function AdminVerifications() {
  const verifications = useAdminVerifications();
  const profiles = useProfileMap();
  const refresh = useAdminRefresh();
  const [filter, setFilter] = useState<Filter>("pending");
  const [search, setSearch] = useState("");
  const [reviewing, setReviewing] = useState<AdminVerification | null>(null);

  const all = verifications.data ?? [];
  const count = (s: Filter) => all.filter((v) => v.status === s).length;
  const rows = all.filter(
    (v) =>
      (filter === "all" || v.status === filter) &&
      matches(search, v.aadhaar_name, memberName(profiles.byId, v.user_id)),
  );

  const reviewButton = (v: AdminVerification, full = false) => (
    <Button variant={v.status === "pending" ? "default" : "outline"} size="sm" className={full ? "w-full" : ""} onClick={() => setReviewing(v)}>
      <Eye aria-hidden="true" />
      {v.status === "pending" ? "Review" : "View"}
      <span className="sr-only"> verification for {memberName(profiles.byId, v.user_id)}</span>
    </Button>
  );

  const member = (v: AdminVerification) => {
    const profile = profiles.byId.get(v.user_id);
    return <MemberCell name={memberName(profiles.byId, v.user_id)} avatarUrl={profile?.avatar_url} sub={`Card name: ${v.aadhaar_name || "—"}`} />;
  };

  return (
    <div>
      <Toolbar>
        <FilterChips<Filter>
          label="Filter verifications"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "pending", label: "Pending", count: count("pending") },
            { value: "approved", label: "Approved", count: count("approved") },
            { value: "rejected", label: "Rejected", count: count("rejected") },
            { value: "all", label: "All", count: all.length },
          ]}
        />
        <SearchField label="Search verifications" placeholder="Search by member or card name" value={search} onChange={setSearch} />
      </Toolbar>

      <ListState
        isLoading={verifications.isLoading || profiles.isLoading}
        error={verifications.error ?? profiles.error}
        isEmpty={rows.length === 0}
        onRetry={() => void refresh()}
        emptyIcon={BadgeCheck}
        emptyTitle={filter === "pending" && !search ? "No verifications waiting" : "Nothing matches"}
        emptyDescription={filter === "pending" && !search ? "New submissions will appear here." : "Try a different search or filter."}
      >
        <Panel className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="border-line hover:bg-transparent">
                <Th className="pl-4">Member</Th>
                <Th>Number</Th>
                <Th>Status</Th>
                <Th>Submitted</Th>
                <Th className="pr-4 text-right"><span className="sr-only">Actions</span></Th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((v) => (
                <Tr key={v.id}>
                  <Td className="max-w-[320px]">{member(v)}</Td>
                  <Td className="font-mono text-sm text-ink">{v.aadhaar_number_masked}</Td>
                  <Td><VerificationStatus status={v.status} /></Td>
                  <Td className="whitespace-nowrap text-mist">{formatDate(v.updated_at ?? v.created_at)}</Td>
                  <Td className="text-right">{reviewButton(v)}</Td>
                </Tr>
              ))}
            </TableBody>
          </Table>
        </Panel>

        <ul className="space-y-3 md:hidden">
          {rows.map((v) => (
            <li key={v.id} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                {member(v)}
                <VerificationStatus status={v.status} />
              </div>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="font-mono text-ink">{v.aadhaar_number_masked}</span>
                <span className="text-mist">{formatDate(v.updated_at ?? v.created_at)}</span>
              </div>
              <div className="mt-4">{reviewButton(v, true)}</div>
            </li>
          ))}
        </ul>
      </ListState>

      <ReviewDialog
        item={reviewing}
        memberLabel={reviewing ? memberName(profiles.byId, reviewing.user_id) : ""}
        onClose={() => setReviewing(null)}
        onDone={async () => {
          await refresh();
        }}
      />
    </div>
  );
}
