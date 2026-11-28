/**
 * Data for the admin dashboard.
 *
 * Reads go straight to the tables: admins can see them through the admin
 * SELECT policies. Writes never happen here. They go through the admin_*
 * database functions in src/lib/api/actions.ts, which check the caller and
 * write the audit log themselves.
 */
import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toGinieError } from "@/lib/api/errors";
import { adminLedgerReport } from "@/lib/api/actions";

type Tables = Database["public"]["Tables"];
export type AdminProfile = Tables["profiles"]["Row"];
export type AdminJob = Tables["jobs"]["Row"];
export type AdminEscrow = Tables["escrow"]["Row"];
export type AdminVerification = Tables["verifications"]["Row"];
export type AdminLog = Tables["admin_logs"]["Row"];
export type AdminRole = Tables["user_roles"]["Row"];
export type AdminReport = Tables["reports"]["Row"];
export type AdminClientError = Tables["client_errors"]["Row"];
export type LedgerMismatch = Database["public"]["Functions"]["admin_ledger_report"]["Returns"][number];
export type AdminTab =
  | "overview"
  | "members"
  | "jobs"
  | "verifications"
  | "reports"
  | "credits"
  | "health"
  | "activity";

async function read<T>(request: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const { data, error } = await request;
  if (error) throw toGinieError(error);
  return data ?? [];
}

export const adminKeys = {
  all: ["admin"] as const,
  profiles: ["admin", "profiles"] as const,
  roles: ["admin", "roles"] as const,
  jobs: ["admin", "jobs"] as const,
  escrow: ["admin", "escrow"] as const,
  verifications: ["admin", "verifications"] as const,
  logs: ["admin", "logs"] as const,
  reports: ["admin", "reports"] as const,
  clientErrors: ["admin", "client-errors"] as const,
  ledger: ["admin", "ledger"] as const,
};

export function useAdminProfiles() {
  return useQuery({
    queryKey: adminKeys.profiles,
    queryFn: () => read<AdminProfile>(supabase.from("profiles").select("*").order("created_at", { ascending: false })),
  });
}

export function useAdminRoles() {
  return useQuery({
    queryKey: adminKeys.roles,
    queryFn: () => read<AdminRole>(supabase.from("user_roles").select("*")),
  });
}

export function useAdminJobs() {
  return useQuery({
    queryKey: adminKeys.jobs,
    queryFn: () => read<AdminJob>(supabase.from("jobs").select("*").order("created_at", { ascending: false })),
  });
}

export function useAdminEscrow() {
  return useQuery({
    queryKey: adminKeys.escrow,
    queryFn: () => read<AdminEscrow>(supabase.from("escrow").select("*").order("created_at", { ascending: false })),
  });
}

export function useAdminVerifications() {
  return useQuery({
    queryKey: adminKeys.verifications,
    queryFn: () =>
      read<AdminVerification>(supabase.from("verifications").select("*").order("created_at", { ascending: false })),
  });
}

export function useAdminLogs(limit = 200) {
  return useQuery({
    queryKey: [...adminKeys.logs, limit],
    queryFn: () =>
      read<AdminLog>(supabase.from("admin_logs").select("*").order("created_at", { ascending: false }).limit(limit)),
  });
}

export function useAdminReports() {
  return useQuery({
    queryKey: adminKeys.reports,
    queryFn: () =>
      read<AdminReport>(supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(500)),
  });
}

/** The most recent 200 client errors, optionally only from the last `hours`. */
export function useAdminClientErrors(hours: number | null) {
  return useQuery({
    queryKey: [...adminKeys.clientErrors, hours],
    queryFn: () => {
      let query = supabase.from("client_errors").select("*").order("created_at", { ascending: false }).limit(200);
      if (hours) query = query.gte("created_at", new Date(Date.now() - hours * 3600_000).toISOString());
      return read<AdminClientError>(query);
    },
  });
}

/** Exact number of client errors in the last `hours` (not capped like the list). */
export function useClientErrorCount(hours: number) {
  return useQuery({
    queryKey: [...adminKeys.clientErrors, "count", hours],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("client_errors")
        .select("id", { count: "exact", head: true })
        .gte("created_at", new Date(Date.now() - hours * 3600_000).toISOString());
      if (error) throw toGinieError(error);
      return count ?? 0;
    },
  });
}

/** Members whose balance doesn't match the sum of their ledger entries. */
export function useAdminLedger() {
  return useQuery({
    queryKey: adminKeys.ledger,
    queryFn: async (): Promise<LedgerMismatch[]> => (await adminLedgerReport()) ?? [],
  });
}

/** Profiles keyed by user id, for showing names next to ids. */
export function useProfileMap() {
  const query = useAdminProfiles();
  const byId = useMemo(() => new Map((query.data ?? []).map((p) => [p.user_id, p])), [query.data]);
  return { ...query, byId };
}

/** Job rows keyed by id. */
export function useJobMap() {
  const query = useAdminJobs();
  const byId = useMemo(() => new Map((query.data ?? []).map((j) => [j.id, j])), [query.data]);
  return { ...query, byId };
}

/** Credits currently held in escrow, per job. */
export function useHeldByJob() {
  const query = useAdminEscrow();
  const byJob = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of query.data ?? []) {
      if (e.status === "held") map.set(e.job_id, (map.get(e.job_id) ?? 0) + e.amount);
    }
    return map;
  }, [query.data]);
  return { ...query, byJob };
}

/** After any admin action, refresh everything the dashboard shows. */
export function useAdminRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: adminKeys.all });
}

export function memberName(byId: Map<string, AdminProfile>, userId: string | null | undefined): string {
  if (!userId) return "Nobody";
  const profile = byId.get(userId);
  if (!profile) return "Unknown member";
  return profile.full_name?.trim() || "Unnamed member";
}

export function matches(query: string, ...values: (string | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return values.some((v) => (v ?? "").toLowerCase().includes(q));
}
