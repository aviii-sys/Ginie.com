/**
 * Database security tests for Ginie: the guarantees from the first security
 * migration. Run with `npm run test:db`.
 */
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  as, asGuest, asUser, balance, bid, connect, createAdmin, createUser, denied, fund,
  jobInProgress, jobStatus, postJob, state, suite,
} from "./helpers";

suite("Ginie database security", () => {
  beforeAll(async () => {
    state.db = await connect();
    state.admin = await createAdmin();
  });

  afterAll(async () => {
    await state.db?.end();
  });

  describe("signup", () => {
    it("creates a profile, a default role and a ledger entry for the signup bonus", async () => {
      const uid = await createUser("Asha");
      const { rows: roles } = await state.db.query("SELECT role FROM public.user_roles WHERE user_id = $1", [uid]);
      expect(roles.map((r) => r.role)).toEqual(["help_seeker"]);
      const { rows: tx } = await state.db.query(
        "SELECT type, amount, balance_after FROM public.transactions WHERE user_id = $1",
        [uid],
      );
      expect(tx).toEqual([{ type: "signup_bonus", amount: 10, balance_after: 10 }]);
      expect(await balance(uid)).toBe(10);
    });

    it("honours a requested community role but never grants admin from signup metadata", async () => {
      const helper = await createUser("Helper", { role: "helper" });
      const sneaky = await createUser("Sneaky", { role: "admin" });
      const { rows } = await state.db.query(
        "SELECT user_id, role FROM public.user_roles WHERE user_id IN ($1, $2) ORDER BY role",
        [helper, sneaky],
      );
      expect(rows).toEqual(
        expect.arrayContaining([
          { user_id: helper, role: "helper" },
          { user_id: sneaky, role: "help_seeker" },
        ]),
      );
      const { rows: isAdmin } = await asUser(sneaky, "SELECT public.is_admin() AS v");
      expect(isAdmin[0].v).toBe(false);
    });
  });

  describe("guests (anon)", () => {
    it("can read the public views, public ratings and community stats", async () => {
      const poster = await createUser("Poster");
      await postJob(poster, 3);
      const jobs = await asGuest("SELECT id, title, poster_name FROM public.public_jobs");
      expect(jobs.rows.length).toBeGreaterThan(0);
      const helpers = await asGuest("SELECT user_id, full_name FROM public.public_profiles");
      expect(helpers.rows.length).toBeGreaterThan(0);
      await expect(asGuest("SELECT * FROM public.ratings")).resolves.toBeTruthy();
      const stats = await asGuest("SELECT public.get_community_stats() AS s");
      expect(stats.rows[0].s).toHaveProperty("open_jobs");
    });

    it.each([
      "profiles", "jobs", "bids", "messages", "escrow", "transactions",
      "verifications", "user_roles", "admin_logs",
    ])("cannot read the %s table", async (table) => {
      await expect(asGuest(`SELECT * FROM public.${table}`)).rejects.toThrow(denied);
    });

    it("cannot see private profile columns through the public view", async () => {
      const { fields } = await asGuest("SELECT * FROM public.public_profiles LIMIT 1");
      const columns = fields.map((f) => f.name);
      for (const secret of ["credits_balance", "is_deleted", "location_lat", "location_lng", "location"]) {
        expect(columns).not.toContain(secret);
      }
    });

    it("cannot write through the public views", async () => {
      // public_profiles reads a single table, so Postgres would let it be
      // updated straight through to profiles if the privilege were granted.
      await expect(asGuest("UPDATE public.public_profiles SET rating = 5")).rejects.toThrow(denied);
      await expect(asGuest("DELETE FROM public.public_jobs")).rejects.toThrow(/permission denied|cannot delete from view/);

      const { rows } = await state.db.query(`
        SELECT grantee, table_name, privilege_type
          FROM information_schema.role_table_grants
         WHERE table_schema = 'public'
           AND table_name IN ('public_profiles', 'public_jobs')
           AND grantee IN ('anon', 'authenticated')
         ORDER BY 1, 2, 3`);
      expect(rows.every((r) => r.privilege_type === "SELECT")).toBe(true);
      expect(rows).toHaveLength(4);
    });

    it.each([
      ["post_job", "SELECT public.post_job('Title here', '', 'Other', _credit_reward => 1)"],
      ["place_bid", "SELECT public.place_bid(gen_random_uuid(), 'hi')"],
      ["confirm_completion", "SELECT public.confirm_completion(gen_random_uuid())"],
      ["grant_daily_credits", "SELECT public.grant_daily_credits()"],
    ])("cannot call %s", async (_name, sql) => {
      await expect(asGuest(sql)).rejects.toThrow(denied);
    });

    it("only ever sees approximate coordinates", async () => {
      const helper = await createUser("Helper");
      await asUser(helper, "UPDATE public.profiles SET location_lat = 28.613912, location_lng = 77.209023, is_available = true WHERE user_id = $1", [helper]);
      const { rows } = await asGuest("SELECT approx_lat, approx_lng FROM public.public_profiles WHERE user_id = $1", [helper]);
      expect(rows[0]).toEqual({ approx_lat: 28.61, approx_lng: 77.21 });

      await asUser(helper, "UPDATE public.profiles SET is_available = false WHERE user_id = $1", [helper]);
      const hidden = await asGuest("SELECT approx_lat, approx_lng FROM public.public_profiles WHERE user_id = $1", [helper]);
      expect(hidden.rows[0]).toEqual({ approx_lat: null, approx_lng: null });
    });

    it("never receives a precise job location, because only a rounded point is stored", async () => {
      const poster = await createUser("Poster");
      const jobId = await postJob(poster, 2, { lat: 30.316512, lng: 78.032189 });
      const { rows } = await state.db.query("SELECT location_lat, location_lng FROM public.jobs WHERE id = $1", [jobId]);
      expect(rows[0]).toEqual({ location_lat: 30.32, location_lng: 78.03 });
      const pub = await asGuest("SELECT approx_lat, approx_lng FROM public.public_jobs WHERE id = $1", [jobId]);
      expect(pub.rows[0]).toEqual({ approx_lat: 30.32, approx_lng: 78.03 });
    });

    it("does not list cancelled jobs or jobs from suspended members", async () => {
      const poster = await createUser("Poster");
      const cancelled = await postJob(poster, 1);
      await asUser(poster, "SELECT public.cancel_job($1)", [cancelled]);
      const suspendedPoster = await createUser("Suspended");
      const hiddenJob = await postJob(suspendedPoster, 1);
      await asUser(state.admin, "SELECT public.admin_set_user_suspended($1, true)", [suspendedPoster]);

      const { rows } = await asGuest("SELECT id FROM public.public_jobs WHERE id IN ($1, $2)", [cancelled, hiddenJob]);
      expect(rows).toEqual([]);
    });
  });

  describe("profiles and roles", () => {
    it("lets members edit their public profile fields", async () => {
      const uid = await createUser();
      await asUser(uid, "UPDATE public.profiles SET bio = 'I fix bikes' WHERE user_id = $1", [uid]);
      const { rows } = await state.db.query("SELECT bio FROM public.profiles WHERE user_id = $1", [uid]);
      expect(rows[0].bio).toBe("I fix bikes");
    });

    it.each([
      ["credits_balance", "99999"],
      ["rating", "5"],
      ["completed_jobs", "500"],
      ["is_deleted", "true"],
    ])("stops a member editing their own %s", async (column, value) => {
      const uid = await createUser();
      await expect(
        asUser(uid, `UPDATE public.profiles SET ${column} = ${value} WHERE user_id = $1`, [uid]),
      ).rejects.toThrow(denied);
      expect(await balance(uid)).toBe(10);
    });

    it("stops a member reading or editing someone else's profile row", async () => {
      const me = await createUser();
      const other = await createUser();
      const read = await asUser(me, "SELECT * FROM public.profiles WHERE user_id = $1", [other]);
      expect(read.rows).toEqual([]);
      const write = await asUser(me, "UPDATE public.profiles SET bio = 'hacked' WHERE user_id = $1", [other]);
      expect(write.rowCount).toBe(0);
    });

    it("stops a member assigning themselves admin", async () => {
      const uid = await createUser();
      await expect(
        asUser(uid, "INSERT INTO public.user_roles (user_id, role) VALUES ($1, 'admin')", [uid]),
      ).rejects.toThrow(denied);
      await expect(
        asUser(uid, "UPDATE public.user_roles SET role = 'admin' WHERE user_id = $1", [uid]),
      ).rejects.toThrow(denied);
    });

    it("stops a member creating extra profiles", async () => {
      const uid = await createUser();
      await expect(
        asUser(uid, "INSERT INTO public.profiles (user_id, credits_balance) VALUES ($1, 1000)", [uid]),
      ).rejects.toThrow(denied);
    });

    it("blocks suspended members at the database, not just in the UI", async () => {
      const uid = await createUser();
      await asUser(state.admin, "SELECT public.admin_set_user_suspended($1, true)", [uid]);
      await expect(postJob(uid, 1)).rejects.toThrow(/suspended/);
      await expect(
        asUser(uid, "UPDATE public.profiles SET bio = 'back again' WHERE user_id = $1", [uid]),
      ).resolves.toMatchObject({ rowCount: 0 });
      await expect(
        asUser(uid, "UPDATE public.profiles SET is_deleted = false WHERE user_id = $1", [uid]),
      ).rejects.toThrow(denied);
    });
  });

  describe("verification", () => {
    async function submit(uid: string) {
      await asUser(
        uid,
        "SELECT public.submit_verification('Asha Rawat', '1234', $1 || '/aadhaar-front.jpg', $1 || '/aadhaar-back.jpg')",
        [uid],
      );
    }

    it("stops members approving their own verification", async () => {
      const uid = await createUser();
      await submit(uid);
      await expect(
        asUser(uid, "UPDATE public.verifications SET status = 'approved' WHERE user_id = $1", [uid]),
      ).rejects.toThrow(denied);
      await expect(
        asUser(uid, "INSERT INTO public.verifications (user_id, status) VALUES ($1, 'approved')", [uid]),
      ).rejects.toThrow(denied);
      const { rows } = await state.db.query("SELECT status, aadhaar_number_masked FROM public.verifications WHERE user_id = $1", [uid]);
      expect(rows[0]).toEqual({ status: "pending", aadhaar_number_masked: "XXXX-XXXX-1234" });
    });

    it("rejects document paths outside the member's own folder", async () => {
      const uid = await createUser();
      const other = await createUser();
      await expect(
        asUser(uid, "SELECT public.submit_verification('Asha', '1234', $1 || '/a.jpg', $1 || '/b.jpg')", [other]),
      ).rejects.toThrow(/uploaded through Ginie/);
    });

    it("only admins can review, every review is logged, and approval freezes the documents", async () => {
      const uid = await createUser();
      await submit(uid);
      const { rows: v } = await state.db.query("SELECT id FROM public.verifications WHERE user_id = $1", [uid]);

      const outsider = await createUser();
      await expect(
        asUser(outsider, "SELECT public.admin_review_verification($1, 'approved')", [v[0].id]),
      ).rejects.toThrow(/Admin access required/);

      await asUser(state.admin, "SELECT public.admin_review_verification($1, 'approved')", [v[0].id]);
      const { rows: pub } = await asGuest("SELECT is_verified FROM public.public_profiles WHERE user_id = $1", [uid]);
      expect(pub[0].is_verified).toBe(true);
      const { rows: logs } = await state.db.query("SELECT action FROM public.admin_logs WHERE target_id = $1", [v[0].id]);
      expect(logs.map((l) => l.action)).toEqual(["approved_verification"]);

      await expect(submit(uid)).rejects.toThrow(/already verified/);
      await expect(
        asUser(uid, "INSERT INTO storage.objects (bucket_id, name) VALUES ('aadhaar-docs', $1 || '/new.jpg')", [uid]),
      ).rejects.toThrow(/row-level security/);
    });

    it("keeps Aadhaar images private to the owner and admins", async () => {
      const owner = await createUser();
      const other = await createUser();
      await asUser(owner, "INSERT INTO storage.objects (bucket_id, name) VALUES ('aadhaar-docs', $1 || '/front.jpg')", [owner]);
      const asOther = await asUser(other, "SELECT name FROM storage.objects WHERE bucket_id = 'aadhaar-docs' AND name LIKE $1 || '/%'", [owner]);
      expect(asOther.rows).toEqual([]);
      const asGuestRows = await asGuest("SELECT name FROM storage.objects WHERE bucket_id = 'aadhaar-docs'");
      expect(asGuestRows.rows).toEqual([]);
      const asAdmin = await asUser(state.admin, "SELECT name FROM storage.objects WHERE bucket_id = 'aadhaar-docs' AND name LIKE $1 || '/%'", [owner]);
      expect(asAdmin.rows).toHaveLength(1);
    });
  });

  describe("posting jobs", () => {
    it("deducts credits, holds them in escrow and records the hold, all at once", async () => {
      const poster = await createUser();
      const jobId = await postJob(poster, 4);
      expect(await balance(poster)).toBe(6);
      const { rows: escrow } = await state.db.query("SELECT amount, status, payer_id FROM public.escrow WHERE job_id = $1", [jobId]);
      expect(escrow).toEqual([{ amount: 4, status: "held", payer_id: poster }]);
      const { rows: tx } = await state.db.query("SELECT type, amount, balance_after FROM public.transactions WHERE job_id = $1", [jobId]);
      expect(tx).toEqual([{ type: "escrow_hold", amount: 4, balance_after: 6 }]);
    });

    it("creates nothing when the poster cannot afford the reward", async () => {
      const poster = await createUser();
      await expect(postJob(poster, 15)).rejects.toThrow(/Not enough credits/);
      const { rows } = await state.db.query("SELECT count(*)::int AS n FROM public.jobs WHERE poster_id = $1", [poster]);
      expect(rows[0].n).toBe(0);
      expect(await balance(poster)).toBe(10);
    });

    it("cannot double-spend the same credits from two tabs at once", async () => {
      const poster = await createUser();
      const [a, b] = await Promise.all([connect(), connect()]);
      try {
        const post = (client: Client) =>
          as("authenticated", poster, (c) =>
            c.query("SELECT public.post_job('Two tabs', '', 'Other', _credit_reward => 8)"), client);
        const results = await Promise.allSettled([post(a), post(b)]);
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
        expect(await balance(poster)).toBe(2);
      } finally {
        await Promise.all([a.end(), b.end()]);
      }
    });

    it.each([
      ["jobs", "INSERT INTO public.jobs (poster_id, title, category, credit_reward) VALUES ($1, 'x', 'Other', 1)"],
      ["escrow", "INSERT INTO public.escrow (job_id, payer_id, amount) VALUES (gen_random_uuid(), $1, 1)"],
      ["transactions", "INSERT INTO public.transactions (user_id, type, amount, balance_after) VALUES ($1, 'credit_added', 500, 510)"],
    ])("cannot write %s directly", async (_table, sql) => {
      const uid = await createUser();
      await expect(asUser(uid, sql, [uid])).rejects.toThrow(denied);
    });

    it("only accepts images uploaded to the poster's own folder", async () => {
      const poster = await createUser();
      await expect(
        asUser(poster, "SELECT public.post_job('With image', '', 'Other', _credit_reward => 1, _images => ARRAY['https://evil.example/pixel.gif'])"),
      ).rejects.toThrow(/uploaded through Ginie/);
      const ok = `https://abc.supabase.co/storage/v1/object/public/job-images/${poster}/photo-1.jpg`;
      await expect(
        asUser(poster, "SELECT public.post_job('With image', '', 'Other', _credit_reward => 1, _images => ARRAY[$1])", [ok]),
      ).resolves.toBeTruthy();
    });
  });

  describe("bids and choosing a helper", () => {
    it("stops posters bidding on their own job and helpers bidding twice", async () => {
      const poster = await createUser();
      const helper = await createUser();
      const jobId = await postJob(poster, 2);
      await expect(bid(poster, jobId)).rejects.toThrow(/your own job/);
      await bid(helper, jobId);
      await expect(bid(helper, jobId)).rejects.toThrow(/already offered/);
    });

    it("only lets the poster choose a helper, and closes the other offers", async () => {
      const poster = await createUser();
      const helper = await createUser();
      const rival = await createUser();
      const jobId = await postJob(poster, 2);
      const bidId = await bid(helper, jobId);
      const rivalBid = await bid(rival, jobId);

      await expect(asUser(rival, "SELECT public.select_helper($1, $2)", [jobId, rivalBid])).rejects.toThrow(/Only the person who posted/);
      await expect(asUser(helper, "UPDATE public.bids SET status = 'accepted' WHERE id = $1", [bidId])).rejects.toThrow(denied);

      await asUser(poster, "SELECT public.select_helper($1, $2)", [jobId, bidId]);
      expect(await jobStatus(jobId)).toBe("in_progress");
      const { rows } = await state.db.query("SELECT id, status FROM public.bids WHERE job_id = $1 ORDER BY status", [jobId]);
      expect(rows).toEqual([{ id: bidId, status: "accepted" }, { id: rivalBid, status: "rejected" }]);
    });
  });

  describe("completing a job", () => {
    it("stops someone outside the job completing it", async () => {
      const { jobId, helper } = await jobInProgress();
      const outsider = await createUser();
      await expect(asUser(outsider, "SELECT public.confirm_completion($1)", [jobId])).rejects.toThrow(/Only the person who posted/);
      expect(await balance(helper)).toBe(10);
    });

    it("stops the helper approving their own payment", async () => {
      const { jobId, helper } = await jobInProgress(5);
      await expect(asUser(helper, "SELECT public.confirm_completion($1)", [jobId])).rejects.toThrow(/Only the person who posted/);
      await expect(asUser(helper, "SELECT public.complete_job($1)", [jobId])).rejects.toThrow(/Only the person who posted/);
      await asUser(helper, "SELECT public.mark_job_done($1)", [jobId]);
      expect(await balance(helper)).toBe(10);
      expect(await jobStatus(jobId)).toBe("in_progress");
    });

    it("pays the helper exactly the escrowed amount when the poster confirms", async () => {
      const { poster, helper, jobId } = await jobInProgress(5);
      const { rows } = await asUser(poster, "SELECT public.confirm_completion($1) AS paid", [jobId]);
      expect(rows[0].paid).toBe(5);
      expect(await balance(helper)).toBe(15);
      expect(await jobStatus(jobId)).toBe("completed");
      const { rows: escrow } = await state.db.query("SELECT status FROM public.escrow WHERE job_id = $1", [jobId]);
      expect(escrow).toEqual([{ status: "released" }]);
      const { rows: done } = await state.db.query("SELECT completed_jobs FROM public.profiles WHERE user_id IN ($1, $2)", [poster, helper]);
      expect(done.map((d) => d.completed_jobs)).toEqual([1, 1]);
    });

    it("never pays twice, even when confirmation is sent twice at the same moment", async () => {
      const { poster, helper, jobId } = await jobInProgress(5);
      const [a, b] = await Promise.all([connect(), connect()]);
      try {
        const confirm = (client: Client) =>
          as("authenticated", poster, (c) => c.query("SELECT public.confirm_completion($1)", [jobId]), client);
        const results = await Promise.allSettled([confirm(a), confirm(b)]);
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      } finally {
        await Promise.all([a.end(), b.end()]);
      }
      expect(await balance(helper)).toBe(15);
      const { rows } = await state.db.query(
        "SELECT count(*)::int AS n FROM public.transactions WHERE job_id = $1 AND type = 'credit_added'",
        [jobId],
      );
      expect(rows[0].n).toBe(1);
      await expect(asUser(poster, "SELECT public.confirm_completion($1)", [jobId])).rejects.toThrow(/already complete/);
    });
  });

  describe("cancelling a job", () => {
    it("refunds the escrow exactly once", async () => {
      const poster = await createUser();
      const jobId = await postJob(poster, 6);
      expect(await balance(poster)).toBe(4);

      const [a, b] = await Promise.all([connect(), connect()]);
      try {
        const cancel = (client: Client) =>
          as("authenticated", poster, (c) => c.query("SELECT public.cancel_job($1)", [jobId]), client);
        const results = await Promise.allSettled([cancel(a), cancel(b)]);
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      } finally {
        await Promise.all([a.end(), b.end()]);
      }
      await expect(asUser(poster, "SELECT public.cancel_job($1)", [jobId])).rejects.toThrow(/already closed/);

      expect(await balance(poster)).toBe(10);
      const { rows } = await state.db.query(
        "SELECT type, amount FROM public.transactions WHERE job_id = $1 ORDER BY created_at",
        [jobId],
      );
      expect(rows).toEqual([{ type: "escrow_hold", amount: 6 }, { type: "escrow_refund", amount: 6 }]);
    });

    it("lets posters cancel only before a helper is chosen; admins can cancel later", async () => {
      const { poster, jobId } = await jobInProgress(3);
      await expect(asUser(poster, "SELECT public.cancel_job($1)", [jobId])).rejects.toThrow(/before a helper is chosen/);
      const outsider = await createUser();
      await expect(asUser(outsider, "SELECT public.cancel_job($1)", [jobId])).rejects.toThrow(/Only the person who posted/);

      await asUser(state.admin, "SELECT public.cancel_job($1, 'Helper unavailable')", [jobId]);
      expect(await balance(poster)).toBe(10);
      const { rows } = await state.db.query("SELECT action FROM public.admin_logs WHERE target_id = $1", [jobId]);
      expect(rows.map((r) => r.action)).toEqual(["cancel_job"]);
    });
  });

  describe("ratings", () => {
    it("only lets the two participants rate, only after completion, and only once", async () => {
      const { poster, helper, jobId } = await jobInProgress(2);
      const outsider = await createUser();
      const rate = (uid: string, stars = 5) => asUser(uid, "SELECT public.submit_rating($1, $2, 'Lovely')", [jobId, stars]);

      await expect(rate(poster)).rejects.toThrow(/once the job is complete/);
      await asUser(poster, "SELECT public.confirm_completion($1)", [jobId]);

      await expect(rate(outsider)).rejects.toThrow(/Only the two people/);
      await expect(
        asUser(outsider, "INSERT INTO public.ratings (job_id, rater_id, rated_id, stars) VALUES ($1, $2, $3, 1)", [jobId, outsider, helper]),
      ).rejects.toThrow(denied);

      await rate(poster, 4);
      await rate(helper, 5);
      await expect(rate(poster, 1)).rejects.toThrow(/already rated/);

      const { rows } = await state.db.query("SELECT rating FROM public.profiles WHERE user_id = $1", [helper]);
      expect(Number(rows[0].rating)).toBe(4);
    });
  });

  describe("chat", () => {
    it("keeps messages private to the two participants", async () => {
      const { poster, helper, jobId } = await jobInProgress();
      const outsider = await createUser();
      await asUser(poster, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'Hi!')", [jobId, poster]);

      expect((await asUser(helper, "SELECT content FROM public.messages WHERE job_id = $1", [jobId])).rows).toHaveLength(1);
      expect((await asUser(outsider, "SELECT content FROM public.messages WHERE job_id = $1", [jobId])).rows).toEqual([]);
      await expect(asGuest("SELECT content FROM public.messages")).rejects.toThrow(denied);

      await expect(
        asUser(outsider, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'spam')", [jobId, outsider]),
      ).rejects.toThrow(/row-level security/);
      await expect(
        asUser(outsider, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'spoofed')", [jobId, poster]),
      ).rejects.toThrow(/row-level security/);
    });

    it("only accepts chat images from the sender's own private folder", async () => {
      const { poster, jobId } = await jobInProgress();
      const outsider = await createUser();
      const path = `${jobId}/${poster}/photo.jpg`;

      await asUser(poster, "INSERT INTO storage.objects (bucket_id, name) VALUES ('chat-images', $1)", [path]);
      await asUser(poster, "INSERT INTO public.messages (job_id, sender_id, content, image_url) VALUES ($1, $2, 'Image', $3)", [jobId, poster, path]);
      await expect(
        asUser(poster, "INSERT INTO public.messages (job_id, sender_id, content, image_url) VALUES ($1, $2, 'Image', 'https://evil.example/x.png')", [jobId, poster]),
      ).rejects.toThrow(/row-level security/);

      const seen = await asUser(outsider, "SELECT name FROM storage.objects WHERE bucket_id = 'chat-images'");
      expect(seen.rows).toEqual([]);
      await expect(
        asUser(outsider, "INSERT INTO storage.objects (bucket_id, name) VALUES ('chat-images', $1)", [`${jobId}/${outsider}/x.jpg`]),
      ).rejects.toThrow(/row-level security/);
    });

    it("stops suspended participants sending messages", async () => {
      const { poster, jobId } = await jobInProgress();
      await asUser(state.admin, "SELECT public.admin_set_user_suspended($1, true)", [poster]);
      await expect(
        asUser(poster, "INSERT INTO public.messages (job_id, sender_id, content) VALUES ($1, $2, 'Hi')", [jobId, poster]),
      ).rejects.toThrow(/row-level security/);
    });
  });

  describe("admin credit controls", () => {
    it.each([
      ["admin_release_escrow", "SELECT public.admin_release_escrow(gen_random_uuid())"],
      ["admin_refund_escrow", "SELECT public.admin_refund_escrow(gen_random_uuid())"],
      ["admin_grant_credits", "SELECT public.admin_grant_credits(auth.uid(), 100, 'free money')"],
      ["admin_set_user_suspended", "SELECT public.admin_set_user_suspended(gen_random_uuid(), true)"],
      ["admin_remove_job", "SELECT public.admin_remove_job(gen_random_uuid())"],
    ])("stops non-admins calling %s", async (_name, sql) => {
      const uid = await createUser();
      await expect(asUser(uid, sql)).rejects.toThrow(/Admin access required/);
    });

    it("stops admins writing audit log entries by hand", async () => {
      await expect(
        asUser(state.admin, "INSERT INTO public.admin_logs (admin_id, action, target_type) VALUES ($1, 'fake', 'x')", [state.admin]),
      ).rejects.toThrow(denied);
    });

    it("release actually pays the helper and logs it", async () => {
      const { helper, jobId } = await jobInProgress(7);
      const { rows: e } = await state.db.query("SELECT id FROM public.escrow WHERE job_id = $1", [jobId]);
      await asUser(state.admin, "SELECT public.admin_release_escrow($1)", [e[0].id]);
      expect(await balance(helper)).toBe(17);
      expect(await jobStatus(jobId)).toBe("completed");
      const { rows } = await state.db.query("SELECT action FROM public.admin_logs WHERE target_id = $1", [e[0].id]);
      expect(rows.map((r) => r.action)).toEqual(["release_escrow"]);
      await expect(asUser(state.admin, "SELECT public.admin_release_escrow($1)", [e[0].id])).rejects.toThrow(/already been settled/);
    });

    it("refuses to release escrow when no helper was chosen", async () => {
      const poster = await createUser();
      const jobId = await postJob(poster, 2);
      const { rows: e } = await state.db.query("SELECT id FROM public.escrow WHERE job_id = $1", [jobId]);
      await expect(asUser(state.admin, "SELECT public.admin_release_escrow($1)", [e[0].id])).rejects.toThrow(/nobody to pay/);
      await asUser(state.admin, "SELECT public.admin_refund_escrow($1)", [e[0].id]);
      expect(await balance(poster)).toBe(10);
      expect(await jobStatus(jobId)).toBe("cancelled");
    });

    it("refunds held credits before removing a job", async () => {
      const poster = await createUser();
      const jobId = await postJob(poster, 5);
      await asUser(state.admin, "SELECT public.admin_remove_job($1)", [jobId]);
      expect(await balance(poster)).toBe(10);
      const { rows } = await state.db.query("SELECT count(*)::int AS n FROM public.jobs WHERE id = $1", [jobId]);
      expect(rows[0].n).toBe(0);
    });

    it("records granted credits in the ledger", async () => {
      const uid = await createUser();
      await fund(uid, 25);
      expect(await balance(uid)).toBe(35);
      const { rows } = await state.db.query("SELECT type, amount, balance_after FROM public.transactions WHERE user_id = $1 AND type = 'admin_adjustment'", [uid]);
      expect(rows).toEqual([{ type: "admin_adjustment", amount: 25, balance_after: 35 }]);
    });
  });

  describe("daily credits", () => {
    it("can only be granted by a trusted server role, once per day, to active members", async () => {
      const active = await createUser();
      const suspended = await createUser();
      await asUser(state.admin, "SELECT public.admin_set_user_suspended($1, true)", [suspended]);

      await expect(asUser(active, "SELECT public.grant_daily_credits()")).rejects.toThrow(denied);

      const first = await as("service_role", null, (c) => c.query("SELECT public.grant_daily_credits() AS n"));
      expect(first.rows[0].n).toBeGreaterThan(0);
      const second = await as("service_role", null, (c) => c.query("SELECT public.grant_daily_credits() AS n"));
      expect(second.rows[0].n).toBe(0);

      expect(await balance(active)).toBe(15);
      expect(await balance(suspended)).toBe(10);
      const { rows } = await state.db.query("SELECT type FROM public.transactions WHERE user_id = $1 AND type = 'daily_bonus'", [active]);
      expect(rows).toHaveLength(1);
    });
  });

  describe("ledger integrity", () => {
    it("every member's balance equals the sum of their ledger entries", async () => {
      const { rows } = await state.db.query(`
        SELECT p.user_id, p.credits_balance,
               coalesce(sum(CASE WHEN t.type IN ('escrow_hold', 'credit_deducted') THEN -t.amount ELSE t.amount END), 0)::int AS ledger
          FROM public.profiles p
          LEFT JOIN public.transactions t ON t.user_id = p.user_id
         GROUP BY p.user_id, p.credits_balance
        HAVING p.credits_balance <> coalesce(sum(CASE WHEN t.type IN ('escrow_hold', 'credit_deducted') THEN -t.amount ELSE t.amount END), 0)
      `);
      expect(rows).toEqual([]);
    });
  });
});
