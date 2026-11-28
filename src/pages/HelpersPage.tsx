import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LayoutGrid, Lock, SearchX, SlidersHorizontal, UserPlus } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import HelperCard from "@/components/ginie/HelperCard";
import ProtectedAction from "@/components/auth/ProtectedAction";
import { ErrorState } from "@/components/ginie/States";
import { ClearFiltersButton, FilterField, FilterSelect, NearMeControl } from "@/components/ginie/FilterControls";
import { ChipRail, DiscoveryEmpty, HelperGridSkeleton, SearchPill, ViewToggle } from "@/components/ginie/discovery/DiscoveryUi";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useApproxLocation } from "@/hooks/useApproxLocation";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { fetchPublicHelpers, type HelperSort, type PublicProfile } from "@/lib/api/public";
import { toGinieError } from "@/lib/api/errors";
import { NAMED_CATEGORIES, SERVICE_CATEGORIES } from "@/lib/categories";
import { getDistanceKm } from "@/lib/distance";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

const PublicMap = lazy(() => import("@/components/ginie/PublicMap"));

const CATEGORY_OPTIONS = [
  { value: "all", label: "Any skill", icon: LayoutGrid },
  ...NAMED_CATEGORIES.map((c) => ({ value: c.key, label: c.label, icon: c.icon })),
];
const SORT_OPTIONS = [
  { value: "recommended", label: "Recommended" },
  { value: "rating", label: "Top rated" },
  { value: "experience", label: "Most jobs done" },
  { value: "newest", label: "Newest members" },
];
const RATING_OPTIONS = [
  { value: "0", label: "Any rating" },
  { value: "3", label: "3+ stars" },
  { value: "4", label: "4+ stars" },
  { value: "4.5", label: "4.5+ stars" },
];

/** Words in category names too common in bios to mean anything ("Home Help" must not match "happy to help"). */
const GENERIC_WORDS = new Set(["help", "helps", "helping", "everyday", "other", "something", "with", "around", "your"]);

/** Profiles list free-text skills, so match a category by its words and its subcategory names. */
function matchesCategory(helper: PublicProfile, key: string): boolean {
  const category = SERVICE_CATEGORIES.find((c) => c.key === key);
  if (!category) return true;
  const haystack = [...(helper.categories ?? []), ...(helper.skills ?? []), helper.bio ?? ""].join(" ").toLowerCase();
  // Earlier category names count too, so older profiles still match.
  const needles = [category.key, category.label, ...category.legacyKeys, ...category.subcategories.map((s) => s.name)]
    .flatMap((n) => n.toLowerCase().split(/[\s/&,]+/))
    .filter((w) => w.length > 3 && !GENERIC_WORDS.has(w));
  return needles.some((w) => haystack.includes(w));
}

