// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { loadConfig, type Config } from "../src/config";
import { signUnsubscribe, verifyUnsubscribe } from "../src/tokens";
import { buildEmail, escapeHtml, safePath, type ClaimedEmail } from "../src/email";
import { createApp } from "../src/app";
import { resendSender, supabaseRpc } from "../src/clients";

const SECRET = "n".repeat(40);
const config: Config = {
  supabaseUrl: "https://abc.supabase.co",
  serviceKey: "service-key",
  resendApiKey: "re_test",
  emailFrom: "Ginie <notifications@ginie.example>",
  siteUrl: "https://ginie.vercel.app",
  publicUrl: "https://ginie-notifier.onrender.com",
  notifierSecret: SECRET,
  unsubscribeSecret: "u".repeat(40),
  sendIntervalMs: 0,
  port: 10000,
};
const USER = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

const claimed = (over: Partial<ClaimedEmail> = {}): ClaimedEmail => ({
  notification_id: crypto.randomUUID(),
  recipient_id: USER,
  recipient_email: "asha@example.test",
  recipient_name: "Asha",
  kind: "new_offer",
  title: "New offer on “Fix a tap”",
  body: "Ravi offered to help.",
  link: "/job/123",
  ...over,
});

function setup(batches: ClaimedEmail[][], failFor: Set<string> = new Set()) {
  const queue = [...batches];
  const rpc = vi.fn(async (fn: string, _args: Record<string, unknown>) => {
    if (fn === "claim_notification_emails") return queue.shift() ?? [];
    return null;
  });
  const sendEmail = vi.fn(async (email: { idempotencyKey: string }) => {
    if ([...failFor].some((id) => email.idempotencyKey.endsWith(id))) throw new Error("Resend 503");
  });
  const app = createApp({ config, rpc: rpc as never, sendEmail, sleep: async () => {}, log: () => {} });
  return { app, rpc, sendEmail };
}

describe("unsubscribe tokens", () => {
  it("verify only for the member they were made for", () => {
    const token = signUnsubscribe(USER, config.unsubscribeSecret);
    expect(verifyUnsubscribe(USER, token, config.unsubscribeSecret)).toBe(true);
    expect(verifyUnsubscribe("00000000-0000-4000-8000-000000000000", token, config.unsubscribeSecret)).toBe(false);
    expect(verifyUnsubscribe(USER, `${token}x`, config.unsubscribeSecret)).toBe(false);
    expect(verifyUnsubscribe(USER, token, "other-secret".repeat(4))).toBe(false);
    expect(verifyUnsubscribe("not-a-uuid", token, config.unsubscribeSecret)).toBe(false);
  });
});

describe("email content", () => {
  it("escapes everything members typed", () => {
    const email = buildEmail(claimed({ title: 'New offer on "<script>alert(1)</script>"', body: "<img src=x onerror=1>", recipient_name: "<b>Eve</b>" }), config);
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).not.toContain("<b>Eve</b>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(escapeHtml(`"'&<>`)).toBe("&quot;&#39;&amp;&lt;&gt;");
  });

  it("links only to Ginie, never to an injected destination", () => {
    expect(safePath("/job/1")).toBe("/job/1");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil", "javascript:alert(1)", null, "/a b"]) {
      expect(safePath(bad)).toBe("/dashboard");
    }
    expect(buildEmail(claimed({ link: "//evil.example" }), config).html).toContain("https://ginie.vercel.app/dashboard");
  });

  it("includes a signed one-click unsubscribe link and an idempotency key", () => {
    const n = claimed();
    const email = buildEmail(n, config);
    expect(email.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(email.headers["List-Unsubscribe"]).toContain(`https://ginie-notifier.onrender.com/unsubscribe?u=${USER}&t=`);
    expect(email.text).toContain("See the offer: https://ginie.vercel.app/job/123");
    expect(email.idempotencyKey).toBe(`ginie-notification-${n.notification_id}`);
    expect(email.to).toBe("asha@example.test");
  });
});

