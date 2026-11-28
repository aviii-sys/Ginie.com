/**
 * Builds a notification email. Every dynamic value is HTML-escaped: titles
 * contain job names that members typed.
 */
import type { Config } from "./config.js";
import { signUnsubscribe } from "./tokens.js";

export interface ClaimedEmail {
  notification_id: string;
  recipient_id: string;
  recipient_email: string;
  recipient_name: string | null;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
  /** Resend de-duplicates on this, so a retried claim never sends twice. */
  idempotencyKey: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Only same-site paths written by the database triggers; anything else goes to the dashboard. */
export function safePath(link: string | null): string {
  if (!link || !link.startsWith("/") || link.startsWith("//") || link.includes("\\") || /[\s<>"]/.test(link)) return "/dashboard";
  return link;
}

const BUTTON_LABEL: Record<string, string> = {
  new_offer: "See the offer",
  offer_accepted: "Open the chat",
  job_marked_done: "Review and confirm",
  job_completed: "Leave a rating",
  job_cancelled: "Find another job",
  new_message: "Reply",
  verification_reviewed: "View your profile",
};

export function unsubscribeUrl(config: Config, userId: string): string {
  const params = new URLSearchParams({ u: userId, t: signUnsubscribe(userId, config.unsubscribeSecret) });
  return `${config.publicUrl}/unsubscribe?${params.toString()}`;
}

export function buildEmail(n: ClaimedEmail, config: Config): OutgoingEmail {
  const actionUrl = `${config.siteUrl}${safePath(n.link)}`;
  const unsubscribe = unsubscribeUrl(config, n.recipient_id);
  const greeting = n.recipient_name ? `Hi ${n.recipient_name},` : "Hi,";
  const label = BUTTON_LABEL[n.kind] ?? "Open Ginie";
  const body = n.body ?? "";

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#F7F5FA;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#302442;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F5FA;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border:1px solid #EAE5EF;border-radius:16px;">
        <tr><td style="padding:28px 28px 8px;font-size:22px;font-weight:700;letter-spacing:-0.5px;color:#302442;">Ginie</td></tr>
        <tr><td style="padding:8px 28px 0;font-size:15px;color:#746A7D;">${escapeHtml(greeting)}</td></tr>
        <tr><td style="padding:12px 28px 0;font-size:20px;line-height:1.35;font-weight:600;color:#302442;">${escapeHtml(n.title)}</td></tr>
        ${body ? `<tr><td style="padding:8px 28px 0;font-size:15px;line-height:1.6;color:#302442;">${escapeHtml(body)}</td></tr>` : ""}
        <tr><td style="padding:24px 28px 28px;">
          <a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#493568;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:12px;">${escapeHtml(label)}</a>
        </td></tr>
      </table>
      <p style="max-width:520px;margin:16px auto 0;font-size:12px;line-height:1.6;color:#746A7D;">
        You're getting this because email notifications are on for your Ginie account.
        <a href="${escapeHtml(unsubscribe)}" style="color:#493568;">Unsubscribe</a> ·
        <a href="${escapeHtml(`${config.siteUrl}/profile`)}" style="color:#493568;">Email settings</a>
      </p>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    greeting,
    "",
    n.title,
    body,
    "",
    `${label}: ${actionUrl}`,
    "",
    "You're getting this because email notifications are on for your Ginie account.",
    `Unsubscribe: ${unsubscribe}`,
    `Email settings: ${config.siteUrl}/profile`,
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");

  return {
    to: n.recipient_email,
    subject: n.title.slice(0, 150),
    html,
    text,
    headers: {
      // One-click unsubscribe (RFC 8058), expected by Gmail and Yahoo.
      "List-Unsubscribe": `<${unsubscribe}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    idempotencyKey: `ginie-notification-${n.notification_id}`,
  };
}
