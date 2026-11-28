// Self-service account deletion.
//
// 1. As the signed-in member: delete_my_account() checks there are no jobs in
//    progress, refunds open jobs, removes personal content, anonymises the
//    profile and returns the member's uploaded files.
// 2. As the service role (never exposed to the browser): removes those files
//    from Storage and disables sign-in for good.
//
// Every step can be retried; the database function is idempotent.
//
// Deploy: supabase functions deploy delete-account
// Optional: supabase secrets set ALLOWED_ORIGINS=https://ginie.vercel.app,https://ginie.onrender.com
//           (comma-separated; the old single ALLOWED_ORIGIN is still read; defaults to *)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.98.0";

// The site can be served from more than one host (e.g. Vercel and Render), so
// the browser's Origin is echoed back only when it is on the allow-list.
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? Deno.env.get("ALLOWED_ORIGIN") ?? "*")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allow = allowedOrigins.includes("*") ? "*" : allowedOrigins.includes(origin) ? origin : allowedOrigins[0] ?? "";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

Deno.serve(async (req) => {
  const corsHeaders = corsFor(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "Please sign in again." }, 401);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Acts as the member, so RLS and auth.uid() apply.
  const asMember = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await asMember.auth.getUser();
  const user = userData?.user;
  if (userError || !user) return json({ error: "Please sign in again." }, 401);

  const { data: result, error: rpcError } = await asMember.rpc("delete_my_account");
  if (rpcError) return json({ error: rpcError.message }, 400);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // Remove uploaded files, grouped by bucket, in batches.
  const files = ((result as { files?: { bucket: string; name: string }[] })?.files ?? []);
  const byBucket = new Map<string, string[]>();
  for (const f of files) byBucket.set(f.bucket, [...(byBucket.get(f.bucket) ?? []), f.name]);
  for (const [bucket, names] of byBucket) {
    for (let i = 0; i < names.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(names.slice(i, i + 100));
      if (error) {
        console.error("delete-account: storage removal failed", bucket, error.message);
        return json({ error: "Your data was removed, but some files couldn't be deleted yet. Please try again." }, 500);
      }
    }
  }

  // Free the email address and block sign-in, then soft-delete the auth user.
  // A soft delete keeps the row so jobs and ratings that reference it stay valid.
  const { error: updateError } = await admin.auth.admin.updateUserById(user.id, {
    email: `deleted-${user.id}@deleted.invalid`,
    user_metadata: {},
    ban_duration: "876000h",
  });
  if (updateError) {
    console.error("delete-account: could not disable sign-in", updateError.message);
    return json({ error: "Your data was removed, but we couldn't finish closing the account. Please try again." }, 500);
  }
  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id, true);
  if (deleteError) console.error("delete-account: soft delete failed (sign-in is already disabled)", deleteError.message);

  return json({ success: true });
});
