/**
 * Everything that moves credits or changes a job's state.
 *
 * Each call is a single database function that checks who is calling, locks
 * the rows it changes, and either fully succeeds or changes nothing. The
 * browser never calculates or writes a balance.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toGinieError } from "./errors";

type Fn = Database["public"]["Functions"];

async function unwrap<T>(promise: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw toGinieError(error);
  return data as T;
}

// ---- Jobs -----------------------------------------------------------------

/** Creates the job, deducts the reward and holds it in escrow, atomically. Returns the job id. */
export const postJob = (args: Fn["post_job"]["Args"]) => unwrap<string>(supabase.rpc("post_job", args));

export const placeBid = (args: Fn["place_bid"]["Args"]) => unwrap<string>(supabase.rpc("place_bid", args));

export const selectHelper = (jobId: string, bidId: string) =>
  unwrap<null>(supabase.rpc("select_helper", { _job_id: jobId, _bid_id: bidId }));

/** Helper says the work is done. Never moves credits. */
export const markJobDone = (jobId: string) => unwrap<null>(supabase.rpc("mark_job_done", { _job_id: jobId }));

/** Poster confirms. Releases escrow to the helper exactly once. Returns credits released. */
export const confirmCompletion = (jobId: string) =>
  unwrap<number>(supabase.rpc("confirm_completion", { _job_id: jobId }));

/** Poster (before a helper is chosen) or admin. Refunds escrow exactly once. Returns credits refunded. */
export const cancelJob = (jobId: string, reason = "") =>
  unwrap<number>(supabase.rpc("cancel_job", { _job_id: jobId, _reason: reason }));

export const submitRating = (jobId: string, stars: number, review: string) =>
  unwrap<null>(supabase.rpc("submit_rating", { _job_id: jobId, _stars: stars, _review: review }));

// ---- Verification ---------------------------------------------------------

/** Only the last four digits of the Aadhaar number ever leave the browser. */
export const submitVerification = (args: Fn["submit_verification"]["Args"]) =>
  unwrap<null>(supabase.rpc("submit_verification", args));

// ---- Admin (each one is checked and logged in the database) ---------------

export const adminReviewVerification = (verificationId: string, status: "approved" | "rejected", notes = "") =>
  unwrap<null>(
    supabase.rpc("admin_review_verification", { _verification_id: verificationId, _status: status, _notes: notes }),
  );

export const adminSetUserSuspended = (userId: string, suspended: boolean) =>
  unwrap<null>(supabase.rpc("admin_set_user_suspended", { _user_id: userId, _suspended: suspended }));

export const adminReleaseEscrow = (escrowId: string) =>
  unwrap<number>(supabase.rpc("admin_release_escrow", { _escrow_id: escrowId }));

export const adminRefundEscrow = (escrowId: string) =>
  unwrap<number>(supabase.rpc("admin_refund_escrow", { _escrow_id: escrowId }));

export const adminGrantCredits = (userId: string, amount: number, reason: string) =>
  unwrap<number>(supabase.rpc("admin_grant_credits", { _user_id: userId, _amount: amount, _reason: reason }));

export const adminRemoveJob = (jobId: string) => unwrap<number>(supabase.rpc("admin_remove_job", { _job_id: jobId }));

// ---- Notifications --------------------------------------------------------

/** Marks the given notifications read, or all of them when no ids are passed. */
export const markNotificationsRead = (ids?: string[]) =>
  unwrap<number>(supabase.rpc("mark_notifications_read", { _ids: ids ?? null }));

// ---- Reports (trust & safety) ---------------------------------------------

export type ReportTarget = "job" | "user" | "message";
export type ReportReason = "spam" | "scam" | "inappropriate" | "unsafe" | "other";

export const submitReport = (targetType: ReportTarget, targetId: string, reason: ReportReason, details = "") =>
  unwrap<string>(
    supabase.rpc("submit_report", { _target_type: targetType, _target_id: targetId, _reason: reason, _details: details }),
  );

export const adminResolveReport = (reportId: string, status: "resolved" | "dismissed", notes = "") =>
  unwrap<null>(supabase.rpc("admin_resolve_report", { _report_id: reportId, _status: status, _notes: notes }));

// ---- Ledger health (admin) ------------------------------------------------

export const adminLedgerReport = () => unwrap<Fn["admin_ledger_report"]["Returns"]>(supabase.rpc("admin_ledger_report"));

/** Records an opening-balance entry for each mismatch. Balances are not changed. */
export const adminReconcileLedger = () => unwrap<number>(supabase.rpc("admin_reconcile_ledger"));

// ---- Account --------------------------------------------------------------

/**
 * Deletes the signed-in member's account through the delete-account edge
 * function (anonymise + refund in the database, then remove files and
 * disable sign-in with the service role on the server).
 */
export async function deleteMyAccount(): Promise<void> {
  const { data, error } = await supabase.functions.invoke("delete-account", { method: "POST" });
  if (error) {
    // The function returns a readable message in its JSON body.
    let message = error.message;
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = body.error;
    } catch {
      /* keep the generic message */
    }
    throw toGinieError({ message });
  }
  if (!(data as { success?: boolean })?.success) throw toGinieError({ message: "Account deletion did not complete." });
}
