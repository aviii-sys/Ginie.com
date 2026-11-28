import { beforeEach, describe, expect, it } from "vitest";
import { authPath, rememberRedirect, safeRedirect, takeRememberedRedirect } from "@/lib/auth-redirect";

describe("safeRedirect", () => {
  it.each([
    ["/job/123?action=bid", "/job/123?action=bid"],
    ["/post-job", "/post-job"],
  ])("keeps same-site path %s", (input, expected) => {
    expect(safeRedirect(input)).toBe(expected);
  });

  it.each([
    "https://evil.example/phish",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "/auth?mode=login",
    "/\tjob",
    "",
    null,
  ])("rejects %s", (input) => {
    expect(safeRedirect(input as string | null)).toBe("/dashboard");
  });
});

describe("authPath", () => {
  it("encodes the destination", () => {
    expect(authPath("signup", "/job/1?action=bid")).toBe("/auth?mode=signup&redirect=%2Fjob%2F1%3Faction%3Dbid");
  });
  it("drops unsafe destinations", () => {
    expect(authPath("login", "https://evil.example")).toBe("/auth?mode=login");
  });
});

describe("remembered redirect (email confirmation)", () => {
  beforeEach(() => localStorage.clear());

  it("survives until it is used once", () => {
    rememberRedirect("/job/9");
    expect(takeRememberedRedirect()).toBe("/job/9");
    expect(takeRememberedRedirect()).toBeNull();
  });

  it("never stores an off-site destination", () => {
    rememberRedirect("//evil.example");
    expect(takeRememberedRedirect()).toBeNull();
  });
});
