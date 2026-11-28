/** Configuration from the environment, validated once at startup. */
export interface Config {
  supabaseUrl: string;
  serviceKey: string;
  resendApiKey: string;
  /** e.g. "Ginie <notifications@ginie.in>"; the domain must be verified in Resend. */
  emailFrom: string;
  /** The website (Vercel), used for links in emails. No trailing slash. */
  siteUrl: string;
  /** This service's own public URL, used for unsubscribe links. No trailing slash. */
  publicUrl: string;
  /** Shared with Supabase Vault ('notifier_secret'); authorises /drain. */
  notifierSecret: string;
  /** Signs unsubscribe links. */
  unsubscribeSecret: string;
  /** Pause between sends, to stay under Resend's rate limit. */
  sendIntervalMs: number;
  port: number;
}

const trimSlash = (url: string) => url.replace(/\/+$/, "");

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const missing: string[] = [];
  const need = (name: string) => {
    const value = env[name]?.trim();
    if (!value) missing.push(name);
    return value ?? "";
  };

  const config: Config = {
    supabaseUrl: trimSlash(need("SUPABASE_URL")),
    serviceKey: need("SUPABASE_SERVICE_ROLE_KEY"),
    resendApiKey: need("RESEND_API_KEY"),
    emailFrom: need("EMAIL_FROM"),
    siteUrl: trimSlash(need("SITE_URL")),
    // Render sets RENDER_EXTERNAL_URL automatically.
    publicUrl: trimSlash(env.PUBLIC_URL?.trim() || env.RENDER_EXTERNAL_URL?.trim() || ""),
    notifierSecret: need("NOTIFIER_SECRET"),
    unsubscribeSecret: need("UNSUBSCRIBE_SECRET"),
    sendIntervalMs: Number(env.SEND_INTERVAL_MS ?? 600),
    port: Number(env.PORT ?? 10000),
  };
  if (!config.publicUrl) missing.push("PUBLIC_URL (or RENDER_EXTERNAL_URL)");

  // Names only; never echo values.
  if (missing.length) throw new Error(`Missing configuration: ${missing.join(", ")}`);

  const problems: string[] = [];
  for (const [name, url] of [["SUPABASE_URL", config.supabaseUrl], ["SITE_URL", config.siteUrl], ["PUBLIC_URL", config.publicUrl]] as const) {
    if (!/^https:\/\/[^/]+$/.test(url) && !/^http:\/\/localhost(:\d+)?$/.test(url)) problems.push(`${name} must be an https origin`);
  }
  if (config.notifierSecret.length < 32) problems.push("NOTIFIER_SECRET must be at least 32 characters");
  if (config.unsubscribeSecret.length < 32) problems.push("UNSUBSCRIBE_SECRET must be at least 32 characters");
  if (!/<[^@<>\s]+@[^@<>\s]+>|^[^@<>\s]+@[^@<>\s]+$/.test(config.emailFrom)) problems.push("EMAIL_FROM must contain an email address");
  if (problems.length) throw new Error(`Invalid configuration: ${problems.join("; ")}`);

  return config;
}
