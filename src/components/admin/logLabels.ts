/** Human-readable names for admin_logs.action, including actions written by older versions. */
const LABELS: Record<string, string> = {
  suspend_user: "Suspended a member",
  restore_user: "Restored a member",
  reactivate_user: "Restored a member",
  approved_verification: "Approved a verification",
  rejected_verification: "Rejected a verification",
  approve_verification: "Approved a verification",
  reject_verification: "Rejected a verification",
  release_escrow: "Released escrow to a helper",
  refund_escrow: "Refunded escrow to a poster",
  grant_credits: "Granted credits",
  refund_credits: "Granted credits",
  cancel_job: "Cancelled a job",
  delete_job: "Removed a job",
  resolved_report: "Resolved a report",
  dismissed_report: "Dismissed a report",
  reconcile_ledger: "Recorded opening balances",
  account_deleted: "Deleted their own account",
};

export function actionLabel(action: string): string {
  if (LABELS[action]) return LABELS[action];
  const words = action.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export type ActionTone = "danger" | "credit" | "neutral";

export function actionTone(action: string): ActionTone {
  if (/suspend|delete|cancel|reject/.test(action)) return "danger";
  if (/escrow|credit|refund|ledger/.test(action)) return "credit";
  return "neutral";
}
