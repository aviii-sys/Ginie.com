import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ArrowUpRight, FolderX } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import JobCard from "@/components/ginie/JobCard";
import Photo, { PhotoCredit } from "@/components/ginie/Photo";
import Reveal from "@/components/ginie/Reveal";
import ProtectedAction from "@/components/auth/ProtectedAction";
import { EmptyState, ErrorState } from "@/components/ginie/States";
import { CreditGlyph } from "@/components/ginie/Badges";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchPublicJobs } from "@/lib/api/public";
import { NAMED_CATEGORIES, SERVICE_CATEGORIES } from "@/lib/categories";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function SubcategoryPage() {
  const { categoryKey = "" } = useParams<{ categoryKey: string }>();
  const key = decodeURIComponent(categoryKey);
  const category = SERVICE_CATEGORIES.find((c) => c.key === key || c.legacyKeys.includes(key));
  usePageTitle(category?.label ?? "Category");

  const jobs = useQuery({
    queryKey: ["category-jobs", category?.key],
    queryFn: () => fetchPublicJobs({ category: category!.key, status: "open", sort: "newest", pageSize: 3 }),
    enabled: !!category,
  });

  if (!category) {
    return (
      <AppShell>
        <div className="page-container py-16">
          <EmptyState
            icon={FolderX}
            title="Category not found"
            description="It may have been renamed. Have a look at all the categories instead."
            action={
              <Button asChild>
                <Link to="/services">All categories</Link>
              </Button>
            }
          />
        </div>
      </AppShell>
    );
  }

  const postPath = (sub?: string) =>
    `/post-job?category=${encodeURIComponent(category.key)}${sub ? `&subcategory=${encodeURIComponent(sub)}` : ""}`;
  const jobsPath = `/jobs?category=${encodeURIComponent(category.key)}`;
  const others = NAMED_CATEGORIES.filter((c) => c.key !== category.key).slice(0, 4);

  return (
    <AppShell>
      {/* Header: words on the left, the category's photograph on the right. */}
      <section className="page-wide pt-8 sm:pt-12">
        <Link to="/services" className="inline-flex items-center gap-1.5 text-sm text-mist transition-colors hover:text-plum">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All categories
        </Link>
        <div className="mt-6 grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div className="animate-hero-in">
            <p className="eyebrow inline-flex items-center gap-2">
              <category.icon className="h-4 w-4" aria-hidden="true" /> Category
            </p>
            <h1 className="display-1 mt-4 text-balance lg:text-[68px]">{category.label}</h1>
            <p className="lede mt-5 max-w-lg">{category.intro}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ProtectedAction intent="post" redirectTo={postPath()}>
                <Button asChild size="lg">
                  <Link to={postPath()}>Ask for help</Link>
                </Button>
              </ProtectedAction>
              <Button asChild size="lg" variant="outline">
                <Link to={jobsPath}>
                  See open jobs <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
          <div className="relative">
            <Photo
              slug={category.photo}
              priority
              sizes="(min-width: 1024px) 680px, 100vw"
              className="aspect-[4/3] rounded-[28px] shadow-photo"
            />
            <PhotoCredit slug={category.photo} className="mt-3 block text-right text-mist" />
          </div>
        </div>
      </section>

      {/* Kinds of help */}
      {category.subcategories.length > 0 && (
        <section className="page-wide pt-20 lg:pt-24" aria-labelledby="kinds-heading">
          <Reveal>
            <p className="eyebrow">Kinds of help</p>
            <h2 id="kinds-heading" className="display-2 mt-3 text-balance">
              What neighbours ask for in <em>{category.label.toLowerCase()}</em>
            </h2>
          </Reveal>
          <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {category.subcategories.map((sub, i) => (
              <Reveal as="li" key={sub.name} delay={i * 70} className="flex flex-col rounded-[20px] border border-line bg-white p-6 shadow-soft">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lavender text-plum">
                  <sub.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-base font-semibold">{sub.name}</h3>
                <p className="mt-1 text-sm leading-relaxed text-mist">{sub.description}</p>
                <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-plum">
                  <CreditGlyph /> Usually {sub.creditRange[0]}–{sub.creditRange[1]} credits
                </p>
                <div className="mt-auto pt-5">
                  <ProtectedAction intent="post" redirectTo={postPath(sub.name)}>
                    <Button asChild size="sm" variant="secondary" className="w-full">
                      <Link to={postPath(sub.name)}>Ask for this</Link>
                    </Button>
                  </ProtectedAction>
                </div>
              </Reveal>
            ))}
          </ul>
        </section>
      )}

      {/* Real open requests in this category */}
      <section className="page-wide pt-20 lg:pt-24" aria-labelledby="open-heading">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Open now</p>
            <h2 id="open-heading" className="display-2 mt-3">
              Requests in {category.label.toLowerCase()}
            </h2>
          </div>
          <Link to={jobsPath} className="inline-flex items-center gap-1.5 text-sm font-medium text-plum underline-offset-4 hover:underline">
            Explore all <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-10">
          {jobs.isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading jobs">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[340px] rounded-[20px]" />
              ))}
            </div>
          ) : jobs.isError ? (
            <ErrorState message="We couldn't load jobs right now." onRetry={() => jobs.refetch()} />
          ) : jobs.data && jobs.data.rows.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.data.rows.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-start gap-5 rounded-[22px] border border-dashed border-lilac bg-white/70 p-7 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-semibold text-ink">No open requests in {category.label.toLowerCase()} yet</p>
                <p className="mt-1 text-sm text-mist">Be the first to ask. Neighbours who can help will see it.</p>
              </div>
              <ProtectedAction intent="post" redirectTo={postPath()}>
                <Button asChild>
                  <Link to={postPath()}>Describe what you need</Link>
                </Button>
              </ProtectedAction>
            </div>
          )}
        </div>
      </section>

      {/* Other categories */}
      <section className="page-wide pt-20 lg:pt-24" aria-labelledby="more-heading">
        <h2 id="more-heading" className="display-3">
          More ways neighbours help
        </h2>
        <ul className="no-scrollbar -mx-4 mt-6 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible sm:px-0">
          {others.map((c) => (
            <li key={c.key} className="w-[60%] shrink-0 snap-start sm:w-auto">
              <Link
                to={`/services/${encodeURIComponent(c.key)}`}
                className="group relative isolate flex aspect-[4/3] overflow-hidden rounded-[18px] bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty focus-visible:ring-offset-2"
              >
                <Photo slug={c.photo} decorative zoom sizes="(min-width: 640px) 25vw, 60vw" className="absolute inset-0 -z-10" />
                <div className="scrim-bottom absolute inset-0 -z-10" />
                <span className="mt-auto flex w-full items-center justify-between gap-2 p-4 text-sm font-semibold text-white">
                  {c.label}
                  <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </AppShell>
  );
}
