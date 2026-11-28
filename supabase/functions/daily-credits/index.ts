// Grants the daily credit bonus.
//
// Only a scheduled job that knows DAILY_CREDITS_SECRET can trigger this. The
// work itself happens in the grant_daily_credits() database function, which
// credits each active member at most once per day and writes a ledger entry
// for every grant, so a repeated or replayed call cannot mint extra credits.
//
// Preferred alternative: skip HTTP entirely and schedule the SQL function with
// pg_cron (see docs/SECURITY.md). Keep this function only if something already
// calls its URL.
//
// Deploy:   supabase secrets set DAILY_CREDITS_SECRET=<at least 32 random characters>
// Call:     POST /functions/v1/daily-credits  with header  x-cron-secret: <secret>

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.98.0";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Constant-time comparison, so the secret cannot be guessed byte by byte. */
function safeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  // Fail closed: with no (or a weak) secret configured, nobody can trigger it.
  const secret = Deno.env.get("DAILY_CREDITS_SECRET") ?? "";
  if (secret.length < 32) {
    console.error("daily-credits: DAILY_CREDITS_SECRET is missing or shorter than 32 characters");
    return json({ error: "Not configured" }, 503);
  }
  if (!safeEqual(req.headers.get("x-cron-secret") ?? "", secret)) {
    return json({ error: "Unauthorized" }, 401);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data, error } = await supabase.rpc("grant_daily_credits");
  if (error) {
    console.error("daily-credits: grant failed", error);
    return json({ error: "Failed to grant daily credits" }, 500);
  }

  return json({ success: true, users_credited: data });
});
