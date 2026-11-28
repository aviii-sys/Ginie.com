/**
 * Guest-first experience: what a visitor without an account can and can't do.
 *
 * These cover the UI layer. The same rules are enforced by the database and
 * are tested with real SQL in supabase/tests/security.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import GuestActionProvider from "@/components/auth/GuestActionProvider";
import { AppRoutes } from "@/App";
import { calls, resetFake, rpcCalls } from "./fakeSupabase";

vi.mock("@/integrations/supabase/client", async () => {
  const fake = await import("./fakeSupabase");
  return { supabase: fake.supabase };
});

const WAIT = { timeout: 5000 };

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[path]}>
          <AuthProvider>
            <GuestActionProvider>
              <AppRoutes />
              <LocationProbe />
            </GuestActionProvider>
          </AuthProvider>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

const currentLocation = () => screen.getByTestId("location").textContent ?? "";

/** Tables a guest's browser may touch. Everything else is private. */
const PUBLIC_SOURCES = new Set(["public_jobs", "public_profiles", "ratings"]);

beforeEach(() => resetFake());

describe("guests can explore Ginie without an account", () => {
  it("1. opens the homepage with real featured jobs and a join option", async () => {
    renderAt("/");
    expect(await screen.findByRole("heading", { level: 1, name: "Good neighbours make life easier." }, WAIT)).toBeInTheDocument();
    expect(await screen.findByText("Help carrying groceries upstairs", undefined, WAIT)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Join Ginie" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: /wallet/i })).not.toBeInTheDocument();
  });

  it("2. browses jobs", async () => {
    renderAt("/jobs");
    expect(await screen.findByText("Help carrying groceries upstairs", undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByText("Maths tutoring for class 10")).toBeInTheDocument();
  });

  it("3. searches and filters jobs", async () => {
    renderAt("/jobs");
    await screen.findByText("Maths tutoring for class 10", undefined, WAIT);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search jobs" }), { target: { value: "tutor" } });
    await waitFor(
      () => expect(calls.some((c) => c.table === "public_jobs" && c.method === "or" && String(c.args[0]).includes("tutor"))).toBe(true),
      WAIT,
    );
    expect(currentLocation()).toContain("q=tutor");

    // Category filters also match jobs saved under an earlier category name.
    fireEvent.click(within(screen.getByLabelText("Quick categories")).getByRole("button", { name: "Learning & Tutoring" }));
    await waitFor(
      () =>
        expect(
          calls.some(
            (c) =>
              c.table === "public_jobs" &&
              c.method === "in" &&
              c.args[0] === "category" &&
              JSON.stringify(c.args[1]) === JSON.stringify(["Learning & Tutoring", "Professional Guidance"]),
          ),
        ).toBe(true),
      WAIT,
    );
    expect(currentLocation()).toContain("category=Learning+%26+Tutoring");
  });

  it("4. opens full public job details", async () => {
    renderAt("/job/job-1");
    expect(await screen.findByRole("heading", { level: 1, name: "Help carrying groceries upstairs" }, WAIT)).toBeInTheDocument();
    expect(screen.getByText("Three bags to the fourth floor, no lift.")).toBeInTheDocument();
    expect(screen.getByText("Rajpur Road")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Place a bid" })).toBeInTheDocument();
  });

  it("5. explores public helpers and their profiles and ratings", async () => {
    const { unmount } = renderAt("/helpers");
    expect(await screen.findByText("Ravi Bisht", undefined, WAIT)).toBeInTheDocument();
    unmount();

    renderAt("/helpers/user-ravi");
    expect(await screen.findByRole("heading", { level: 1, name: /Ravi Bisht/ }, WAIT)).toBeInTheDocument();
    expect(await screen.findByText("Fixed our tap in ten minutes. Lovely person.", undefined, WAIT)).toBeInTheDocument();
  });
});

describe("guests are asked to join only when they participate", () => {
  it("6. cannot submit a bid: sees the join dialog and returns to the job afterwards", async () => {
    renderAt("/job/job-1");
    fireEvent.click(await screen.findByRole("button", { name: "Place a bid" }, WAIT));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Want to help someone nearby?")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Continue exploring" })).toBeInTheDocument();
    expect(rpcCalls.find((c) => c.name === "place_bid")).toBeUndefined();

    fireEvent.click(within(dialog).getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(currentLocation()).toBe("/auth?mode=login&redirect=%2Fjob%2Fjob-1%3Faction%3Dbid"), WAIT);
    expect(await screen.findByRole("heading", { name: "Welcome back" }, WAIT)).toBeInTheDocument();
  });

  it("7. cannot post a job: the button prompts to join and the page redirects to sign-in", async () => {
    const { unmount } = renderAt("/jobs");
    await screen.findByText("Maths tutoring for class 10", undefined, WAIT);
    fireEvent.click(screen.getAllByRole("link", { name: /Post a job/ })[0]);
    expect(await screen.findByText("Need a helping hand?")).toBeInTheDocument();
    expect(currentLocation()).toBe("/jobs");
    unmount();

    renderAt("/post-job");
    await waitFor(() => expect(currentLocation()).toBe("/auth?mode=login&redirect=%2Fpost-job"), WAIT);
    expect(rpcCalls.find((c) => c.name === "post_job")).toBeUndefined();
  });

  it("8. cannot open a private chat", async () => {
    renderAt("/chat/job-1");
    await waitFor(() => expect(currentLocation()).toBe("/auth?mode=login&redirect=%2Fchat%2Fjob-1"), WAIT);
    expect(calls.some((c) => c.table === "messages")).toBe(false);
  });

  it("9. cannot view a personal balance", async () => {
    renderAt("/wallet");
    await waitFor(() => expect(currentLocation()).toBe("/auth?mode=login&redirect=%2Fwallet"), WAIT);
    expect(calls.some((c) => c.table === "transactions" || c.table === "profiles" || c.table === "escrow")).toBe(false);
  });

  it("10. cannot open the admin dashboard", async () => {
    renderAt("/admin");
    await waitFor(() => expect(currentLocation()).toBe("/auth?mode=login&redirect=%2Fadmin"), WAIT);
    expect(screen.queryByRole("heading", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("never queries private tables or participation functions while browsing", async () => {
    for (const path of ["/", "/jobs", "/job/job-1", "/helpers", "/helpers/user-ravi"]) {
      const { unmount } = renderAt(path);
      await waitFor(() => expect(calls.length).toBeGreaterThan(0), WAIT);
      await new Promise((r) => setTimeout(r, 50));
      unmount();
    }
    const tables = new Set(calls.map((c) => c.table));
    expect([...tables].filter((t) => !PUBLIC_SOURCES.has(t))).toEqual([]);
    expect(rpcCalls.map((c) => c.name).filter((n) => n !== "get_community_stats")).toEqual([]);
  });
});

describe("trust, legal and resilience", () => {
  it("asks a guest to join before they can report a job, and sends nothing", async () => {
    renderAt("/job/job-1");
    fireEvent.click(await screen.findByRole("button", { name: /Report this job/ }, WAIT));
    expect(await screen.findByText("Join your neighbourhood")).toBeInTheDocument();
    expect(rpcCalls.find((c) => c.name === "submit_report")).toBeUndefined();
  });

  it.each([
    ["/privacy", "Privacy"],
    ["/terms", "Terms of use"],
  ])("shows %s to everyone", async (path, heading) => {
    renderAt(path);
    expect(await screen.findByRole("heading", { level: 1, name: heading }, WAIT)).toBeInTheDocument();
    expect(document.title).toBe(`${heading} · Ginie`);
  });

  it("shows no notifications or balance to guests", async () => {
    renderAt("/jobs");
    await screen.findByText("Maths tutoring for class 10", undefined, WAIT);
    expect(screen.queryByRole("button", { name: /Notifications/ })).not.toBeInTheDocument();
    expect(calls.some((c) => c.table === "notifications")).toBe(false);
  });

  it("asks for a password of at least 8 characters at signup", async () => {
    renderAt("/auth?mode=signup");
    fireEvent.change(await screen.findByLabelText("Your name", undefined, WAIT), { target: { value: "Asha" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "asha@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "short12" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "short12" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Use at least 8 characters")).toBeInTheDocument();
  });
});
