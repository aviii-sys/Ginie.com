/**
 * Lightweight error reporting into Supabase (public.log_client_error).
 *
 * No third-party service: errors land in the client_errors table, visible to
 * admins on the Health tab. The database throttles per member and for guests,
 * and strips query strings from paths; this file also de-duplicates and caps
 * reports per page load so a render loop can't flood the network.
 */
import { supabase } from "@/integrations/supabase/client";

const RELEASE = import.meta.env.VITE_APP_RELEASE ?? "dev";
const MAX_REPORTS_PER_LOAD = 10;

let sent = 0;
const seen = new Set<string>();

function describe(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) return { message: `${error.name}: ${error.message}`, stack: error.stack };
  if (typeof error === "string") return { message: error };
  try {
    return { message: JSON.stringify(error).slice(0, 500) };
  } catch {
    return { message: String(error) };
  }
}

/** Fire-and-forget. Never throws, never blocks the UI. */
export function reportError(error: unknown, context?: string) {
  if (import.meta.env.DEV) console.error(context ? `[${context}]` : "[error]", error);
  if (import.meta.env.MODE === "test") return;

  const { message, stack } = describe(error);
  const key = `${message}|${(stack ?? "").split("\n")[1] ?? ""}`;
  if (seen.has(key) || sent >= MAX_REPORTS_PER_LOAD) return;
  seen.add(key);
  sent += 1;

  void Promise.resolve(
    supabase.rpc("log_client_error", {
      _message: context ? `${context}: ${message}` : message,
      _stack: stack ?? null,
      _path: window.location.pathname,
      _release: RELEASE,
      _user_agent: navigator.userAgent,
    }),
  ).catch(() => {
    /* reporting must never cause another error */
  });
}

/** A failed dynamic import usually means a new deploy removed the old chunk. */
export function isChunkLoadError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    text,
  );
}

const RELOAD_KEY = "ginie_chunk_reload_at";

/** Reload once to pick up the new deploy; never loop. Returns true if a reload was started. */
export function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export function installGlobalErrorHandlers() {
  window.addEventListener("error", (event) => {
    if (isChunkLoadError(event.error ?? event.message) && reloadForNewVersion()) return;
    reportError(event.error ?? event.message, "window.onerror");
  });
  window.addEventListener("unhandledrejection", (event) => {
    if (isChunkLoadError(event.reason) && reloadForNewVersion()) return;
    reportError(event.reason, "unhandledrejection");
  });
  // Vite emits this when a preloaded chunk fails to load.
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    reloadForNewVersion();
  });
}
