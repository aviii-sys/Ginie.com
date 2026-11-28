/**
 * Turns Supabase/PostgREST errors into sentences people can act on.
 *
 * The database functions raise friendly messages themselves ("Not enough
 * credits: you have 3, this job needs 5"), so those pass straight through.
 */
export class GinieError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = "GinieError";
    this.code = code;
  }
}

interface SupabaseLikeError {
  message?: string;
  code?: string;
  details?: string | null;
}

export function toGinieError(error: unknown): GinieError {
  if (error instanceof GinieError) return error;
  const e = (error ?? {}) as SupabaseLikeError;
  const raw = e.message ?? "";

  if (/failed to fetch|networkerror|load failed/i.test(raw)) {
    return new GinieError("We couldn't reach Ginie. Check your connection and try again.", e.code);
  }
  if (e.code === "PGRST301" || /jwt (expired|malformed)/i.test(raw)) {
    return new GinieError("Your session has expired. Please sign in again.", e.code);
  }
  if (e.code === "28000") {
    return new GinieError("Please sign in to continue.", e.code);
  }
  if (/permission denied|row-level security/i.test(raw)) {
    return new GinieError("You don't have permission to do that.", e.code);
  }
  return new GinieError(raw || "Something went wrong. Please try again.", e.code);
}

export function errorMessage(error: unknown): string {
  return toGinieError(error).message;
}
