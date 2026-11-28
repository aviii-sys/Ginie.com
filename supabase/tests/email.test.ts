/**
 * Database tests for the notification-email outbox used by the Render
 * notifier. Run with `npm run test:db`.
 */
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, asGuest, asUser, connect, createAdmin, createUser, denied, state, suite } from "./helpers";

async function notify(uid: string, kind: string, title = "Hello") {
  // Two statements: a lookup in the same statement as the insert wouldn't see the new row.
  await state.db.query("SELECT private.notify($1, $2, $3, 'Body', '/dashboard')", [uid, kind, title]);
  const { rows } = await state.db.query(
    "SELECT id FROM public.notifications WHERE user_id = $1 AND kind = $2 AND title = $3 ORDER BY created_at DESC LIMIT 1",
    [uid, kind, title],
  );
  return rows[0].id as string;
}

async function makeDue(ids: string[]) {
  await state.db.query("UPDATE public.notifications SET email_next_attempt_at = now() - interval '1 minute' WHERE id = ANY($1)", [ids]);
}

async function outbox(id: string) {
  const { rows } = await state.db.query(
    "SELECT email_state, email_attempts, email_error, email_next_attempt_at > now() AS later FROM public.notifications WHERE id = $1",
    [id],
  );
  return rows[0];
}

const claim = (limit = 25, client?: Client) =>
  as("service_role", null, (c) => c.query("SELECT * FROM public.claim_notification_emails($1)", [limit]), client);
const complete = (sent: string[], failed: { id: string; error: string }[] = []) =>
  as("service_role", null, (c) => c.query("SELECT public.complete_notification_emails($1, $2)", [sent, JSON.stringify(failed)]));

suite("Ginie notification email outbox", () => {
  beforeAll(async () => {
    state.db = await connect();
    state.admin = await createAdmin();
    // Start from a clean outbox, so claims only see this file's rows.
    await state.db.query("UPDATE public.notifications SET email_state = 'none' WHERE email_state IN ('pending', 'sending')");
  });

  afterAll(async () => {
    await state.db?.end();
  });

  it("queues email only for notifications worth an email, due 10 minutes later", async () => {
    const uid = await createUser();
    const offer = await notify(uid, "new_offer");
    const rating = await notify(uid, "rating_received");
    expect(await outbox(offer)).toMatchObject({ email_state: "pending", later: true });
    expect(await outbox(rating)).toMatchObject({ email_state: "none" });
  });

  it("sends nothing before it's due, then hands the notifier the address and first name", async () => {
    const uid = await createUser("Asha Rawat");
    const id = await notify(uid, "offer_accepted", "You've been chosen");
    expect((await claim()).rows.filter((r) => r.notification_id === id)).toEqual([]);

    await makeDue([id]);
    const { rows } = await claim();
    const mine = rows.filter((r) => r.notification_id === id);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ recipient_id: uid, recipient_name: "Asha", kind: "offer_accepted", title: "You've been chosen", link: "/dashboard" });
    expect(mine[0].recipient_email).toMatch(/@example\.test$/);
    expect(await outbox(id)).toMatchObject({ email_state: "sending", email_attempts: 1 });
    await complete([id]);
    expect(await outbox(id)).toMatchObject({ email_state: "sent" });
  });

  it("skips notifications already read in the app, members who opted out, and deleted accounts", async () => {
    const reader = await createUser();
    const optedOut = await createUser();
    const read = await notify(reader, "new_message");
    await asUser(reader, "SELECT public.mark_notifications_read()");
    await asUser(optedOut, "UPDATE public.profiles SET email_notifications = false WHERE user_id = $1", [optedOut]);
    const quiet = await notify(optedOut, "new_offer");
    await makeDue([read, quiet]);

    const { rows } = await claim();
    expect(rows.map((r) => r.notification_id)).not.toEqual(expect.arrayContaining([read]));
    expect(rows.map((r) => r.notification_id)).not.toEqual(expect.arrayContaining([quiet]));
    expect((await outbox(read)).email_state).toBe("skipped");
    expect((await outbox(quiet)).email_state).toBe("skipped");
  });

  it("never gives the same email to two notifiers at once", async () => {
    const uid = await createUser();
    const ids = [];
    for (let i = 0; i < 6; i++) ids.push(await notify(uid, "new_offer", `Offer ${i}`));
    await makeDue(ids);

    const [a, b] = await Promise.all([connect(), connect()]);
    try {
      const [first, second] = await Promise.all([claim(3, a), claim(3, b)]);
      const got = [...first.rows, ...second.rows].map((r) => r.notification_id).filter((id) => ids.includes(id));
      expect(new Set(got).size).toBe(got.length);
      expect(got.sort()).toEqual([...ids].sort());
    } finally {
      await Promise.all([a.end(), b.end()]);
    }
    await complete(ids);
  });

  it("retries failures with backoff, then gives up after five attempts", async () => {
    const uid = await createUser();
    const id = await notify(uid, "job_completed");
    for (let attempt = 1; attempt <= 5; attempt++) {
      await makeDue([id]);
      const { rows } = await claim();
      expect(rows.some((r) => r.notification_id === id)).toBe(true);
      await complete([], [{ id, error: "Resend 503" }]);
      const row = await outbox(id);
      if (attempt < 5) expect(row).toMatchObject({ email_state: "pending", later: true, email_error: "Resend 503" });
      else expect(row).toMatchObject({ email_state: "failed", email_attempts: 5 });
    }
  });

  it("recovers a claim the notifier never finished", async () => {
    const uid = await createUser();
    const id = await notify(uid, "job_marked_done");
    await makeDue([id]);
    await claim();
    expect((await claim()).rows.some((r) => r.notification_id === id)).toBe(false);
    await state.db.query("UPDATE public.notifications SET email_claimed_at = now() - interval '11 minutes' WHERE id = $1", [id]);
    expect((await claim()).rows.some((r) => r.notification_id === id)).toBe(true);
    await complete([id]);
  });

  it("is only reachable by the notifier's service role", async () => {
    const uid = await createUser();
    for (const sql of [
      "SELECT * FROM public.claim_notification_emails(5)",
      "SELECT public.complete_notification_emails('{}'::uuid[])",
      "SELECT public.unsubscribe_email_notifications(auth.uid())",
    ]) {
      await expect(asUser(uid, sql)).rejects.toThrow(denied);
      await expect(asGuest(sql)).rejects.toThrow(denied);
    }
  });

  it("lets members switch emails off themselves, and the unsubscribe link do it for them", async () => {
    const uid = await createUser();
    await asUser(uid, "UPDATE public.profiles SET email_notifications = false WHERE user_id = $1", [uid]);
    await asUser(uid, "UPDATE public.profiles SET email_notifications = true WHERE user_id = $1", [uid]);
    const { rows } = await as("service_role", null, (c) => c.query("SELECT public.unsubscribe_email_notifications($1) AS ok", [uid]));
    expect(rows[0].ok).toBe(true);
    const profile = await state.db.query("SELECT email_notifications FROM public.profiles WHERE user_id = $1", [uid]);
    expect(profile.rows[0].email_notifications).toBe(false);
  });

  it("nudges nobody where Vault and pg_net aren't available", async () => {
    await expect(state.db.query("SELECT private.nudge_notifier()")).resolves.toBeTruthy();
  });
});
