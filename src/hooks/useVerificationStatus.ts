import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type VerificationStatus = "none" | "pending" | "approved" | "rejected";

interface OwnVerification {
  status: VerificationStatus;
  /** Reviewer's note, shown when a submission is rejected. */
  notes: string;
  maskedNumber: string;
  updatedAt: string | null;
}

const EMPTY: OwnVerification = { status: "none", notes: "", maskedNumber: "", updatedAt: null };
const KNOWN: VerificationStatus[] = ["pending", "approved", "rejected"];

/**
 * The signed-in member's own verification. RLS lets members read only their
 * own row, so this is not usable for anyone else.
 */
export function useVerificationStatus(userId: string | undefined) {
  const [state, setState] = useState<OwnVerification>(EMPTY);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId) {
      setState(EMPTY);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("verifications")
      .select("status, admin_notes, aadhaar_number_masked, updated_at")
      .eq("user_id", userId)
      .maybeSingle();

    const status = KNOWN.includes(data?.status as VerificationStatus) ? (data!.status as VerificationStatus) : "none";
    setState({
      status,
      notes: data?.admin_notes ?? "",
      maskedNumber: data?.aadhaar_number_masked ?? "",
      updatedAt: data?.updated_at ?? null,
    });
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { ...state, loading, refetch: load };
}

/**
 * Which of these members are verified. Reads the public view, because RLS
 * (correctly) blocks reading other people's verification records.
 */
export async function fetchVerifiedStatuses(userIds: string[]): Promise<Record<string, boolean>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (unique.length === 0) return {};
  const { data } = await supabase.from("public_profiles").select("user_id, is_verified").in("user_id", unique);
  return Object.fromEntries((data ?? []).filter((p) => p.is_verified).map((p) => [p.user_id, true]));
}
