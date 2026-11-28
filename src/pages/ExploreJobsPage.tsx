import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Lock, Plus, Search, SearchX, SlidersHorizontal } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import JobCard from "@/components/ginie/JobCard";
import ProtectedAction from "@/components/auth/ProtectedAction";
import { ErrorState } from "@/components/ginie/States";
import { ClearFiltersButton, FilterField, FilterSelect, NearMeControl } from "@/components/ginie/FilterControls";
import {
  CategoryRail,
  CategorySpotlight,
  DiscoveryEmpty,
  JobGridSkeleton,
  Pagination,
  SearchPill,
  ViewToggle,
} from "@/components/ginie/discovery/DiscoveryUi";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { useApproxLocation } from "@/hooks/useApproxLocation";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { fetchPublicJobs, type JobQuery, type JobSort, type PublicJob } from "@/lib/api/public";
import { toGinieError } from "@/lib/api/errors";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_CATEGORIES } from "@/lib/categories";
import { getDistanceKm } from "@/lib/distance";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

const PublicMap = lazy(() => import("@/components/ginie/PublicMap"));

const PAGE_SIZE = 12;
const MAP_PAGE_SIZE = 100;

const CATEGORY_OPTIONS = [
  { value: "all", label: "Everything" },
  ...SERVICE_CATEGORIES.map((c) => ({ value: c.key, label: c.label, category: c })),
];
const STATUS_OPTIONS = [
  { value: "open", label: "Open for offers" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "Any status" },
];
const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "reward", label: "Highest reward" },
  { value: "popular", label: "Most offers" },
];
const CREDIT_OPTIONS = [
  { value: "0", label: "Any reward" },
  { value: "3", label: "3+ credits" },
  { value: "5", label: "5+ credits" },
  { value: "10", label: "10+ credits" },
];

type Tab = "all" | "mine" | "helping";

/** Jobs the member is helping with (base table, visible to participants through RLS). */
async function fetchHelpingJobs(userId: string): Promise<PublicJob[]> {
  const { data, error } = await supabase.from("jobs").select("id").eq("selected_helper_id", userId);
  if (error) throw toGinieError(error);
  const ids = (data ?? []).map((j) => j.id);
  if (ids.length === 0) return [];
  const res = await supabase.from("public_jobs").select("*").in("id", ids).order("updated_at", { ascending: false });
  if (res.error) throw toGinieError(res.error);
  return res.data ?? [];
}

