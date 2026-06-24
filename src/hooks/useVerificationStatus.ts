import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type VerificationStatus = "none" | "pending" | "approved" | "rejected";

export function useVerificationStatus(userId: string | undefined) {
  const [status, setStatus] = useState<VerificationStatus>("none");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) { setLoading(false); return; }

    const fetch = async () => {
      const { data } = await supabase
        .from("verifications")
        .select("status")
        .eq("user_id", userId)
        .maybeSingle();

      setStatus((data?.status as VerificationStatus) ?? "none");
      setLoading(false);
    };

    fetch();
  }, [userId]);

  return { status, loading, refetch: async () => {
    if (!userId) return;
    const { data } = await supabase
      .from("verifications")
      .select("status")
      .eq("user_id", userId)
      .maybeSingle();
    setStatus((data?.status as VerificationStatus) ?? "none");
  }};
}

// Batch check: given an array of user IDs, return a map of userId -> boolean (approved)
export async function fetchVerifiedStatuses(userIds: string[]): Promise<Record<string, boolean>> {
  if (userIds.length === 0) return {};
  const { data } = await supabase
    .from("verifications")
    .select("user_id, status")
    .in("user_id", userIds)
    .eq("status", "approved");

  const map: Record<string, boolean> = {};
  (data ?? []).forEach(v => { map[v.user_id] = true; });
  return map;
}
