/**
 * Where to send someone after they sign in.
 *
 * Only paths on this site are allowed. Anything else (another origin,
 * protocol-relative URLs, the auth pages themselves) falls back to the
 * default, so a crafted ?redirect= link cannot bounce people off-site.
 */
const STORAGE_KEY = "ginie_auth_redirect";
const MAX_AGE_MS = 60 * 60 * 1000; // an email confirmation link is usually opened within the hour

export const DEFAULT_AFTER_LOGIN = "/dashboard";

export function safeRedirect(value: string | null | undefined, fallback = DEFAULT_AFTER_LOGIN): string {
  if (!value) return fallback;
  const path = value.trim();
  if (!path.startsWith("/")) return fallback;
  if (path.startsWith("//") || path.startsWith("/\\")) return fallback;
  if (/^\/auth(\/|\?|$)/.test(path)) return fallback;
  // Control characters (tabs, newlines) can disguise a different destination.
  if ([...path].some((ch) => ch.charCodeAt(0) < 0x20)) return fallback;
  return path;
}

export type AuthMode = "login" | "signup";

export function authPath(mode: AuthMode, redirect?: string | null): string {
  const params = new URLSearchParams({ mode });
  const target = redirect ? safeRedirect(redirect, "") : "";
  if (target) params.set("redirect", target);
  return `/auth?${params.toString()}`;
}

/**
 * Email confirmation opens /auth/callback, possibly in a new tab, so the
 * intended destination is kept in localStorage for a short while.
 */
export function rememberRedirect(path: string | null | undefined) {
  const target = path ? safeRedirect(path, "") : "";
  try {
    if (target) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ path: target, at: Date.now() }));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable (private mode); the fallback route still works.
  }
}

export function takeRememberedRedirect(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    if (!raw) return null;
    const { path, at } = JSON.parse(raw) as { path?: string; at?: number };
    if (!path || !at || Date.now() - at > MAX_AGE_MS) return null;
    return safeRedirect(path, "") || null;
  } catch {
    return null;
  }
}
