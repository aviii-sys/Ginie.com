/**
 * Read-only data that anyone may see, signed in or not.
 *
 * Everything here goes through the public_jobs / public_profiles views, which
 * expose public columns only and round coordinates to ~1 km. Never query the
 * base profiles/jobs tables for other people's data.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toGinieError } from "./errors";
import { categoryFilterValues } from "@/lib/categories";

export type PublicJob = Database["public"]["Views"]["public_jobs"]["Row"];
export type PublicProfile = Database["public"]["Views"]["public_profiles"]["Row"];
export type Rating = Database["public"]["Tables"]["ratings"]["Row"];
export type JobStatus = "open" | "in_progress" | "completed";

export interface Point {
  lat: number;
  lng: number;
}

/** Keeps free text safe to embed in a PostgREST filter expression. */
export function cleanSearch(value: string | undefined | null): string {
  return (value ?? "")
    .replace(/[^\p{L}\p{N}\s'&-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/** Rough lat/lng box around a point; good enough to pre-filter on ~1 km data. */
export function boundingBox({ lat, lng }: Point, radiusKm: number) {
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  return { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng };
}

/** Rounds a browser location to the same ~1 km grid the database uses. */
export function approximate(point: Point): Point {
  return { lat: Math.round(point.lat * 100) / 100, lng: Math.round(point.lng * 100) / 100 };
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

export type JobSort = "newest" | "reward" | "popular";

export interface JobQuery {
  search?: string;
  category?: string;
  area?: string;
  minCredits?: number;
  status?: JobStatus | "all";
  sort?: JobSort;
  near?: Point & { radiusKm: number };
  posterId?: string;
  page?: number;
  pageSize?: number;
}

export async function fetchPublicJobs(q: JobQuery = {}): Promise<{ rows: PublicJob[]; total: number }> {
  const pageSize = q.pageSize ?? 12;
  const page = Math.max(q.page ?? 0, 0);

  let query = supabase.from("public_jobs").select("*", { count: "exact" });

  const status = q.status ?? "open";
  if (status !== "all") query = query.eq("status", status);

  const search = cleanSearch(q.search);
  if (search) query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%,subcategory.ilike.%${search}%`);

  if (q.category === "Other") query = query.like("category", "Other%");
  else if (q.category) {
    // Older jobs may carry an earlier name for the same category.
    const values = categoryFilterValues(q.category);
    query = values.length === 1 ? query.eq("category", values[0]) : query.in("category", values);
  }

  const area = cleanSearch(q.area);
  if (area) query = query.ilike("location_text", `%${area}%`);

  if (q.minCredits) query = query.gte("credit_reward", q.minCredits);
  if (q.posterId) query = query.eq("poster_id", q.posterId);

  if (q.near) {
    const box = boundingBox(q.near, q.near.radiusKm);
    query = query
      .gte("approx_lat", box.minLat)
      .lte("approx_lat", box.maxLat)
      .gte("approx_lng", box.minLng)
      .lte("approx_lng", box.maxLng);
  }

  if (q.sort === "reward") query = query.order("credit_reward", { ascending: false }).order("created_at", { ascending: false });
  else if (q.sort === "popular") query = query.order("bid_count", { ascending: false }).order("created_at", { ascending: false });
  else query = query.order("created_at", { ascending: false });

  const { data, error, count } = await query.range(page * pageSize, page * pageSize + pageSize - 1);
  if (error) throw toGinieError(error);
  return { rows: data ?? [], total: count ?? 0 };
}

export async function fetchPublicJob(id: string): Promise<PublicJob | null> {
  const { data, error } = await supabase.from("public_jobs").select("*").eq("id", id).maybeSingle();
  if (error) throw toGinieError(error);
  return data;
}

export async function fetchFeaturedJobs(limit = 6): Promise<PublicJob[]> {
  const { rows } = await fetchPublicJobs({ status: "open", sort: "newest", pageSize: limit });
  return rows;
}

// ---------------------------------------------------------------------------
// Helpers / members
// ---------------------------------------------------------------------------

export type HelperSort = "recommended" | "rating" | "experience" | "newest";

export interface HelperQuery {
  search?: string;
  verifiedOnly?: boolean;
  availableOnly?: boolean;
  minRating?: number;
  sort?: HelperSort;
  near?: Point & { radiusKm: number };
  limit?: number;
}

/**
 * Members who have chosen to be discoverable: they are available to help or
 * have listed skills or categories on their profile.
 */
export async function fetchPublicHelpers(q: HelperQuery = {}): Promise<PublicProfile[]> {
  let query = supabase
    .from("public_profiles")
    .select("*")
    .or("is_available.eq.true,skills.neq.{},categories.neq.{}");

  const search = cleanSearch(q.search);
  if (search) query = query.or(`full_name.ilike.%${search}%,bio.ilike.%${search}%,neighbourhood.ilike.%${search}%`);
  if (q.verifiedOnly) query = query.eq("is_verified", true);
  if (q.availableOnly) query = query.eq("is_available", true);
  if (q.minRating) query = query.gte("rating", q.minRating);

  if (q.near) {
    const box = boundingBox(q.near, q.near.radiusKm);
    query = query
      .gte("approx_lat", box.minLat)
      .lte("approx_lat", box.maxLat)
      .gte("approx_lng", box.minLng)
      .lte("approx_lng", box.maxLng);
  }

  switch (q.sort) {
    case "rating":
      query = query.order("rating", { ascending: false }).order("rating_count", { ascending: false });
      break;
    case "experience":
      query = query.order("completed_jobs", { ascending: false });
      break;
    case "newest":
      query = query.order("created_at", { ascending: false });
      break;
    default:
      query = query
        .order("is_available", { ascending: false })
        .order("is_verified", { ascending: false })
        .order("rating", { ascending: false })
        .order("completed_jobs", { ascending: false });
  }

  const { data, error } = await query.limit(q.limit ?? 120);
  if (error) throw toGinieError(error);
  return data ?? [];
}

export async function fetchPublicProfile(userId: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase.from("public_profiles").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw toGinieError(error);
  return data;
}

/** Public profiles for a set of members, keyed by user id. */
export async function fetchProfilesByIds(ids: string[]): Promise<Record<string, PublicProfile>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return {};
  const { data, error } = await supabase.from("public_profiles").select("*").in("user_id", unique);
  if (error) throw toGinieError(error);
  return Object.fromEntries((data ?? []).map((p) => [p.user_id, p]));
}

export interface RatingWithRater extends Rating {
  rater?: PublicProfile;
}

export async function fetchRatingsFor(userId: string, limit = 20): Promise<RatingWithRater[]> {
  const { data, error } = await supabase
    .from("ratings")
    .select("*")
    .eq("rated_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw toGinieError(error);
  const raters = await fetchProfilesByIds((data ?? []).map((r) => r.rater_id));
  return (data ?? []).map((r) => ({ ...r, rater: raters[r.rater_id] }));
}

// ---------------------------------------------------------------------------
// Community
// ---------------------------------------------------------------------------

export interface CommunityStats {
  open_jobs: number;
  completed_jobs: number;
  members: number;
  available_helpers: number;
  credits_exchanged: number;
}

export async function fetchCommunityStats(): Promise<CommunityStats> {
  const { data, error } = await supabase.rpc("get_community_stats");
  if (error) throw toGinieError(error);
  const s = (data ?? {}) as Partial<CommunityStats>;
  return {
    open_jobs: Number(s.open_jobs ?? 0),
    completed_jobs: Number(s.completed_jobs ?? 0),
    members: Number(s.members ?? 0),
    available_helpers: Number(s.available_helpers ?? 0),
    credits_exchanged: Number(s.credits_exchanged ?? 0),
  };
}
