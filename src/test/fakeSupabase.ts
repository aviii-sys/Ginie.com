/**
 * A stand-in for the Supabase client in UI tests.
 *
 * It records every table query and RPC so tests can assert what a guest's
 * browser asked for, and serves small fixtures for the public views. The real
 * security boundary (RLS, grants, database functions) is tested separately
 * against Postgres in supabase/tests/security.test.ts.
 */
import { vi } from "vitest";

type Row = Record<string, unknown>;
export interface QueryCall {
  table: string;
  method: string;
  args: unknown[];
}

const FILTERING: Record<string, (rows: Row[], args: unknown[]) => Row[]> = {
  eq: (rows, [col, val]) => rows.filter((r) => r[col as string] === val),
  in: (rows, [col, vals]) => rows.filter((r) => (vals as unknown[]).includes(r[col as string])),
};

const CHAIN_METHODS = [
  "select", "eq", "neq", "in", "or", "like", "ilike", "gte", "lte", "gt", "lt", "order", "range", "limit",
  "not", "is", "overlaps", "contains", "insert", "update", "upsert", "delete",
];

export const fixtures: Record<string, Row[]> = {
  public_jobs: [
    {
      id: "job-1",
      poster_id: "user-asha",
      title: "Help carrying groceries upstairs",
      description: "Three bags to the fourth floor, no lift.",
      category: "Errands",
      subcategory: "",
      location_text: "Rajpur Road",
      approx_lat: null,
      approx_lng: null,
      date_time: null,
      urgency: "normal",
      credit_reward: 4,
      images: [],
      status: "open",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      bid_count: 1,
      poster_name: "Asha Rawat",
      poster_avatar_url: null,
      poster_rating: 4.5,
      poster_verified: true,
    },
    {
      id: "job-2",
      poster_id: "user-ravi",
      title: "Maths tutoring for class 10",
      description: "Two sessions before the board exam.",
      category: "Professional Guidance",
      subcategory: "Teaching",
      location_text: "Clement Town",
      approx_lat: null,
      approx_lng: null,
      date_time: null,
      urgency: "high",
      credit_reward: 8,
      images: [],
      status: "open",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      bid_count: 0,
      poster_name: "Ravi Bisht",
      poster_avatar_url: null,
      poster_rating: 0,
      poster_verified: false,
    },
  ],
  public_profiles: [
    {
      user_id: "user-asha",
      full_name: "Asha Rawat",
      avatar_url: null,
      bio: "Happy to cook for neighbours who are unwell.",
      skills: ["Cooking"],
      qualifications: [],
      categories: [],
      experience_level: "beginner",
      neighbourhood: "Rajpur Road",
      portfolio_images: [],
      rating: 4.5,
      completed_jobs: 3,
      is_available: true,
      work_radius_km: 5,
      approx_lat: null,
      approx_lng: null,
      is_verified: true,
      rating_count: 2,
      created_at: "2026-03-01T00:00:00Z",
    },
    {
      user_id: "user-ravi",
      full_name: "Ravi Bisht",
      avatar_url: null,
      bio: "Retired plumber. Small fixes, big smiles.",
      skills: ["Plumbing"],
      qualifications: [],
      categories: ["Repairs"],
      experience_level: "expert",
      neighbourhood: "Clement Town",
      portfolio_images: [],
      rating: 5,
      completed_jobs: 7,
      is_available: true,
      work_radius_km: 10,
      approx_lat: null,
      approx_lng: null,
      is_verified: false,
      rating_count: 1,
      created_at: "2026-02-01T00:00:00Z",
    },
  ],
  ratings: [
    {
      id: "rating-1",
      job_id: "job-0",
      rater_id: "user-asha",
      rated_id: "user-ravi",
      stars: 5,
      review: "Fixed our tap in ten minutes. Lovely person.",
      created_at: "2026-04-01T00:00:00Z",
    },
  ],
};

const rpcResults: Record<string, unknown> = {
  get_community_stats: { open_jobs: 2, completed_jobs: 9, members: 41, available_helpers: 12, credits_exchanged: 57 },
};

export const calls: QueryCall[] = [];
export const rpcCalls: { name: string; args: unknown }[] = [];

function builder(table: string) {
  let rows: Row[] = [...(fixtures[table] ?? [])];
  let single = false;
  const api: Record<string, unknown> = {};

  for (const method of CHAIN_METHODS) {
    api[method] = (...args: unknown[]) => {
      calls.push({ table, method, args });
      const filter = FILTERING[method];
      if (filter) rows = filter(rows, args);
      return api;
    };
  }
  for (const method of ["single", "maybeSingle"]) {
    api[method] = (...args: unknown[]) => {
      calls.push({ table, method, args });
      single = true;
      return api;
    };
  }
  api.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve({ data: single ? rows[0] ?? null : rows, error: null, count: rows.length }).then(resolve, reject);

  return api;
}

export const supabase = {
  from: vi.fn((table: string) => builder(table)),
  rpc: vi.fn((name: string, args?: unknown) => {
    rpcCalls.push({ name, args });
    if (name in rpcResults) return Promise.resolve({ data: rpcResults[name], error: null });
    // Mirrors the database: guests have no EXECUTE on participation functions.
    return Promise.resolve({ data: null, error: { message: `permission denied for function ${name}` } });
  }),
  auth: {
    onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
      queueMicrotask(() => cb("INITIAL_SESSION", null));
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
    getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
    signOut: vi.fn(async () => ({ error: null })),
    signInWithPassword: vi.fn(async () => ({ data: {}, error: null })),
    signUp: vi.fn(async () => ({ data: {}, error: null })),
    resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
    exchangeCodeForSession: vi.fn(async () => ({ data: {}, error: null })),
    updateUser: vi.fn(async () => ({ data: {}, error: null })),
  },
  storage: {
    from: vi.fn(() => ({
      upload: vi.fn(async () => ({ error: null })),
      getPublicUrl: vi.fn(() => ({ data: { publicUrl: "" } })),
      createSignedUrl: vi.fn(async () => ({ data: null, error: null })),
    })),
  },
  channel: vi.fn(() => {
    const ch = { on: vi.fn(() => ch), subscribe: vi.fn(() => ch) };
    return ch;
  }),
  removeChannel: vi.fn(),
};

export function resetFake() {
  calls.length = 0;
  rpcCalls.length = 0;
}