export default function ExploreJobsPage() {
  usePageTitle("Explore jobs");
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const location = useApproxLocation();

  const tab = ((user && params.get("tab")) || "all") as Tab;
  const view = params.get("view") === "map" ? "map" : "list";
  const category = params.get("category") || "all";
  const status = params.get("status") || "open";
  const sort = (params.get("sort") || "newest") as JobSort;
  const minCredits = params.get("min") || "0";
  const radius = params.get("near") || "off";
  const page = Math.max(Number(params.get("page") || "0"), 0);

  const [search, setSearch] = useState(params.get("q") ?? "");
  const [area, setArea] = useState(params.get("area") ?? "");
  const debouncedSearch = useDebouncedValue(search);
  const debouncedArea = useDebouncedValue(area);

  // Values that mean "no filter" are dropped so URLs stay short and shareable.
  const DEFAULTS: Record<string, string> = { category: "all", status: "open", sort: "newest", min: "0", near: "off", view: "list", tab: "all" };

  const update = (changes: Record<string, string | null>, keepPage = false) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null || value === "" || DEFAULTS[key] === value) next.delete(key);
          else next.set(key, value);
        }
        if (!keepPage) next.delete("page");
        return next;
      },
      { replace: true },
    );
  };

  // Push debounced text into the URL.
  useEffect(() => {
    if ((params.get("q") ?? "") !== debouncedSearch) update({ q: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);
  useEffect(() => {
    if ((params.get("area") ?? "") !== debouncedArea) update({ area: debouncedArea });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedArea]);

  const near = radius !== "off" && location.point ? { ...location.point, radiusKm: Number(radius) } : undefined;

  const query: JobQuery = {
    search: params.get("q") ?? "",
    category: category === "all" ? undefined : category,
    area: params.get("area") ?? "",
    minCredits: Number(minCredits) || undefined,
    status: status as JobQuery["status"],
    sort,
    near,
    page: view === "map" ? 0 : page,
    pageSize: view === "map" ? MAP_PAGE_SIZE : PAGE_SIZE,
  };

  const jobs = useQuery({
    queryKey: ["public-jobs", tab, query, user?.id],
    queryFn: async () => {
      if (tab === "mine" && user) {
        return fetchPublicJobs({ search: query.search, posterId: user.id, status: "all", sort: "newest", pageSize: 60 });
      }
      if (tab === "helping" && user) {
        const rows = await fetchHelpingJobs(user.id);
        return { rows, total: rows.length };
      }
      return fetchPublicJobs(query);
    },
    placeholderData: keepPreviousData,
  });

  const rows = useMemo(() => jobs.data?.rows ?? [], [jobs.data]);
  const total = jobs.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters =
    !!params.get("q") || !!params.get("area") || category !== "all" || minCredits !== "0" || status !== "open" || radius !== "off";

  const distanceFor = (job: PublicJob) =>
    location.point && job.approx_lat != null && job.approx_lng != null
      ? getDistanceKm(location.point.lat, location.point.lng, job.approx_lat, job.approx_lng)
      : null;

  const clearFilters = () => {
    setSearch("");
    setArea("");
    setParams(view === "map" ? { view: "map" } : {}, { replace: true });
  };

  // Category lives in the rail and area in the search pill, so the panel holds the rest.
  const filters = (
    <div className="grid gap-4 sm:grid-cols-3">
      <FilterField label="Distance" htmlFor="near">
        <NearMeControl radius={radius} onRadiusChange={(v) => update({ near: v })} status={location.status} onLocate={location.locate} />
      </FilterField>
      <FilterField label="Reward" htmlFor="min">
        <FilterSelect id="min" label="Minimum reward" value={minCredits} options={CREDIT_OPTIONS} onChange={(v) => update({ min: v })} />
      </FilterField>
      <FilterField label="Status" htmlFor="status">
        <FilterSelect id="status" label="Status" value={status} options={STATUS_OPTIONS} onChange={(v) => update({ status: v })} />
      </FilterField>
    </div>
  );

  const activeCategory = category === "all" ? undefined : SERVICE_CATEGORIES.find((c) => c.key === category);
  const extraFilterCount = [minCredits !== "0", status !== "open", radius !== "off"].filter(Boolean).length;
  // Lead with one wide card when people are simply browsing the newest requests.
  const leadWithFeature = tab === "all" && view === "list" && page === 0 && !hasFilters && sort === "newest" && rows.length >= 4;

  const showFilters = tab === "all";

  return (
    <AppShell>
      <div className="page-wide pb-6 pt-10 sm:pt-14">
        {/* Header */}
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl animate-hero-in">
            <p className="eyebrow">Explore</p>
            <h1 className="display-2 mt-3 text-balance">
              Ways to help, <em>right nearby.</em>
            </h1>
            <p className="lede mt-4">
              Browse what people around you need a hand with. Anyone can look around; you'll only need an account to offer help.
            </p>
          </div>
          <ProtectedAction intent="post" redirectTo="/post-job">
            <Button asChild size="lg" className="self-start sm:self-auto">
              <Link to="/post-job">
                <Plus /> Post a job
              </Link>
            </Button>
          </ProtectedAction>
        </div>

        {user && (
          <div
            className="mt-8 inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-white p-1 shadow-soft"
            role="tablist"
            aria-label="Which jobs"
          >
            {([
              ["all", "All jobs"],
              ["mine", "My requests"],
              ["helping", "I'm helping"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                role="tab"
                aria-selected={tab === value}
                onClick={() => update({ tab: value })}
                className={cn(
                  "whitespace-nowrap rounded-full px-4 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
                  tab === value ? "bg-plum font-medium text-white" : "text-mist hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Search and view controls */}
        <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchPill
            className="flex-1"
            fields={[
              {
                id: "job-search",
                label: "Search jobs",
                type: "search",
                value: search,
                onChange: setSearch,
                placeholder: "Plumbing, tuition, groceries…",
              },
              ...(showFilters
                ? [{ id: "area", label: "Area", value: area, onChange: setArea, placeholder: "e.g. Rajpur Road" }]
                : []),
            ]}
          />
          <div className="flex items-center justify-between gap-2 lg:justify-end">
            {showFilters ? (
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="h-11 rounded-full bg-white lg:hidden">
                    <SlidersHorizontal /> Filters
                    {extraFilterCount > 0 && (
                      <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-plum px-1.5 text-[11px] font-semibold text-white">
                        {extraFilterCount}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-[28px] border-line bg-canvas">
                  <SheetHeader className="mb-5 text-left">
                    <SheetTitle className="font-serif text-2xl font-normal">Filters</SheetTitle>
                  </SheetHeader>
                  {filters}
                  <div className="mt-6 flex justify-between">
                    <ClearFiltersButton onClick={clearFilters} />
                  </div>
                </SheetContent>
              </Sheet>
            ) : (
              <span className="lg:hidden" />
            )}
            <ViewToggle value={view} onChange={(v) => update({ view: v })} />
          </div>
        </div>

        {showFilters && (
          <>
            <div className="mt-4 hidden rounded-[22px] border border-line bg-white px-6 py-5 shadow-soft lg:block">{filters}</div>
            <CategoryRail
              className="mt-8"
              label="Quick categories"
              options={CATEGORY_OPTIONS}
              value={category}
              onChange={(v) => update({ category: v })}
            />
            {activeCategory && (
              <div className="mt-6">
                <CategorySpotlight category={activeCategory} />
              </div>
            )}
          </>
        )}

        {/* Results */}
        <div className="mt-8" aria-live="polite">
          <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <p className="text-sm text-mist">
              {jobs.isLoading ? (
                "Loading jobs…"
              ) : (
                <>
                  <span className="font-semibold text-ink">{total.toLocaleString()}</span> {total === 1 ? "job" : "jobs"}
                  {tab === "all" && status === "open" ? " open for offers" : ""}
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              {showFilters && hasFilters && <ClearFiltersButton onClick={clearFilters} />}
              {showFilters && view === "list" && (
                <div className="w-[170px]">
                  <FilterSelect id="sort" label="Sort" value={sort} options={SORT_OPTIONS} onChange={(v) => update({ sort: v })} />
                </div>
              )}
            </div>
          </div>

          {jobs.isLoading ? (
            <JobGridSkeleton />
          ) : jobs.isError ? (
            <ErrorState message={toGinieError(jobs.error).message} onRetry={() => jobs.refetch()} />
          ) : rows.length === 0 ? (
            tab === "mine" ? (
              <DiscoveryEmpty
                icon={Plus}
                title="You haven't asked for help yet"
                description="Post a request and people nearby can offer to help."
                action={<Button asChild><Link to="/post-job">Post a job</Link></Button>}
              />
            ) : tab === "helping" ? (
              <DiscoveryEmpty
                icon={Search}
                title="You're not helping with any jobs yet"
                description="When someone chooses your offer, the job will show up here."
                action={<Button asChild variant="outline"><Link to="/jobs">Browse open jobs</Link></Button>}
              />
            ) : hasFilters ? (
              <DiscoveryEmpty
                icon={SearchX}
                title="No jobs match those filters"
                description="Try a wider area, another category, or clear the filters."
                action={<Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
              />
            ) : (
              <DiscoveryEmpty
                icon={Search}
                title="It's quiet right now"
                description="No one nearby has asked for help yet. Why not be the first?"
                action={
                  <ProtectedAction intent="post" redirectTo="/post-job">
                    <Button asChild><Link to="/post-job">Post a job</Link></Button>
                  </ProtectedAction>
                }
              />
            )
          ) : view === "map" ? (
            <JobsMapView rows={rows} userPoint={location.point} />
          ) : (
            <>
              <div className={cn("space-y-5 transition-opacity", jobs.isFetching && "opacity-70")}>
                {leadWithFeature && <JobCard job={rows[0]} variant="feature" distanceKm={distanceFor(rows[0])} />}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {(leadWithFeature ? rows.slice(1) : rows).map((job) => (
                    <JobCard key={job.id} job={job} distanceKm={distanceFor(job)} />
                  ))}
                </div>
              </div>
              {tab === "all" && pageCount > 1 && (
                <Pagination page={page} pageCount={pageCount} onPage={(p) => update({ page: String(p) }, true)} />
              )}
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function JobsMapView({ rows, userPoint }: { rows: PublicJob[]; userPoint: { lat: number; lng: number } | null }) {
  const items = rows
    .filter((j) => j.approx_lat != null && j.approx_lng != null)
    .map((j) => ({
      id: j.id,
      lat: j.approx_lat as number,
      lng: j.approx_lng as number,
      title: j.title,
      subtitle: `${j.credit_reward} credits · ${j.location_text || "Nearby"}`,
      href: `/job/${j.id}`,
    }));

  return (
    <div>
      <Suspense fallback={<div className="h-[460px] animate-pulse rounded-[24px] bg-lavender sm:h-[580px]" />}>
        <PublicMap
          items={items}
          userPoint={userPoint}
          className="h-[460px] overflow-hidden rounded-[24px] border border-line bg-white p-1.5 shadow-soft sm:h-[580px]"
        />
      </Suspense>
      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-mist">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
        <span>
          Circles show approximate areas (about 1 km). Exact addresses are only shared privately, after a helper is chosen.
          {items.length < rows.length && ` ${rows.length - items.length} of these jobs didn't pin an area, so they appear in the list view only.`}
        </span>
      </p>
    </div>
  );
}
