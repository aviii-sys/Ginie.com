/**
 * Database tests for the production hardening migration: rate limits,
 * notifications, reports, account deletion, client error log, ledger
 * reconciliation and storage listing. Run with `npm run test:db`.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  as, asGuest, asUser, balance, bid, connect, createAdmin, createUser, denied, fund,
  jobInProgress, jobStatus, postJob, state, suite,
} from "./helpers";

async function notificationsFor(uid: string, jobId?: string) {
  const { rows } = await state.db.query(
    `SELECT kind, title, body, link, read_at FROM public.notifications
      WHERE user_id = $1 AND ($2::uuid IS NULL OR job_id = $2) ORDER BY created_at, kind`,
    [uid, jobId ?? null],
  );
  return rows as { kind: string; title: string; body: string; link: string; read_at: string | null }[];
}

const kinds = async (uid: string, jobId?: string) => (await notificationsFor(uid, jobId)).map((n) => n.kind);

suite("Ginie production hardening", () => {
  beforeAll(async () => {
    state.db = await connect();
    state.admin = await createAdmin();
  });

  afterAll(async () => {
    await state.db?.end();
  });

  describe("rate limits", () => {
    it("caps job posts at 10 a day", async () => {
      const poster = await createUser();
      await fund(poster, 5);
      for (let i = 0; i < 10; i++) await postJob(poster, 1, { title: `Small favour number ${i + 1}` });
      await expect(postJob(poster, 1, { title: "One too many" })).rejects.toThrow(/too quickly/);
      expect(await balance(poster)).toBe(5);
    });

    it("caps offers at 20 an hour", async () => {
      const helper = await createUser();
      for (let i = 0; i < 20; i++) {
        const poster = await createUser();
        await bid(helper, await postJob(poster, 1));
      }
      const last = await postJob(await createUser(), 1);
      await expect(bid(helper, last)).rejects.toThrow(/too quickly/);
    });

    it("caps chat messages at 20 a minute", async () => {
      const { poster, jobId } = await jobInProgress();
      const send = () => asUser(poster, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'hello')", [jobId, poster]);
      for (let i = 0; i < 20; i++) await send();
      await expect(send()).rejects.toThrow(/too quickly/);
    });

    it("stops rapid verification resubmission", async () => {
      const uid = await createUser();
      const submit = () =>
        asUser(uid, "SELECT public.submit_verification('Asha Rawat', '1234', $1 || '/aadhaar-front.jpg', $1 || '/aadhaar-back.jpg')", [uid]);
      await submit();
      await expect(submit()).rejects.toThrow(/too quickly/);
    });
  });

  describe("notifications", () => {
    it("follow a job from offer to completion, once per event", async () => {
      const poster = await createUser("Asha Rawat");
      const helper = await createUser("Ravi Bisht");
      const rival = await createUser("Meera Negi");
      const jobId = await postJob(poster, 5, { title: "Fix a leaking tap" });

      const bidId = await bid(helper, jobId);
      await bid(rival, jobId);
      const offers = await notificationsFor(poster, jobId);
      expect(offers.map((n) => n.kind)).toEqual(["new_offer", "new_offer"]);
      expect(offers[0]).toMatchObject({ title: "New offer on “Fix a leaking tap”", link: `/job/${jobId}` });

      await asUser(poster, "SELECT public.select_helper($1, $2)", [jobId, bidId]);
      expect(await kinds(helper, jobId)).toEqual(["offer_accepted"]);
      expect(await kinds(rival, jobId)).toEqual(["offer_declined"]);

      // Marking done also posts a chat message; the poster should get one notification, not two.
      await asUser(helper, "SELECT public.mark_job_done($1)", [jobId]);
      const afterDone = await kinds(poster, jobId);
      expect(afterDone.filter((k) => k === "job_marked_done")).toHaveLength(1);
      expect(afterDone).not.toContain("new_message");

      await asUser(poster, "SELECT public.confirm_completion($1)", [jobId]);
      const done = await notificationsFor(helper, jobId);
      expect(done.map((n) => n.kind)).toEqual(["offer_accepted", "job_completed"]);
      expect(done[1].body).toContain("5 credits");

      await asUser(poster, "SELECT public.submit_rating($1, 5, 'Brilliant')", [jobId]);
      expect(await kinds(helper, jobId)).toContain("rating_received");
    });

    it("collapse chat messages into one unread notification per conversation", async () => {
      const { poster, helper, jobId } = await jobInProgress();
      const send = (from: string) =>
        asUser(from, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'hi')", [jobId, from]);

      await send(poster);
      await send(poster);
      expect((await kinds(helper, jobId)).filter((k) => k === "new_message")).toHaveLength(1);

      await asUser(helper, "SELECT public.mark_notifications_read()");
      await send(poster);
      expect((await kinds(helper, jobId)).filter((k) => k === "new_message")).toHaveLength(2);
    });

    it("tell bidders when a job is cancelled, not that someone else was chosen", async () => {
      const poster = await createUser();
      const helper = await createUser();
      const jobId = await postJob(poster, 2);
      await bid(helper, jobId);
      await asUser(poster, "SELECT public.cancel_job($1)", [jobId]);
      expect(await kinds(helper, jobId)).toEqual(["job_cancelled"]);
    });

    it("cover verification reviews and granted credits", async () => {
      const uid = await createUser();
      await asUser(uid, "SELECT public.submit_verification('Asha Rawat', '1234', $1 || '/f.jpg', $1 || '/b.jpg')", [uid]);
      const { rows } = await state.db.query("SELECT id FROM public.verifications WHERE user_id = $1", [uid]);
      await asUser(state.admin, "SELECT public.admin_review_verification($1, 'approved')", [rows[0].id]);
      await fund(uid, 3);
      expect(await kinds(uid)).toEqual(expect.arrayContaining(["verification_reviewed", "credits_granted"]));
    });

    it("are private, read-only, and can only be marked read by their owner", async () => {
      const { poster, helper, jobId } = await jobInProgress();
      await asUser(helper, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'hi')", [jobId, helper]);
      const outsider = await createUser();

      expect((await asUser(outsider, "SELECT * FROM public.notifications WHERE user_id = $1", [poster])).rows).toEqual([]);
      await expect(asGuest("SELECT * FROM public.notifications")).rejects.toThrow(denied);
      await expect(
        asUser(outsider, "INSERT INTO public.notifications (user_id, kind, title) VALUES ($1, 'new_message', 'fake')", [poster]),
      ).rejects.toThrow(denied);

      const marked = await asUser(outsider, "SELECT public.mark_notifications_read() AS n");
      expect(marked.rows[0].n).toBe(0);
      expect((await notificationsFor(poster, jobId)).every((n) => n.read_at === null)).toBe(true);

      const own = await asUser(poster, "SELECT public.mark_notifications_read() AS n");
      expect(own.rows[0].n).toBeGreaterThan(0);
    });
  });

  describe("reports", () => {
    it("let members report a job once, alert admins, and stay private", async () => {
      const poster = await createUser();
      const reporter = await createUser();
      const other = await createUser();
      const jobId = await postJob(poster, 1);

      await expect(asGuest("SELECT public.submit_report('job', $1, 'spam')", [jobId])).rejects.toThrow(denied);
      await expect(asUser(poster, "SELECT public.submit_report('job', $1, 'spam')", [jobId])).rejects.toThrow(/can't be reported/);

      await asUser(reporter, "SELECT public.submit_report('job', $1, 'scam', 'Asked me to pay cash first')", [jobId]);
      await expect(asUser(reporter, "SELECT public.submit_report('job', $1, 'scam')", [jobId])).rejects.toThrow(/already reported/);

      expect(await kinds(state.admin)).toContain("report_received");
      expect((await asUser(reporter, "SELECT id FROM public.reports")).rows).toHaveLength(1);
      expect((await asUser(other, "SELECT id FROM public.reports WHERE target_id = $1", [jobId])).rows).toEqual([]);
      await expect(asUser(reporter, "INSERT INTO public.reports (reporter_id, target_type, target_id, reason) VALUES ($1, 'job', $2, 'spam')", [reporter, jobId])).rejects.toThrow(denied);
    });

    it("only let people in a conversation report its messages", async () => {
      const { poster, helper, jobId } = await jobInProgress();
      const outsider = await createUser();
      const { rows } = await asUser(helper, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'rude') RETURNING id", [jobId, helper]);
      const messageId = rows[0].id;

      await expect(asUser(outsider, "SELECT public.submit_report('message', $1, 'inappropriate')", [messageId])).rejects.toThrow(/can't be reported/);
      await expect(asUser(helper, "SELECT public.submit_report('message', $1, 'inappropriate')", [messageId])).rejects.toThrow(/can't be reported/);
      await expect(asUser(poster, "SELECT public.submit_report('message', $1, 'inappropriate')", [messageId])).resolves.toBeTruthy();

      // Admins can't read the chat, so the report keeps what was said.
      const { rows: reports } = await asUser(state.admin, "SELECT snapshot, target_owner_id FROM public.reports WHERE target_id = $1", [messageId]);
      expect(reports).toEqual([{ snapshot: "rude", target_owner_id: helper }]);
    });

    it("are resolved only by admins, once, with an audit entry", async () => {
      const reporter = await createUser();
      const target = await createUser();
      const { rows } = await asUser(reporter, "SELECT public.submit_report('user', $1, 'unsafe') AS id", [target]);
      const reportId = rows[0].id;

      await expect(asUser(reporter, "SELECT public.admin_resolve_report($1, 'dismissed')", [reportId])).rejects.toThrow(/Admin access required/);
      await asUser(state.admin, "SELECT public.admin_resolve_report($1, 'resolved', 'Spoke to the member')", [reportId]);
      await expect(asUser(state.admin, "SELECT public.admin_resolve_report($1, 'dismissed')", [reportId])).rejects.toThrow(/already been closed/);

      const log = await state.db.query("SELECT action FROM public.admin_logs WHERE target_id = $1", [reportId]);
      expect(log.rows.map((r) => r.action)).toEqual(["resolved_report"]);
    });

    it("are capped at 10 a day per member", async () => {
      const reporter = await createUser();
      for (let i = 0; i < 10; i++) {
        await asUser(reporter, "SELECT public.submit_report('user', $1, 'spam')", [await createUser()]);
      }
      await expect(asUser(reporter, "SELECT public.submit_report('user', $1, 'spam')", [await createUser()])).rejects.toThrow(/too quickly/);
    });
  });

  describe("account deletion", () => {
    it("waits until jobs in progress are finished", async () => {
      const { helper } = await jobInProgress();
      await expect(asUser(helper, "SELECT public.delete_my_account()")).rejects.toThrow(/jobs in progress/);
      await expect(asGuest("SELECT public.delete_my_account()")).rejects.toThrow(denied);
    });

    it("refunds open jobs, removes personal data and hides the member everywhere", async () => {
      const member = await createUser("Kabir Thapa");
      const neighbour = await createUser("Asha Rawat");

      // History that other people rely on: a completed job where the member helped and was rated.
      const pastJob = await postJob(neighbour, 2, { title: "Past favour" });
      await asUser(neighbour, "SELECT public.select_helper($1, $2)", [pastJob, await bid(member, pastJob)]);
      await asUser(member, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'My number is 98xxxxxx')", [pastJob, member]);
      await asUser(neighbour, "SELECT public.confirm_completion($1)", [pastJob]);
      await asUser(member, "SELECT public.submit_rating($1, 4, 'Kind and patient neighbour')", [pastJob]);

      const openJob = await postJob(member, 3, { title: "Open request" });
      const otherJob = await postJob(neighbour, 1, { title: "Neighbour's request" });
      await bid(member, otherJob);
      await asUser(member, "INSERT INTO storage.objects (bucket_id, name) VALUES ('aadhaar-docs', $1 || '/front.jpg'), ('avatars', $1 || '/avatar.png')", [member]);
      await asUser(member, "SELECT public.submit_verification('Kabir Thapa', '9876', $1 || '/front.jpg', $1 || '/back.jpg')", [member]);
      const before = await balance(member);

      const { rows } = await asUser(member, "SELECT public.delete_my_account() AS result");
      const files = rows[0].result.files.map((f: { bucket: string; name: string }) => `${f.bucket}:${f.name}`);
      expect(files).toEqual(expect.arrayContaining([`aadhaar-docs:${member}/front.jpg`, `avatars:${member}/avatar.png`]));

      expect(await jobStatus(openJob)).toBe("cancelled");
      expect(await balance(member)).toBe(before + 3);
      expect((await state.db.query("SELECT 1 FROM public.bids WHERE helper_id = $1 AND job_id = $2", [member, otherJob])).rows).toEqual([]);
      expect((await state.db.query("SELECT content FROM public.messages WHERE sender_id = $1", [member])).rows).toEqual([{ content: "[message removed]" }]);
      expect((await state.db.query("SELECT stars, review FROM public.ratings WHERE rater_id = $1", [member])).rows).toEqual([{ stars: 4, review: "" }]);
      expect((await state.db.query("SELECT 1 FROM public.verifications WHERE user_id = $1", [member])).rows).toEqual([]);

      const profile = await state.db.query("SELECT full_name, bio, location_lat, is_deleted, deleted_at FROM public.profiles WHERE user_id = $1", [member]);
      expect(profile.rows[0]).toMatchObject({ full_name: "Former member", bio: "", location_lat: null, is_deleted: true });
      expect(profile.rows[0].deleted_at).not.toBeNull();
      expect((await asGuest("SELECT 1 FROM public.public_profiles WHERE user_id = $1", [member])).rows).toEqual([]);

      // The neighbour's completed job and the rating the member received survive.
      expect(await jobStatus(pastJob)).toBe("completed");

      await expect(postJob(member, 1)).rejects.toThrow(/suspended/);
      // Safe to run again if a later step (file removal, sign-in disable) failed.
      await expect(asUser(member, "SELECT public.delete_my_account()")).resolves.toBeTruthy();
    });
  });

  describe("client error log", () => {
    it("accepts reports from anyone, strips query strings, and only admins can read it", async () => {
      await asGuest("SELECT public.log_client_error('TypeError: x is undefined', 'at foo', '/jobs?q=my+address#top', 'v1')");
      await expect(asGuest("SELECT * FROM public.client_errors")).rejects.toThrow(denied);

      const member = await createUser();
      expect((await asUser(member, "SELECT * FROM public.client_errors")).rows).toEqual([]);
      const { rows } = await asUser(state.admin, "SELECT path FROM public.client_errors WHERE message = 'TypeError: x is undefined'");
      expect(rows).toEqual([{ path: "/jobs" }]);
    });

    it("quietly throttles a noisy member", async () => {
      const member = await createUser();
      for (let i = 0; i < 25; i++) await asUser(member, "SELECT public.log_client_error('loop')");
      const { rows } = await state.db.query("SELECT count(*)::int AS n FROM public.client_errors WHERE user_id = $1", [member]);
      expect(rows[0].n).toBe(20);
    });
  });

  describe("ledger reconciliation", () => {
    it("records opening balances for pre-ledger history without changing anyone's credits", async () => {
      const member = await createUser();
      // Simulates a balance written before the ledger existed.
      await state.db.query("UPDATE public.profiles SET credits_balance = credits_balance + 7 WHERE user_id = $1", [member]);

      const report = await asUser(state.admin, "SELECT user_id, difference FROM public.admin_ledger_report() WHERE user_id = $1", [member]);
      expect(report.rows).toEqual([{ user_id: member, difference: 7 }]);
      await expect(asUser(member, "SELECT * FROM public.admin_ledger_report()")).rejects.toThrow(/Admin access required/);

      await asUser(state.admin, "SELECT public.admin_reconcile_ledger()");
      expect(await balance(member)).toBe(17);
      const after = await asUser(state.admin, "SELECT count(*)::int AS n FROM public.admin_ledger_report()");
      expect(after.rows[0].n).toBe(0);
      const tx = await state.db.query("SELECT type, amount, balance_after FROM public.transactions WHERE user_id = $1 AND type = 'opening_balance'", [member]);
      expect(tx.rows).toEqual([{ type: "opening_balance", amount: 7, balance_after: 17 }]);
    });
  });

  describe("storage listing", () => {
    it("lets members see only their own uploads in public buckets", async () => {
      const owner = await createUser();
      const other = await createUser();
      await asUser(owner, "INSERT INTO storage.objects (bucket_id, name) VALUES ('job-images', $1 || '/a.jpg')", [owner]);

      const own = await asUser(owner, "SELECT name FROM storage.objects WHERE bucket_id = 'job-images' AND name LIKE $1 || '/%'", [owner]);
      expect(own.rows).toHaveLength(1);
      expect((await asUser(other, "SELECT name FROM storage.objects WHERE bucket_id = 'job-images'")).rows).toEqual([]);
      expect((await asGuest("SELECT name FROM storage.objects WHERE bucket_id IN ('job-images', 'avatars', 'portfolio')")).rows).toEqual([]);
    });
  });

  it("keeps every balance equal to its ledger after all of the above", async () => {
    const { rows } = await asUser(state.admin, "SELECT count(*)::int AS n FROM public.admin_ledger_report()");
    expect(rows[0].n).toBe(0);
  });

  it("can still run alongside the first migration's guarantees", async () => {
    const { poster, helper, jobId } = await jobInProgress(4);
    await asUser(poster, "SELECT public.confirm_completion($1)", [jobId]);
    expect(await balance(helper)).toBe(14);
    await expect(as("authenticated", helper, (c) => c.query("UPDATE public.profiles SET credits_balance = 1000 WHERE user_id = $1", [helper]))).rejects.toThrow(denied);
  });
});
