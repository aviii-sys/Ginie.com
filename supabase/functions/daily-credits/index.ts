import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const DAILY_CREDITS = 5;

  // Get all active profiles
  const { data: profiles, error: fetchError } = await supabaseAdmin
    .from("profiles")
    .select("user_id, credits_balance")
    .eq("is_deleted", false);

  if (fetchError) {
    return new Response(JSON.stringify({ error: fetchError.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let updated = 0;

  for (const profile of profiles ?? []) {
    const newBalance = profile.credits_balance + DAILY_CREDITS;

    // Update balance
    await supabaseAdmin
      .from("profiles")
      .update({ credits_balance: newBalance })
      .eq("user_id", profile.user_id);

    // Log transaction
    await supabaseAdmin.from("transactions").insert({
      user_id: profile.user_id,
      type: "daily_bonus",
      amount: DAILY_CREDITS,
      balance_after: newBalance,
      description: "Daily credit bonus",
    });

    updated++;
  }

  return new Response(
    JSON.stringify({ success: true, users_credited: updated, credits_each: DAILY_CREDITS }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});
