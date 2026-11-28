import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, Flag, MapPin, MessageCircle, Pencil, Quote, Radar, Star, UserX } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import UserAvatar from "@/components/ginie/UserAvatar";
import ReportDialog from "@/components/ginie/ReportDialog";
import JobCard from "@/components/ginie/JobCard";
import CategoryArt from "@/components/ginie/CategoryArt";
import Reveal from "@/components/ginie/Reveal";
import VerifiedBadge from "@/components/VerifiedBadge";
import { EmptyState, ErrorState, PageLoader } from "@/components/ginie/States";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fetchPublicJobs, fetchPublicProfile, fetchRatingsFor } from "@/lib/api/public";
import { toGinieError } from "@/lib/api/errors";
import { findCategory } from "@/lib/categories";
import { categoryLabel, firstName, formatDate, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

function Stars({ value }: { value: number }) {
  return (
    <span role="img" className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("h-4 w-4", n <= value ? "fill-plum text-plum" : "text-lilac")} aria-hidden="true" />
      ))}
    </span>
  );
}

export default function HelperProfilePage() {
  const { userId = "" } = useParams<{ userId: string }>();
  const { user } = useAuth();
  const requireAuth = useRequireAuth();
  const navigate = useNavigate();

  const profile = useQuery({ queryKey: ["public-profile", userId], queryFn: () => fetchPublicProfile(userId), enabled: !!userId });
  const ratings = useQuery({ queryKey: ["ratings", userId], queryFn: () => fetchRatingsFor(userId), enabled: !!profile.data });
  const openJobs = useQuery({
    queryKey: ["public-jobs", "poster", userId],
    queryFn: () => fetchPublicJobs({ posterId: userId, status: "open", pageSize: 3 }),
    enabled: !!profile.data,
  });
  usePageTitle(profile.data?.full_name || "Helper");

  if (profile.isLoading) {
    return <AppShell><PageLoader /></AppShell>;
  }
  if (profile.isError) {
    return (
      <AppShell>
        <div className="page-container py-16">
          <ErrorState message={toGinieError(profile.error).message} onRetry={() => profile.refetch()} />
        </div>
      </AppShell>
    );
  }
  if (!profile.data) {
    return (
      <AppShell>
        <div className="page-container py-16">
          <EmptyState
            icon={UserX}
            title="This profile isn't available"
            description="The member may have left Ginie, or the link is incorrect."
            action={<Button asChild><Link to="/helpers">Find helpers</Link></Button>}
          />
        </div>
      </AppShell>
    );
  }

  const p = profile.data;
  const isMe = user?.id === p.user_id;
  const name = p.full_name || "Ginie member";
  const categories = [...new Set((p.categories ?? []).filter(Boolean).map(categoryLabel))];
  const skills = [...new Set((p.skills ?? []).filter(Boolean))].filter((s) => !categories.includes(s));
  // Older profiles may store an earlier category name; findCategory maps it to today's.
  const matchingCategory = (p.categories ?? []).map((c) => findCategory(c)).find((c) => c && c.key !== "Other");
  const rating = Number(p.rating ?? 0);
  const reviewCount = p.rating_count ?? 0;
  const askPath = matchingCategory ? `/post-job?category=${encodeURIComponent(matchingCategory.key)}` : "/post-job";

  const askForHelp = () => {
    if (!requireAuth("contact", askPath)) return;
    navigate(askPath);
  };

  const reportButton = !isMe && (
    <ReportDialog
      targetType="user"
      targetId={p.user_id}
      targetLabel={name}
      trigger={
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md px-1 text-xs text-mist transition-colors hover:text-wine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report member
        </button>
      }
    />
  );

  return (
    <AppShell>
      <div className="page-wide pb-6 pt-8 sm:pt-10">
        <Link to="/helpers" className="inline-flex items-center gap-1.5 text-sm text-mist transition-colors hover:text-plum">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All helpers
        </Link>

        {/* Cover: a designed composition for their main skill, never a photo. */}
        <div className="relative mt-5">
          <CategoryArt
            category={matchingCategory?.key ?? "Other"}
            label={false}
            size="lg"
            className="h-36 rounded-[28px] sm:h-52"
          />
          {p.is_available && (
            <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-plum shadow-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-plum" aria-hidden="true" /> Available to help
            </span>
          )}
        </div>

        {/* Identity */}
        <div className="flex flex-col gap-6 px-2 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <UserAvatar src={p.avatar_url} name={name} size="xl" className="-mt-12 ring-[6px] ring-canvas sm:-mt-14 sm:h-28 sm:w-28" />
            <h1 className="display-2 mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 break-words">{name}</span>
              {p.is_verified && <VerifiedBadge size="md" />}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-mist">
              {p.neighbourhood && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-dusty" aria-hidden="true" />
                  {p.neighbourhood}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-dusty" aria-hidden="true" />
                Member since {formatDate(p.created_at, "MMMM yyyy")}
              </span>
              {p.is_available && p.work_radius_km ? (
                <span className="inline-flex items-center gap-1.5">
                  <Radar className="h-4 w-4 text-dusty" aria-hidden="true" />
                  Helps within ~{p.work_radius_km} km
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto lg:items-end">
            {isMe ? (
              <Button asChild size="lg" variant="outline" className="bg-white">
                <Link to="/profile"><Pencil /> Edit your profile</Link>
              </Button>
            ) : (
              <Button size="lg" onClick={askForHelp}>
                <MessageCircle /> Ask {firstName(name)} for help
              </Button>
            )}
            {!isMe && (
              <p className="max-w-xs text-xs leading-relaxed text-mist lg:text-right">
                Post a request and {firstName(name)} can offer to help. Chats are private between the two of you.
              </p>
            )}
          </div>
        </div>

        {/* At a glance */}
        <dl className="mt-10 grid grid-cols-3 divide-x divide-line overflow-hidden rounded-[22px] border border-line bg-white shadow-soft">
          <div className="p-5 sm:p-7">
            <dt className="text-xs text-mist sm:text-sm">Rating</dt>
            <dd className="mt-2 flex flex-wrap items-baseline gap-x-2">
              {rating > 0 && reviewCount > 0 ? (
                <>
                  <span className="font-serif text-[32px] leading-none text-plum tabular-nums sm:text-[44px]">{rating.toFixed(1)}</span>
                  <span className="text-xs text-mist">
                    {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
                  </span>
                </>
              ) : (
                <span className="font-serif text-[32px] leading-none text-plum sm:text-[44px]">New</span>
              )}
            </dd>
          </div>
          <div className="p-5 sm:p-7">
            <dt className="text-xs text-mist sm:text-sm">Jobs done</dt>
            <dd className="mt-2 font-serif text-[32px] leading-none text-plum tabular-nums sm:text-[44px]">{p.completed_jobs}</dd>
          </div>
          <div className="p-5 sm:p-7">
            <dt className="text-xs text-mist sm:text-sm">Experience</dt>
            <dd className="mt-2 font-serif text-[22px] capitalize leading-tight text-plum sm:text-[32px]">
              {p.experience_level || "Not given"}
            </dd>
          </div>
        </dl>

        <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
          <div className="min-w-0 space-y-14">
            <section aria-labelledby="about-heading">
              <p className="eyebrow">About</p>
              <h2 id="about-heading" className="display-3 mt-2">
                Meet {firstName(name)}
              </h2>
              <p className="mt-4 max-w-[62ch] whitespace-pre-line text-pretty text-[17px] leading-relaxed text-ink/90">
                {p.bio || `${firstName(name)} hasn't written a bio yet.`}
              </p>
            </section>

            {p.portfolio_images && p.portfolio_images.length > 0 && (
              <section aria-labelledby="work-heading">
                <p className="eyebrow">Shared by {firstName(name)}</p>
                <h2 id="work-heading" className="display-3 mt-2">Past work</h2>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {p.portfolio_images.map((src, i) => (
                    <div key={src} className={cn("overflow-hidden rounded-2xl border border-line bg-lavender", i === 0 && "col-span-2 row-span-2")}>
                      <img src={src} alt="" loading="lazy" decoding="async" className="aspect-square h-full w-full object-cover" />
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="reviews-heading">
              <p className="eyebrow">From neighbours</p>
              <h2 id="reviews-heading" className="display-3 mt-2">
                Reviews {ratings.data && ratings.data.length > 0 && <span className="text-mist">({ratings.data.length})</span>}
              </h2>
              {ratings.isLoading ? (
                <div className="mt-5 h-28 animate-pulse rounded-[20px] bg-lavender/70" />
              ) : ratings.isError ? (
                <ErrorState className="mt-5 py-8" message="Reviews couldn't load." onRetry={() => ratings.refetch()} />
              ) : !ratings.data || ratings.data.length === 0 ? (
                <p className="mt-4 rounded-[20px] border border-dashed border-lilac bg-white/70 p-6 text-sm text-mist">
                  No reviews yet. Reviews appear after a completed exchange.
                </p>
              ) : (
                <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                  {ratings.data.map((r, i) => (
                    <Reveal as="li" key={r.id} delay={(i % 2) * 80} className="flex flex-col rounded-[20px] border border-line bg-white p-6 shadow-soft">
                      <div className="flex items-center justify-between gap-3">
                        <Stars value={r.stars} />
                        <Quote className="h-5 w-5 text-lilac" aria-hidden="true" />
                      </div>
                      {r.review ? (
                        <p className="mt-4 text-pretty text-[15px] leading-relaxed text-ink/90">{r.review}</p>
                      ) : (
                        <p className="mt-4 text-sm italic text-mist">Rated without a written review.</p>
                      )}
                      <div className="mt-auto flex items-center gap-3 pt-5">
                        <UserAvatar src={r.rater?.avatar_url} name={r.rater?.full_name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">{r.rater?.full_name || "A neighbour"}</p>
                          <p className="text-xs text-mist">{timeAgo(r.created_at)}</p>
                        </div>
                      </div>
                    </Reveal>
                  ))}
                </ul>
              )}
            </section>

            {openJobs.data && openJobs.data.rows.length > 0 && (
              <section aria-labelledby="requests-heading">
                <p className="eyebrow">Their requests</p>
                <h2 id="requests-heading" className="display-3 mt-2">
                  {firstName(name)} is looking for help with
                </h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  {openJobs.data.rows.map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
              </section>
            )}
            {!isMe && <div className="px-1 lg:hidden">{reportButton}</div>}
          </div>

          {/* On phones the skills card comes first; on larger screens it sits beside the story. */}
          <aside className="order-first space-y-4 lg:sticky lg:top-24 lg:order-none lg:self-start">
            <div className="rounded-[22px] border border-line bg-white p-6 shadow-soft">
              <h2 className="text-sm font-semibold text-ink">Skills and interests</h2>
              {categories.length + skills.length > 0 ? (
                <div className="mt-4 space-y-4">
                  {categories.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {categories.map((c) => {
                        const cat = findCategory(c);
                        const Icon = cat?.icon;
                        return (
                          <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-lavender px-3 py-1.5 text-sm font-medium text-plum">
                            {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
                            {c}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {skills.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {skills.map((t) => (
                        <span key={t} className="rounded-full bg-canvas px-3 py-1 text-sm text-ink/80 ring-1 ring-line">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-sm text-mist">{firstName(name)} hasn't listed any skills yet.</p>
              )}
              {p.qualifications && p.qualifications.length > 0 && (
                <div className="mt-6 border-t border-line pt-5">
                  <h3 className="text-sm font-semibold text-ink">Qualifications</h3>
                  <p className="mt-1.5 text-sm text-mist">{p.qualifications.join(", ")}</p>
                </div>
              )}
            </div>
            {!isMe && <div className="hidden px-1 lg:block">{reportButton}</div>}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
