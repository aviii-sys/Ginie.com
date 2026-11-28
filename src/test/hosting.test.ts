/**
 * The website can be served by Vercel (production), Netlify or Cloudflare
 * Pages. Each host reads its own config file; these tests stop the security
 * headers and the single-page-app fallback from drifting apart. Render runs
 * the notifier service (render.yaml), whose secrets must never be committed.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

const vercel = JSON.parse(read("vercel.json")) as {
  rewrites: { source: string; destination: string }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
const vercelHeaders = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));

const netlifyHeaders = Object.fromEntries(
  read("public/_headers")
    .split("\n")
    .map((line) => /^\s{2}([A-Za-z-]+):\s(.+)$/.exec(line))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => [m[1], m[2]]),
);

const renderYaml = read("render.yaml");

const REQUIRED = [
  "Content-Security-Policy",
  "Strict-Transport-Security",
  "X-Content-Type-Options",
  "X-Frame-Options",
  "Referrer-Policy",
  "Permissions-Policy",
];

describe("hosting configuration", () => {
  it.each([
    ["vercel.json", vercelHeaders],
    ["public/_headers", netlifyHeaders],
  ])("%s sets every security header", (_file, headers) => {
    for (const name of REQUIRED) expect(headers[name], name).toBeTruthy();
  });

  it("uses the same security headers on every host", () => {
    for (const name of REQUIRED) {
      expect(netlifyHeaders[name], `${name} in public/_headers`).toBe(vercelHeaders[name]);
    }
  });

  it("keeps the Content-Security-Policy strict", () => {
    const csp = vercelHeaders["Content-Security-Policy"];
    expect(csp).toContain("script-src 'self';");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toMatch(/connect-src[^;]*https:\/\/\*\.supabase\.co[^;]*wss:\/\/\*\.supabase\.co/);
  });

  it("serves the app for client-side routes on every host", () => {
    expect(vercel.rewrites).toContainEqual({ source: "/((?!assets/).*)", destination: "/index.html" });
    expect(read("public/_redirects")).toMatch(/^\/\*\s+\/index\.html\s+200$/m);
  });

  it("never ships a service-role key to the browser", () => {
    for (const file of ["vercel.json", ".env.example"]) {
      expect(read(file).toLowerCase()).not.toContain("service_role_key");
    }
  });

  it("keeps every notifier secret out of render.yaml", () => {
    for (const key of ["SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY", "SUPABASE_URL", "EMAIL_FROM", "SITE_URL"]) {
      expect(renderYaml, key).toMatch(new RegExp(`- key: ${key}\\n\\s+sync: false`));
    }
    for (const key of ["NOTIFIER_SECRET", "UNSUBSCRIBE_SECRET"]) {
      expect(renderYaml, key).toMatch(new RegExp(`- key: ${key}\\n\\s+generateValue: true`));
    }
    expect(renderYaml).toMatch(/rootDir: services\/notifier/);
  });
});
