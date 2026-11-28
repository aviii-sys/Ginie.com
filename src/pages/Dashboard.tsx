import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Compass,
  HandHeart,
  Lock,
  MessageCircle,
  Plus,
  Search,
  Star,
  Users,
} from "lucide-react";
import { useAuth, type Mode } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import UserAvatar from "@/components/ginie/UserAvatar";
import CategoryArt from "@/components/ginie/CategoryArt";
import { Figure, MemberHero, SectionCard } from "@/components/ginie/member/MemberUi";
import { CreditBadge, CreditGlyph, StatusBadge } from "@/components/ginie/Badges";
import { EmptyState, ErrorState } from "@/components/ginie/States";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Database } from "@/integrations/supabase/types";
import { fetchProfilesByIds, type PublicJob } from "@/lib/api/public";
import { NAMED_CATEGORIES } from "@/lib/categories";
import { errorMessage, toGinieError } from "@/lib/api/errors";
import { categoryLabel, credits, firstName, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

type Job = Database["public"]["Tables"]["jobs"]["Row"];
type Bid = Database["public"]["Tables"]["bids"]["Row"];

const ACTIVE = ["open", "in_progress"];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

function Panel({
  title,
  description,
  action,
  icon,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ComponentProps<typeof SectionCard>["icon"];
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <SectionCard title={title} description={description} action={action} icon={icon} className={className}>
      {children}
    </SectionCard>
  );
}

function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 rounded-2xl border border-line p-3">
          <Skeleton className="h-14 w-14 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function JobRow({
  to,
  title,
  meta,
  status,
  reward,
  category,
}: {
  to: string;
  title: string;
  meta: string;
  status: string;
  reward: number;
  category?: string;
}) {
  return (
    <li>
      <Link
        to={to}
        className="group flex items-center gap-3.5 rounded-2xl border border-line bg-white p-3 pr-4 transition-[border-color,box-shadow] duration-200 hover:border-lilac hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
      >
        <CategoryArt category={category ?? ""} label={false} className="h-14 w-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-ink group-hover:text-plum">{title}</p>
          <p className="mt-0.5 truncate text-xs text-mist">{meta}</p>
          <div className="mt-1.5 flex items-center gap-2 sm:hidden">
            <StatusBadge status={status} />
            <CreditBadge amount={reward} size="sm" />
          </div>
        </div>
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <StatusBadge status={status} />
          <CreditBadge amount={reward} size="sm" />
        </div>
      </Link>
    </li>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  to,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  to?: string;
  hint?: string;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-medium uppercase tracking-[0.12em] text-mist sm:text-xs">{label}</span>
        <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender text-plum sm:flex" aria-hidden="true">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2 font-serif text-[28px] leading-none tabular-nums text-ink sm:mt-3 sm:text-[34px]">{value}</div>
      {hint && <p className="mt-2 hidden text-xs text-mist sm:block">{hint}</p>}
    </>
  );
  const className = "rounded-[20px] border border-line bg-white p-4 shadow-soft sm:p-5";
  return to ? (
    <Link to={to} className={cn(className, "card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function ModeToggle({ mode, onChange }: { mode: Mode | null; onChange: (m: Mode) => void }) {
  const options: { value: Mode; label: string }[] = [
    { value: "help_seeker", label: "Getting help" },
    { value: "helper", label: "Helping" },
  ];
  return (
    <div className="flex rounded-full bg-white/10 p-1 backdrop-blur sm:inline-flex" role="radiogroup" aria-label="Dashboard view">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={mode === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:flex-none",
            mode === o.value ? "bg-white text-plum shadow-soft" : "text-white/85 hover:text-white",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function JobTabs({
  jobs,
  rowFor,
  emptyActive,
}: {
  jobs: Job[];
  rowFor: (job: Job) => React.ReactNode;
  emptyActive: React.ReactNode;
}) {
  const active = jobs.filter((j) => ACTIVE.includes(j.status));
  const past = jobs.filter((j) => !ACTIVE.includes(j.status));
  return (
    <Tabs defaultValue="active">
      <TabsList className="h-10 rounded-full bg-canvas p-1 ring-1 ring-line">
        <TabsTrigger value="active" className="rounded-full px-4 data-[state=active]:text-plum data-[state=active]:shadow-soft">
          Active ({active.length})
        </TabsTrigger>
        <TabsTrigger value="past" className="rounded-full px-4 data-[state=active]:text-plum data-[state=active]:shadow-soft">
          Past ({past.length})
        </TabsTrigger>
      </TabsList>
      <TabsContent value="active" className="mt-4">
        {active.length === 0 ? emptyActive : <ul className="space-y-2.5">{active.map(rowFor)}</ul>}
      </TabsContent>
      <TabsContent value="past" className="mt-4">
        {past.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-canvas/60 px-4 py-8 text-center text-sm text-mist">
            Completed and cancelled jobs will appear here.
          </p>
        ) : (
          <ul className="space-y-2.5">{past.map(rowFor)}</ul>
        )}
      </TabsContent>
    </Tabs>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function Dashboard() {
  usePageTitle("Dashboard");
  const { profile, mode, setMode, user } = useAuth();
  const uid = user?.id;

  const posted = useQuery({
    queryKey: ["dash-posted", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("*")
        .eq("poster_id", uid!)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw toGinieError(error);
      return data ?? [];
    },
  });

  const helping = useQuery({
    queryKey: ["dash-helping", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("*")
        .eq("selected_helper_id", uid!)
        .order("updated_at", { ascending: false })
        .limit(50);
      if (error) throw toGinieError(error);
      return data ?? [];
    },
  });

  const offers = useQuery({
    queryKey: ["dash-offers", uid],
    enabled: !!uid && mode === "helper",
    queryFn: async () => {
      const { data: bids, error } = await supabase
        .from("bids")
        .select("*")
        .eq("helper_id", uid!)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw toGinieError(error);
      const ids = (bids ?? []).map((b) => b.job_id);
      if (ids.length === 0) return [] as { bid: Bid; job?: PublicJob }[];
      const { data: jobs, error: jobsError } = await supabase.from("public_jobs").select("*").in("id", ids);
      if (jobsError) throw toGinieError(jobsError);
      const byId = Object.fromEntries((jobs ?? []).map((j) => [j.id, j]));
      return (bids ?? []).map((bid) => ({ bid, job: byId[bid.job_id] as PublicJob | undefined }));
    },
  });

  const held = useQuery({
    queryKey: ["wallet-held", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("escrow").select("amount").eq("payer_id", uid!).eq("status", "held");
      if (error) throw toGinieError(error);
      return (data ?? []).reduce((sum, row) => sum + row.amount, 0);
    },
  });

  // Conversations are open for every in-progress job I'm part of, whichever side I'm on.
  const conversations = useMemo(() => {
    const mine = (posted.data ?? []).filter((j) => j.status === "in_progress");
    const theirs = (helping.data ?? []).filter((j) => j.status === "in_progress");
    return [...mine, ...theirs].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [posted.data, helping.data]);

  const awaitingConfirmation = useMemo(
    () => (posted.data ?? []).filter((j) => j.status === "in_progress" && j.helper_marked_done_at),
    [posted.data],
  );

  const otherIds = useMemo(
    () => conversations.map((j) => (j.poster_id === uid ? j.selected_helper_id : j.poster_id)).filter(Boolean) as string[],
    [conversations, uid],
  );

  const people = useQuery({
    queryKey: ["dash-people", [...otherIds].sort().join(",")],
    enabled: otherIds.length > 0,
    queryFn: () => fetchProfilesByIds(otherIds),
  });

  const nameOf = (id: string | null) => (id ? firstName(people.data?.[id]?.full_name) : "Your helper");
  const rating = Number(profile?.rating ?? 0);
  const givenName = profile?.full_name?.trim().split(/\s+/)[0] ?? "";

  return (
    <DashboardLayout>
      <div className="animate-fade-up">
        <MemberHero
          eyebrow={mode === "helper" ? "Helping others" : "Getting help"}
          title={
            <>
              {greeting()}
              {givenName ? (
                <>
                  , <em>{givenName}</em>
                </>
              ) : null}
            </>
          }
          description={
            mode === "helper"
              ? "Here's who you're helping and the offers you've made."
              : "Here's what you've asked for and who's helping."
          }
          actions={
            <>
              <Button asChild size="lg" className="h-11 flex-1 bg-white text-plum hover:bg-lavender sm:flex-none">
                <Link to="/post-job">
                  <Plus aria-hidden="true" /> Post a job
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-11 flex-1 border-white/30 bg-white/5 text-white hover:border-white/60 hover:bg-white/10 hover:text-white sm:flex-none"
              >
                <Link to="/jobs">
                  <Compass aria-hidden="true" /> Explore jobs
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="hidden h-11 text-white hover:bg-white/10 hover:text-white sm:inline-flex">
                <Link to="/helpers">
                  <Users aria-hidden="true" /> Find helpers
                </Link>
              </Button>
            </>
          }
          aside={
            <div className="flex flex-col gap-4 lg:items-end lg:gap-5">
              <ModeToggle mode={mode} onChange={setMode} />
              <Link
                to="/wallet"
                className="group block rounded-[22px] border border-white/15 bg-white/[0.07] p-4 backdrop-blur sm:p-5 transition-colors hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:min-w-[260px]"
                aria-label={`Wallet: ${profile?.credits_balance ?? 0} credits available`}
              >
                <Figure
                  invert
                  icon={CreditGlyph}
                  label="Available"
                  value={profile?.credits_balance ?? 0}
                  hint={
                    <span className="inline-flex items-center gap-1">
                      credits · open wallet <ArrowUpRight className="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  }
                />
              </Link>
            </div>
          }
        />

        {/* Figures */}
        <div className="mt-4 grid grid-cols-3 gap-3 sm:gap-4">
          <StatTile
            icon={Lock}
            label="In escrow"
            value={held.isLoading ? <Skeleton className="h-7 w-10" /> : held.data ?? 0}
            to="/wallet"
            hint="held for your jobs"
          />
          <StatTile icon={Star} label="Rating" value={rating ? rating.toFixed(1) : "New"} to="/profile" hint="from neighbours" />
          <StatTile icon={Briefcase} label="Done" value={profile?.completed_jobs ?? 0} to="/profile" hint="jobs completed" />
        </div>

        {/* Needs your attention */}
        {awaitingConfirmation.length > 0 && (
          <div className="mt-6 space-y-3" aria-live="polite">
            {awaitingConfirmation.map((job) => (
              <div
                key={job.id}
                className="relative flex flex-col gap-4 overflow-hidden rounded-[22px] border border-lilac bg-[linear-gradient(120deg,#FFFFFF_0%,#EAE3F3_100%)] p-5 pl-6 shadow-soft sm:flex-row sm:items-center sm:p-6 sm:pl-7"
              >
                <span className="absolute inset-y-0 left-0 w-1.5 bg-plum" aria-hidden="true" />
                <div className="flex flex-1 items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-plum text-white">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-plum">Needs your confirmation</p>
                    <p className="mt-1 font-medium text-ink">
                      {nameOf(job.selected_helper_id)} marked "{job.title}" as done
                    </p>
                    <p className="mt-0.5 text-sm text-mist">
                      Confirm to release {credits(job.credit_reward)} to them. Nothing moves until you do.
                    </p>
                  </div>
                </div>
                <Button asChild className="shrink-0">
                  <Link to={`/chat/${job.id}`}>
                    Review and confirm <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-6">
          <div className="space-y-6">
            {mode !== "helper" ? (
              <Panel icon={ClipboardList} title="Your requests" description="Jobs you've posted for neighbours to help with.">
                {posted.isLoading ? (
                  <RowsSkeleton />
                ) : posted.isError ? (
                  <ErrorState className="border-0 py-6" message={errorMessage(posted.error)} onRetry={() => void posted.refetch()} />
                ) : (
                  <JobTabs
                    jobs={posted.data ?? []}
                    rowFor={(job) => (
                      <JobRow
                        key={job.id}
                        to={job.status === "in_progress" ? `/chat/${job.id}` : `/job/${job.id}`}
                        title={job.title}
                        status={job.status}
                        reward={job.credit_reward}
                        category={job.category}
                        meta={`${categoryLabel(job.category)} · posted ${timeAgo(job.created_at)}`}
                      />
                    )}
                    emptyActive={
                      <EmptyState
                        icon={ClipboardList}
                        title="You haven't asked for help yet"
                        description="Post a request and people nearby can offer to help."
                        action={
                          <Button asChild>
                            <Link to="/post-job">
                              <Plus aria-hidden="true" /> Post a job
                            </Link>
                          </Button>
                        }
                      />
                    }
                  />
                )}
              </Panel>
            ) : (
              <>
                <Panel icon={HandHeart} title="Jobs you're helping with" description="Requests where you were chosen as the helper.">
                  {helping.isLoading ? (
                    <RowsSkeleton />
                  ) : helping.isError ? (
                    <ErrorState className="border-0 py-6" message={errorMessage(helping.error)} onRetry={() => void helping.refetch()} />
                  ) : (
                    <JobTabs
                      jobs={helping.data ?? []}
                      rowFor={(job) => (
                        <JobRow
                          key={job.id}
                          to={job.status === "in_progress" ? `/chat/${job.id}` : `/job/${job.id}`}
                          title={job.title}
                          status={job.status}
                          reward={job.credit_reward}
                          category={job.category}
                          meta={
                            job.status === "in_progress" && job.helper_marked_done_at
                              ? "You marked this as done. Waiting for confirmation."
                              : `${categoryLabel(job.category)} · updated ${timeAgo(job.updated_at)}`
                          }
                        />
                      )}
                      emptyActive={
                        <EmptyState
                          icon={HandHeart}
                          title="You're not helping with anything yet"
                          description="Find a request nearby and offer a hand. You'll earn credits when it's done."
                          action={
                            <Button asChild>
                              <Link to="/jobs">
                                <Search aria-hidden="true" /> Explore jobs
                              </Link>
                            </Button>
                          }
                        />
                      }
                    />
                  )}
                </Panel>

                <Panel icon={Search} title="Offers waiting for a reply" description="The poster hasn't chosen a helper yet.">
                  {offers.isLoading ? (
                    <RowsSkeleton rows={2} />
                  ) : offers.isError ? (
                    <ErrorState className="border-0 py-6" message={errorMessage(offers.error)} onRetry={() => void offers.refetch()} />
                  ) : (offers.data ?? []).length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-line bg-canvas/60 px-4 py-8 text-center text-sm text-mist">
                      When you offer to help with a job, it shows here until the poster decides.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {(offers.data ?? []).map(({ bid, job }) => (
                        <JobRow
                          key={bid.id}
                          to={`/job/${bid.job_id}`}
                          title={job?.title ?? "A job that's no longer listed"}
                          status={job?.status ?? "cancelled"}
                          reward={job?.credit_reward ?? bid.suggested_credits ?? 0}
                          category={job?.category}
                          meta={`You offered ${timeAgo(bid.created_at)}${bid.timeline ? ` · ${bid.timeline}` : ""}`}
                        />
                      ))}
                    </ul>
                  )}
                </Panel>
              </>
            )}
          </div>

          <Panel icon={MessageCircle} title="Conversations" description="Chats open once a helper is chosen." className="self-start">
            {posted.isLoading || helping.isLoading ? (
              <RowsSkeleton rows={2} />
            ) : conversations.length === 0 ? (
              <EmptyState
                icon={MessageCircle}
                title="No active conversations"
                description="When you choose a helper, or someone chooses you, your chat appears here."
                className="py-10"
              />
            ) : (
              <ul className="space-y-2">
                {conversations.map((job) => {
                  const otherId = job.poster_id === uid ? job.selected_helper_id : job.poster_id;
                  const other = otherId ? people.data?.[otherId] : undefined;
                  return (
                    <li key={job.id}>
                      <Link
                        to={`/chat/${job.id}`}
                        className="flex items-center gap-3 rounded-2xl border border-transparent p-3 transition-colors hover:border-line hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
                      >
                        <UserAvatar src={other?.avatar_url} name={other?.full_name} size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{nameOf(otherId)}</p>
                          <p className="truncate text-xs text-mist">{job.title}</p>
                        </div>
                        {job.poster_id === uid && job.helper_marked_done_at && (
                          <span className="shrink-0 rounded-full bg-plum px-2 py-0.5 text-[11px] font-medium text-white">
                            Confirm
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        {/* Discover */}
        <section className="mt-10" aria-labelledby="discover-heading">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Discover</p>
              <h2 id="discover-heading" className="mt-2 text-lg font-semibold">
                {mode === "helper" ? "What could you help with?" : "Need a hand with something else?"}
              </h2>
            </div>
            <Link to="/services" className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-plum underline-offset-4 hover:underline">
              All categories <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="no-scrollbar -mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
            {NAMED_CATEGORIES.slice(0, 5).map((c) => (
              <li key={c.key} className="w-[44%] shrink-0 snap-start sm:w-auto">
                <Link
                  to={`/services/${encodeURIComponent(c.key)}`}
                  className="group block overflow-hidden rounded-[18px] border border-line bg-white shadow-soft transition-[box-shadow,border-color] hover:border-lilac hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
                >
                  <CategoryArt category={c.key} label={false} className="aspect-[4/3]" />
                  <span className="flex items-center justify-between gap-2 px-3.5 py-3 text-sm font-medium text-ink group-hover:text-plum">
                    <span className="truncate">{c.label}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </DashboardLayout>
  );
}
