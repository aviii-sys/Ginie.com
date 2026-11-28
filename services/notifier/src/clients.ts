/** Thin fetch clients for Supabase (PostgREST RPC) and Resend. No SDKs needed. */
import type { Config } from "./config.js";
import type { OutgoingEmail } from "./email.js";

export type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;
export type SendEmail = (email: OutgoingEmail) => Promise<void>;

export function supabaseRpc(config: Config, fetchImpl: typeof fetch = fetch): Rpc {
  return async <T>(fn: string, args: Record<string, unknown>) => {
    const headers: Record<string, string> = { "Content-Type": "application/json", apikey: config.serviceKey };
    // Legacy JWT keys also go in Authorization; new sb_secret_ keys go in apikey only.
    if (!config.serviceKey.startsWith("sb_secret_")) headers.Authorization = `Bearer ${config.serviceKey}`;
    const res = await fetchImpl(`${config.supabaseUrl}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers,
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`Supabase ${fn} failed with ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  };
}

export function resendSender(config: Config, fetchImpl: typeof fetch = fetch): SendEmail {
  return async (email) => {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": email.idempotencyKey,
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: email.headers,
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  };
}
