/**
 * The notifier's HTTP surface:
 *
 *   GET  /health        liveness check for Render
 *   POST /drain         sends every due email; requires x-notifier-secret
 *   GET  /unsubscribe   asks the member to confirm (scanners prefetch links, so GET never changes anything)
 *   POST /unsubscribe   switches the member's notification emails off (also RFC 8058 one-click)
 */
import type { Config } from "./config.js";
import type { Rpc, SendEmail } from "./clients.js";
import { buildEmail, escapeHtml, type ClaimedEmail } from "./email.js";
import { safeEqual, verifyUnsubscribe } from "./tokens.js";

export interface Deps {
  config: Config;
  rpc: Rpc;
  sendEmail: SendEmail;
  sleep?: (ms: number) => Promise<void>;
  log?: (message: string) => void;
}

export interface DrainResult {
  sent: number;
  failed: number;
}

const BATCH = 25;
const MAX_ROUNDS = 20;

const HTML_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
};

function page(title: string, body: string, status = 200): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} · Ginie</title></head>
<body style="margin:0;background:#F7F5FA;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#302442;">
<main style="max-width:440px;margin:64px auto;padding:32px;background:#fff;border:1px solid #EAE5EF;border-radius:16px;">
<p style="margin:0 0 16px;font-size:22px;font-weight:700;">Ginie</p>
<h1 style="font-size:22px;margin:0 0 8px;">${escapeHtml(title)}</h1>${body}</main></body></html>`;
  return new Response(html, { status, headers: HTML_HEADERS });
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export function createApp({ config, rpc, sendEmail, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log }: Deps) {
  let draining: Promise<DrainResult> | null = null;

  async function drainOnce(): Promise<DrainResult> {
    const result: DrainResult = { sent: 0, failed: 0 };
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const batch = (await rpc<ClaimedEmail[]>("claim_notification_emails", { _limit: BATCH })) ?? [];
      if (batch.length === 0) break;

      const sent: string[] = [];
      const failed: { id: string; error: string }[] = [];
      for (const [i, n] of batch.entries()) {
        try {
          await sendEmail(buildEmail(n, config));
          sent.push(n.notification_id);
        } catch (error) {
          failed.push({ id: n.notification_id, error: error instanceof Error ? error.message : String(error) });
        }
        if (i < batch.length - 1) await sleep(config.sendIntervalMs);
      }
      await rpc("complete_notification_emails", { _sent: sent, _failed: failed });
      result.sent += sent.length;
      result.failed += failed.length;
      // Ids only: no addresses or content in logs.
      log(`drain: sent ${sent.length}, failed ${failed.length}${failed.length ? ` (${failed.map((f) => f.id).join(", ")})` : ""}`);
    }
    return result;
  }

  /** Runs at most one drain at a time; concurrent callers share it. */
  function drain(): Promise<DrainResult> {
    if (!draining) {
      draining = drainOnce().finally(() => {
        draining = null;
      });
    }
    return draining;
  }

  async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/health" && req.method === "GET") return json({ ok: true });

    if (url.pathname === "/drain") {
      if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
      if (!safeEqual(req.headers.get("x-notifier-secret") ?? "", config.notifierSecret)) {
        return json({ error: "Unauthorized" }, 401);
      }
      const alreadyRunning = draining !== null;
      // Respond straight away; the database's ping has a short timeout.
      void drain().catch((error) => log(`drain failed: ${error instanceof Error ? error.message : String(error)}`));
      return json({ started: !alreadyRunning, alreadyRunning }, 202);
    }

    if (url.pathname === "/unsubscribe") {
      const userId = url.searchParams.get("u");
      const token = url.searchParams.get("t");
      if (!verifyUnsubscribe(userId, token, config.unsubscribeSecret)) {
        return page("This link isn't valid", `<p style="color:#746A7D;line-height:1.6;">It may be incomplete. You can turn emails off any time in your <a style="color:#493568;" href="${escapeHtml(config.siteUrl)}/profile">Ginie profile</a>.</p>`, 400);
      }
      if (req.method === "GET") {
        return page(
          "Stop notification emails?",
          `<p style="color:#746A7D;line-height:1.6;">You'll still see notifications inside Ginie. You can turn emails back on in your profile.</p>
<form method="post"><button type="submit" style="margin-top:16px;background:#493568;color:#fff;border:0;border-radius:12px;padding:12px 20px;font-size:15px;font-weight:600;cursor:pointer;">Unsubscribe</button></form>`,
        );
      }
      if (req.method === "POST") {
        await rpc("unsubscribe_email_notifications", { _user_id: userId });
        return page(
          "You're unsubscribed",
          `<p style="color:#746A7D;line-height:1.6;">You won't get notification emails from Ginie any more. Changed your mind? Turn them back on in your <a style="color:#493568;" href="${escapeHtml(config.siteUrl)}/profile">profile</a>.</p>`,
        );
      }
      return json({ error: "Method not allowed" }, 405);
    }

    return json({ error: "Not found" }, 404);
  }

  return { handle, drain };
}