export default function HelpersPage() {
  usePageTitle("Find helpers");
  const [params, setParams] = useSearchParams();
  const location = useApproxLocation();

  const view = params.get("view") === "map" ? "map" : "list";
  const category = params.get("category") || "all";
  const sort = (params.get("sort") || "recommended") as HelperSort;
  const minRating = params.get("rating") || "0";
  const radius = params.get("near") || "off";
  const verifiedOnly = params.get("verified") === "1";
  const availableOnly = params.get("available") === "1" || view === "map";

  const [search, setSearch] = useState(params.get("q") ?? "");
  const debouncedSearch = useDebouncedValue(search);

  const DEFAULTS: Record<string, string> = { view: "list", category: "all", sort: "recommended", rating: "0", near: "off" };
  const update = (changes: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null || value === "" || DEFAULTS[key] === value) next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );

  const near = useMemo(
    () => (radius !== "off" && location.point ? { ...location.point, radiusKm: Number(radius) } : undefined),
    [radius, location.point],
  );

  const helpers = useQuery({
    queryKey: ["public-helpers", debouncedSearch, verifiedOnly, availableOnly, minRating, sort, near],
    queryFn: () =>
      fetchPublicHelpers({
        search: debouncedSearch,
        verifiedOnly,
        availableOnly,
        minRating: Number(minRating) || undefined,
        sort,
        near,
      }),
    placeholderData: keepPreviousData,
  });

  const rows = useMemo(() => {
    const list = (helpers.data ?? []).filter((h) => category === "all" || matchesCategory(h, category));
    if (!location.point) return list.map((h) => ({ helper: h, distance: null as number | null }));
    return list
      .map((h) => ({
        helper: h,
        distance:
          h.approx_lat != null && h.approx_lng != null
            ? getDistanceKm(location.point!.lat, location.point!.lng, h.approx_lat, h.approx_lng)
            : null,
      }))
      .sort((a, b) => (near ? (a.distance ?? 1e9) - (b.distance ?? 1e9) : 0));
  }, [helpers.data, category, location.point, near]);

  const hasFilters = !!debouncedSearch || category !== "all" || verifiedOnly || params.get("available") === "1" || minRating !== "0" || radius !== "off";
  const clearFilters = () => {
    setSearch("");
    setParams(view === "map" ? { view: "map" } : {}, { replace: true });
  };

  // Skill is chosen from the chip row above the results, so the panel holds the rest.
  const filters = (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
      <FilterField label="Distance" htmlFor="near">
        <NearMeControl radius={radius} onRadiusChange={(v) => update({ near: v })} status={location.status} onLocate={location.locate} />
      </FilterField>
      <FilterField label="Rating" htmlFor="rating">
        <FilterSelect id="rating" label="Minimum rating" value={minRating} options={RATING_OPTIONS} onChange={(v) => update({ rating: v })} />
      </FilterField>
      <div className="flex h-11 items-center gap-3 rounded-xl border border-line bg-white px-4">
        <Switch id="verified" checked={verifiedOnly} onCheckedChange={(c) => update({ verified: c ? "1" : null })} />
        <Label htmlFor="verified" className="text-sm text-ink">Verified only</Label>
      </div>
      <div className="flex h-11 items-center gap-3 rounded-xl border border-line bg-white px-4">
        <Switch id="available" checked={availableOnly} disabled={view === "map"} onCheckedChange={(c) => update({ available: c ? "1" : null })} />
        <Label htmlFor="available" className="text-sm text-ink">Available now</Label>
      </div>
    </div>
  );
  const extraFilterCount = [verifiedOnly, params.get("available") === "1", minRating !== "0", radius !== "off"].filter(Boolean).length;

  const mapItems = rows
    .filter(({ helper: h }) => h.approx_lat != null && h.approx_lng != null)
    .map(({ helper: h }) => ({
      id: h.user_id,
      lat: h.approx_lat as number,
      lng: h.approx_lng as number,
      title: h.full_name || "Ginie member",
      subtitle: [h.neighbourhood, h.rating ? `★ ${Number(h.rating).toFixed(1)}` : null].filter(Boolean).join(" · "),
      href: `/helpers/${h.user_id}`,
    }));

  return (
    <AppShell>
      <div className="page-wide pb-6 pt-10 sm:pt-14">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl animate-hero-in">
            <p className="eyebrow">Find helpers</p>
            <h1 className="display-2 mt-3 text-balance">
              Neighbours who can <em>lend a hand.</em>
            </h1>
            <p className="lede mt-4">
              Browse people nearby by skill, rating and verification. Starting a conversation needs a free account.
            </p>
          </div>
          <ProtectedAction intent="generic" redirectTo="/profile">
            <Button asChild size="lg" variant="outline" className="self-start bg-white sm:self-auto">
              <Link to="/profile"><UserPlus /> Offer your skills</Link>
            </Button>
          </ProtectedAction>
        </div>

        <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchPill
            className="flex-1"
            fields={[
              {
                id: "helper-search",
                label: "Search helpers",
                type: "search",
                value: search,
                onChange: setSearch,
                placeholder: "A name, an area or a skill",
              },
            ]}
          />
          <div className="flex items-center justify-between gap-2 lg:justify-end">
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
                <div className="mt-6"><ClearFiltersButton onClick={clearFilters} /></div>
              </SheetContent>
            </Sheet>
            <ViewToggle value={view} onChange={(v) => update({ view: v })} />
          </div>
        </div>

        <div className="mt-4 hidden rounded-[22px] border border-line bg-white px-6 py-5 shadow-soft lg:block">{filters}</div>

        <ChipRail className="mt-6" label="Skills" options={CATEGORY_OPTIONS} value={category} onChange={(v) => update({ category: v })} />

        <div className="mt-8" aria-live="polite">
          <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <p className="text-sm text-mist">
              {helpers.isLoading ? (
                "Loading helpers…"
              ) : (
                <>
                  <span className="font-semibold text-ink">{rows.length}</span> {rows.length === 1 ? "helper" : "helpers"}
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              {hasFilters && <ClearFiltersButton onClick={clearFilters} />}
              {view === "list" && (
                <div className="w-[170px]">
                  <FilterSelect id="sort" label="Sort" value={sort} options={SORT_OPTIONS} onChange={(v) => update({ sort: v })} />
                </div>
              )}
            </div>
          </div>

          {helpers.isLoading ? (
            <HelperGridSkeleton />
          ) : helpers.isError ? (
            <ErrorState message={toGinieError(helpers.error).message} onRetry={() => helpers.refetch()} />
          ) : rows.length === 0 ? (
            hasFilters ? (
              <DiscoveryEmpty
                icon={SearchX}
                title="No helpers match those filters"
                description="Try another skill, a wider distance, or clear the filters."
                action={<Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
              />
            ) : (
              <DiscoveryEmpty
                icon={UserPlus}
                title="No helpers listed yet"
                description="Be the first in your neighbourhood. Add your skills to your profile and switch on availability."
                action={
                  <ProtectedAction intent="generic" redirectTo="/profile">
                    <Button asChild><Link to="/profile">Offer your skills</Link></Button>
                  </ProtectedAction>
                }
              />
            )
          ) : view === "map" ? (
            <div>
              <Suspense fallback={<div className="h-[460px] animate-pulse rounded-[24px] bg-lavender sm:h-[580px]" />}>
                <PublicMap
                  items={mapItems}
                  userPoint={location.point}
                  className="h-[460px] overflow-hidden rounded-[24px] border border-line bg-white p-1.5 shadow-soft sm:h-[580px]"
                />
              </Suspense>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-mist">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
                Only helpers who are available and have shared an area appear on the map, as circles about 1 km wide.
                Nobody's exact location is ever shown.
              </p>
            </div>
          ) : (
            <div className={cn("grid grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3", helpers.isFetching && "opacity-70")}>
              {rows.map(({ helper, distance }) => (
                <HelperCard key={helper.user_id} helper={helper} distanceKm={distance} />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