describe("HTTP app", () => {
  it("answers health checks and nothing it doesn't know", async () => {
    const { app } = setup([]);
    expect((await app.handle(new Request("http://x/health"))).status).toBe(200);
    expect((await app.handle(new Request("http://x/admin"))).status).toBe(404);
  });

  it("refuses to drain without the shared secret", async () => {
    const { app, rpc } = setup([[claimed()]]);
    for (const headers of [{}, { "x-notifier-secret": "wrong" }, { "x-notifier-secret": `${SECRET}x` }]) {
      const res = await app.handle(new Request("http://x/drain", { method: "POST", headers }));
      expect(res.status).toBe(401);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sends every due email, records failures for retry, and stops when the outbox is empty", async () => {
    const ok1 = claimed();
    const ok2 = claimed();
    const bad = claimed();
    const { app, rpc, sendEmail } = setup([[ok1, bad], [ok2]], new Set([bad.notification_id]));

    const res = await app.handle(new Request("http://x/drain", { method: "POST", headers: { "x-notifier-secret": SECRET } }));
    expect(res.status).toBe(202);
    const result = await app.drain();
    expect(result).toEqual({ sent: 2, failed: 1 });
    expect(sendEmail).toHaveBeenCalledTimes(3);

    const completes = rpc.mock.calls.filter(([fn]) => fn === "complete_notification_emails").map(([, args]) => args);
    expect(completes[0]).toEqual({ _sent: [ok1.notification_id], _failed: [{ id: bad.notification_id, error: "Resend 503" }] });
    expect(completes[1]).toEqual({ _sent: [ok2.notification_id], _failed: [] });
    expect(rpc.mock.calls.filter(([fn]) => fn === "claim_notification_emails")).toHaveLength(3);
  });

  it("runs one drain at a time, however many pings arrive", async () => {
    const { app, rpc } = setup([[claimed()]]);
    const [a, b] = [app.drain(), app.drain()];
    expect(a).toBe(b);
    await a;
    expect(rpc.mock.calls.filter(([fn]) => fn === "claim_notification_emails")).toHaveLength(2);
  });

  it("only unsubscribes on POST with a valid signed link", async () => {
    const { app, rpc } = setup([]);
    const url = `http://x/unsubscribe?u=${USER}&t=${signUnsubscribe(USER, config.unsubscribeSecret)}`;

    const get = await app.handle(new Request(url));
    expect(get.status).toBe(200);
    expect(await get.text()).toContain("<form method=\"post\">");
    expect(rpc).not.toHaveBeenCalled();

    const forged = await app.handle(new Request(`http://x/unsubscribe?u=${USER}&t=forged`, { method: "POST" }));
    expect(forged.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();

    const post = await app.handle(new Request(url, { method: "POST", body: "List-Unsubscribe=One-Click" }));
    expect(post.status).toBe(200);
    expect(post.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(rpc).toHaveBeenCalledWith("unsubscribe_email_notifications", { _user_id: USER });
  });
});

describe("clients", () => {
  it("calls Supabase RPC with the service key and Resend with an idempotency key", async () => {
    const fetchMock = vi.fn(async () => new Response("[]", { status: 200 }));
    await supabaseRpc(config, fetchMock as never)("claim_notification_emails", { _limit: 25 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://abc.supabase.co/rest/v1/rpc/claim_notification_emails");
    expect((init.headers as Record<string, string>).apikey).toBe("service-key");

    const resendFetch = vi.fn(async () => new Response("{}", { status: 200 }));
    await resendSender(config, resendFetch as never)(buildEmail(claimed(), config));
    const [rUrl, rInit] = resendFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(rUrl).toBe("https://api.resend.com/emails");
    expect((rInit.headers as Record<string, string>)["Idempotency-Key"]).toMatch(/^ginie-notification-/);
  });

  it("surfaces Resend errors so the email is retried", async () => {
    const failing = vi.fn(async () => new Response("rate limited", { status: 429 }));
    await expect(resendSender(config, failing as never)(buildEmail(claimed(), config))).rejects.toThrow("Resend 429");
  });
});

describe("configuration", () => {
  it("names what's missing without echoing secrets", () => {
    expect(() => loadConfig({ RESEND_API_KEY: "re_secret_value" })).toThrow(/Missing configuration: SUPABASE_URL/);
    try {
      loadConfig({ RESEND_API_KEY: "re_secret_value" });
    } catch (error) {
      expect(String(error)).not.toContain("re_secret_value");
    }
  });

  it("rejects short secrets and non-https URLs", () => {
    const env = {
      SUPABASE_URL: "http://abc.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k", RESEND_API_KEY: "r", EMAIL_FROM: "Ginie <a@b.c>",
      SITE_URL: "https://ginie.vercel.app", RENDER_EXTERNAL_URL: "https://n.onrender.com", NOTIFIER_SECRET: "short", UNSUBSCRIBE_SECRET: "u".repeat(40),
    };
    expect(() => loadConfig(env)).toThrow(/SUPABASE_URL must be an https origin.*NOTIFIER_SECRET must be at least 32/);
  });
});
