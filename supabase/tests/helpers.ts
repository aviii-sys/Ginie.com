/**
 * Shared helpers for the database tests. They run SQL as the same Postgres
 * roles Supabase uses for API calls: anon (guests), authenticated (members)
 * and service_role (trusted servers).
 */
import { Client } from "pg";
import { describe } from "vitest";

export const suite = process.env.GINIE_DB_TESTS === "1" ? describe : describe.skip;

export type Role = "anon" | "authenticated" | "service_role";

/** Shared state: the superuser connection and an admin member, set up in beforeAll. */
export const state = { db: undefined as unknown as Client, admin: "" };

export async function connect(): Promise<Client> {
  const client = new Client();
  await client.connect();
  return client;
}

/** Runs `fn` in a transaction as an API role, the way PostgREST does. */
export async function as<T>(role: Role, uid: string | null, fn: (c: Client) => Promise<T>, client: Client = state.db): Promise<T> {
  await client.query("BEGIN");
  try {
    await client.query(`SET LOCAL ROLE ${role}`);
    await client.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

export const asUser = (uid: string, sql: string, params: unknown[] = []) =>
  as("authenticated", uid, (c) => c.query(sql, params));
export const asGuest = (sql: string, params: unknown[] = []) => as("anon", null, (c) => c.query(sql, params));

// ---- Setup helpers (run as the superuser, i.e. "the database itself") ----

let userCounter = 0;
export async function createUser(name = "Member", meta: Record<string, unknown> = {}): Promise<string> {
  userCounter += 1;
  const { rows } = await state.db.query(
    "INSERT INTO auth.users (email, raw_user_meta_data) VALUES ($1, $2) RETURNING id",
    [`user${userCounter}@example.test`, JSON.stringify({ full_name: name, ...meta })],
  );
  return rows[0].id;
}

export async function createAdmin(): Promise<string> {
  const id = await createUser("Admin");
  await state.db.query("INSERT INTO public.user_roles (user_id, role) VALUES ($1, 'admin')", [id]);
  return id;
}


export async function balance(uid: string): Promise<number> {
  const { rows } = await state.db.query("SELECT credits_balance FROM public.profiles WHERE user_id = $1", [uid]);
  return rows[0].credits_balance;
}

export async function fund(uid: string, amount: number) {
  await asUser(state.admin, "SELECT public.admin_grant_credits($1, $2, 'test funding')", [uid, amount]);
}

export async function postJob(uid: string, reward = 5, extra: Record<string, unknown> = {}): Promise<string> {
  const { rows } = await asUser(
    uid,
    `SELECT public.post_job(
       _title => $1, _description => 'Needs a hand', _category => 'Cleaning & Household',
       _credit_reward => $2, _approx_lat => $3, _approx_lng => $4, _location_text => 'Rajpur Road') AS id`,
    [extra.title ?? "Help me move a sofa", reward, extra.lat ?? null, extra.lng ?? null],
  );
  return rows[0].id;
}

export async function bid(helper: string, jobId: string): Promise<string> {
  const { rows } = await asUser(helper, "SELECT public.place_bid($1, 'I can help this evening') AS id", [jobId]);
  return rows[0].id;
}

/** Poster + helper + a job that is in progress. */
export async function jobInProgress(reward = 5) {
  const poster = await createUser("Poster");
  const helper = await createUser("Helper");
  const jobId = await postJob(poster, reward);
  const bidId = await bid(helper, jobId);
  await asUser(poster, "SELECT public.select_helper($1, $2)", [jobId, bidId]);
  return { poster, helper, jobId };
}

export async function jobStatus(jobId: string): Promise<string> {
  const { rows } = await state.db.query("SELECT status FROM public.jobs WHERE id = $1", [jobId]);
  return rows[0].status;
}

export const denied = /permission denied/;

