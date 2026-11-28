import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, BadgeCheck, HandHeart, Lock, MapPin, Repeat, Search, ShieldCheck, Sparkles } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import JobCard from "@/components/ginie/JobCard";
import Photo, { PhotoCredit } from "@/components/ginie/Photo";
import Reveal from "@/components/ginie/Reveal";
import ProtectedAction from "@/components/auth/ProtectedAction";
import { ErrorState } from "@/components/ginie/States";
import { CreditGlyph } from "@/components/ginie/Badges";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { fetchCommunityStats, fetchFeaturedJobs } from "@/lib/api/public";
import { NAMED_CATEGORIES, type ServiceCategory } from "@/lib/categories";
import type { PhotoSlug } from "@/lib/photos";
import { authPath } from "@/lib/auth-redirect";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// A. Hero
// ---------------------------------------------------------------------------

function HeroSearch() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"jobs" | "helpers">("jobs");
  const [what, setWhat] = useState("");
  const [where, setWhere] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (what.trim()) params.set("q", what.trim());
    if (mode === "jobs" && where.trim()) params.set("area", where.trim());
    const qs = params.toString();
    navigate(`${mode === "jobs" ? "/jobs" : "/helpers"}${qs ? `?${qs}` : ""}`);
  };

  return (
    <form onSubmit={submit} role="search" aria-label="Search Ginie" className="w-full max-w-[720px]">
      <div className="mb-3 inline-flex rounded-full bg-white/15 p-1 backdrop-blur" role="radiogroup" aria-label="What to search">
        {[
          { value: "jobs", label: "Ways to help" },
          { value: "helpers", label: "Neighbours who help" },
        ].map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={mode === option.value}
            onClick={() => setMode(option.value as "jobs" | "helpers")}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
              mode === option.value ? "bg-white text-plum shadow-soft" : "text-white/90 hover:text-white",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-1 rounded-[22px] bg-white p-2 shadow-raised sm:flex-row sm:items-center sm:rounded-full sm:p-1.5">
        <label className="flex flex-1 flex-col rounded-2xl px-4 py-2 transition-colors focus-within:bg-canvas sm:rounded-full sm:px-5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink">Looking for</span>
          <input
            value={what}
            onChange={(e) => setWhat(e.target.value)}
            placeholder={mode === "jobs" ? "Dog walking, moving help, maths…" : "Gardening, phones, repairs…"}
            className="w-full bg-transparent text-[15px] text-ink placeholder:text-mist focus:outline-none"
            maxLength={60}
          />
        </label>
        {mode === "jobs" && (
          <>
            <span className="mx-1 hidden h-8 w-px bg-line sm:block" aria-hidden="true" />
            <label className="flex flex-1 flex-col rounded-2xl px-4 py-2 transition-colors focus-within:bg-canvas sm:rounded-full sm:px-5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink">Near</span>
              <input
                value={where}
                onChange={(e) => setWhere(e.target.value)}
                placeholder="Your area or neighbourhood"
                className="w-full bg-transparent text-[15px] text-ink placeholder:text-mist focus:outline-none"
                maxLength={60}
              />
            </label>
          </>
        )}
        <Button type="submit" size="lg" className="h-12 rounded-2xl px-6 sm:h-14 sm:rounded-full sm:px-7">
          <Search className="!h-[18px] !w-[18px]" aria-hidden="true" />
          Search
        </Button>
      </div>
    </form>
  );
}

function Hero() {
  return (
    <section className="page-wide pt-3 sm:pt-5" aria-labelledby="hero-heading">
      {/*
        Phones: the photo sits on top and fades into deep ink, with the words
        below it. Large screens: the words sit over the photo on a left scrim.
      */}
      <div className="relative isolate flex flex-col overflow-hidden rounded-[28px] bg-ink shadow-photo sm:rounded-[36px] lg:min-h-[700px]">
        <Photo
          slug="hero-doorway"
          priority
          sizes="(min-width: 1320px) 1290px, 100vw"
          className="absolute inset-x-0 top-0 -z-10 h-[400px] sm:h-[500px] lg:inset-0 lg:h-full"
          focus="68% 30%"
          imgClassName="lg:[object-position:58%_40%]"
        />
        <div className="absolute inset-x-0 top-0 -z-10 h-[400px] bg-[linear-gradient(to_bottom,hsl(var(--ink)/0)_30%,hsl(var(--ink)/0.75)_75%,hsl(var(--ink))_100%)] sm:h-[500px] lg:hidden" />
        <div className="scrim-left absolute inset-0 -z-10 hidden lg:block" />
        <div className="absolute inset-x-0 bottom-0 -z-10 hidden h-1/2 bg-gradient-to-t from-ink/40 to-transparent lg:block" />

        <div className="flex flex-col gap-7 px-5 pb-8 pt-[250px] sm:px-10 sm:pb-10 sm:pt-[330px] lg:mt-auto lg:p-16">
          <div className="max-w-[640px] animate-hero-in">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/85">Your neighbourhood help exchange</p>
            <h1 id="hero-heading" className="display-1 mt-4 text-balance text-white [&_em]:text-lilac">
              Good neighbours make life <em>easier.</em>
            </h1>
            <p className="mt-5 max-w-lg text-pretty text-[17px] leading-relaxed text-white/90 sm:text-lg">
              Find a helping hand. Share what you know. Make your neighbourhood a little better.
            </p>
          </div>
          <div className="animate-hero-in [animation-delay:150ms]">
            <HeroSearch />
          </div>
          <ul className="flex flex-col gap-2 text-sm text-white/90 sm:flex-row sm:flex-wrap sm:gap-x-6">
            <li className="inline-flex items-center gap-2">
              <CreditGlyph className="h-4 w-4 text-lilac" /> No money changes hands
            </li>
            <li className="inline-flex items-center gap-2">
              <Lock className="h-4 w-4 text-lilac" aria-hidden="true" /> Credits held until the job is done
            </li>
            <li className="inline-flex items-center gap-2">
              <BadgeCheck className="h-4 w-4 text-lilac" aria-hidden="true" /> Verified neighbours
            </li>
          </ul>
        </div>
        <PhotoCredit slug="hero-doorway" className="absolute right-4 top-4 text-white/80 lg:bottom-4 lg:top-auto" />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// B. Explore by category
// ---------------------------------------------------------------------------

function CategoryTile({ category, lead = false, className }: { category: ServiceCategory; lead?: boolean; className?: string }) {
  return (
    <Link
      to={`/services/${encodeURIComponent(category.key)}`}
      className={cn(
        "group relative isolate flex overflow-hidden rounded-[22px] bg-ink shadow-soft transition-shadow duration-300 hover:shadow-photo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty focus-visible:ring-offset-2",
        className,
      )}
    >
      <Photo
        slug={category.photo}
        decorative
        zoom
        sizes={lead ? "(min-width: 1024px) 640px, (min-width: 640px) 50vw, 80vw" : "(min-width: 1024px) 320px, (min-width: 640px) 50vw, 80vw"}
        className="absolute inset-0 -z-10"
      />
      <div className="scrim-bottom absolute inset-0 -z-10" />
      <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-plum opacity-0 shadow-soft transition-all duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 max-lg:opacity-100">
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="mt-auto p-5 sm:p-6">
        <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur">
          <category.icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <h3 className={cn("text-white", lead ? "display-3 sm:text-[36px]" : "text-lg font-semibold leading-snug")}>{category.label}</h3>
        <p className={cn("mt-1 text-pretty text-sm leading-relaxed text-white/85", !lead && "line-clamp-2")}>{category.description}</p>
      </div>
    </Link>
  );
}

function Categories() {
  const [lead, ...rest] = NAMED_CATEGORIES;
  return (
    <section className="page-wide pt-24 lg:pt-32" aria-labelledby="categories-heading">
      <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow">Explore by category</p>
          <h2 id="categories-heading" className="display-2 mt-3 text-balance">
            Whatever you need, someone nearby <em>knows how.</em>
          </h2>
        </div>
        <Link to="/services" className="inline-flex items-center gap-1.5 text-sm font-medium text-plum underline-offset-4 hover:underline">
          All categories <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Reveal>

      {/* Mobile: a swipeable row. Larger screens: an editorial grid with one lead tile. */}
      <div className="no-scrollbar -mx-4 mt-10 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:hidden" aria-label="Categories">
        {NAMED_CATEGORIES.map((category) => (
          <CategoryTile key={category.key} category={category} className="aspect-[4/5] w-[74%] shrink-0 snap-start" />
        ))}
      </div>
      <Reveal className="mt-12 hidden grid-cols-2 gap-4 sm:grid lg:grid-cols-4 lg:grid-rows-[repeat(3,minmax(0,240px))]">
        <CategoryTile category={lead} lead className="col-span-2 aspect-[16/10] lg:row-span-2 lg:aspect-auto" />
        {rest.map((category) => (
          <CategoryTile key={category.key} category={category} className="aspect-[4/3] lg:aspect-auto" />
        ))}
      </Reveal>
      <p className="mt-4 text-xs text-mist">Photos are illustrative, from Unsplash photographers. <Link to="/credits" className="underline underline-offset-2 hover:text-plum">Photo credits</Link></p>
    </section>
  );
}

// ---------------------------------------------------------------------------
// C. How Ginie works
// ---------------------------------------------------------------------------

const STEPS: { n: string; title: string; body: string; photo: PhotoSlug }[] = [
  { n: "01", title: "Ask", body: "Need a hand? Post what you need and offer a few community credits.", photo: "phone-laugh" },
  { n: "02", title: "Connect", body: "Neighbours nearby see your request and offer to help.", photo: "friends-talking" },
  { n: "03", title: "Help", body: "Choose a helper, chat privately and get it done together.", photo: "shed-sharing" },
  { n: "04", title: "Give back", body: "Confirm the job is done. Your helper earns the credits to spend on help of their own.", photo: "watering-plants" },
];

function HowItWorks() {
  return (
    <section className="pt-24 lg:pt-32" aria-labelledby="how-heading">
      <div className="page-wide">
        <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">How Ginie works</p>
            <h2 id="how-heading" className="display-2 mt-3 text-balance">
              From asking to giving back, <em>in four steps.</em>
            </h2>
          </div>
          <Link to="/how-it-works" className="inline-flex items-center gap-1.5 text-sm font-medium text-plum underline-offset-4 hover:underline">
            The full guide <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Reveal>
        <ol className="no-scrollbar -mx-4 mt-12 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <Reveal as="li" key={step.n} delay={i * 90} className="w-[78%] shrink-0 snap-start sm:w-auto">
              <div className="relative">
                <Photo
                  slug={step.photo}
                  decorative
                  sizes="(min-width: 1024px) 300px, (min-width: 640px) 45vw, 78vw"
                  className={cn("aspect-[4/5] rounded-[22px] shadow-soft", i % 2 === 1 && "lg:mt-10")}
                />
                <span className={cn("absolute left-4 top-4 font-serif text-[44px] leading-none text-white drop-shadow-[0_2px_12px_rgba(48,36,66,0.45)]", i % 2 === 1 && "lg:top-14")}>
                  {step.n}
                </span>
              </div>
              <h3 className="display-3 mt-5">{step.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-mist">{step.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// D. Not everything needs a price tag
// ---------------------------------------------------------------------------

const CREDIT_POINTS = [
  { icon: HandHeart, title: "Earn by helping", body: "When a job you helped with is confirmed done, the credits offered are yours." },
  { icon: Repeat, title: "Spend when you need a hand", body: "Offer 1 to 20 credits on a request. Everyone starts with 10 welcome credits." },
  { icon: Lock, title: "Held safely until it's done", body: "Credits are set aside when you post and only released when you confirm." },
];

function PriceTag() {
  return (
    <section className="page-wide pt-24 lg:pt-32" aria-labelledby="credits-heading">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-20">
        <Reveal className="relative">
          <Photo
            slug="family-gathering"
            decorative
            sizes="(min-width: 1024px) 680px, 100vw"
            className="aspect-[4/3.4] rounded-[28px] shadow-photo sm:aspect-[16/11]"
          />
          <div className="absolute -bottom-6 left-4 right-4 rounded-2xl border border-line bg-white/95 p-4 shadow-raised backdrop-blur sm:left-auto sm:right-6 sm:max-w-[300px] sm:p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lavender text-plum">
                <CreditGlyph className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">Credits, not cash</p>
                <p className="text-xs leading-relaxed text-mist">They can't be bought or cashed out. They only move when help happens.</p>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal className="pt-4 lg:pt-0">
          <p className="eyebrow">Community credits</p>
          <h2 id="credits-heading" className="display-2 mt-3 text-balance">
            Not everything needs a <em>price tag.</em>
          </h2>
          <p className="lede mt-5 max-w-lg">
            On Ginie, people exchange time and skills through credits. Help someone today, then use your credits when you need a
            hand yourself.
          </p>
          <ul className="mt-9 space-y-6">
            {CREDIT_POINTS.map((point) => (
              <li key={point.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-plum shadow-soft">
                  <point.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-semibold">{point.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-mist">{point.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link to="/how-it-works#credits" className="mt-9 inline-flex items-center gap-1.5 text-sm font-medium text-plum underline-offset-4 hover:underline">
            How credits work <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// E. What's happening near you (real jobs only)
// ---------------------------------------------------------------------------

function QuietNeighbourhood() {
  return (
    <div className="relative isolate overflow-hidden rounded-[28px] border border-line bg-white px-6 py-14 text-center shadow-soft sm:px-12 sm:py-20">
      <svg className="absolute left-1/2 top-1/2 -z-10 h-[140%] w-auto -translate-x-1/2 -translate-y-1/2 text-lilac/50" viewBox="0 0 400 400" fill="none" aria-hidden="true">
        {[50, 95, 140, 185].map((r) => (
          <circle key={r} cx="200" cy="200" r={r} stroke="currentColor" strokeWidth="1" />
        ))}
      </svg>
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lavender text-plum">
        <MapPin className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="display-3 mx-auto mt-5 max-w-md text-balance">It's quiet around here, for now</h3>
      <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-mist">
        No one has asked for help yet. Post the first request and get your neighbourhood started.
      </p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <ProtectedAction intent="post" redirectTo="/post-job">
          <Button asChild size="lg">
            <Link to="/post-job">Post a request</Link>
          </Button>
        </ProtectedAction>
        <Button asChild size="lg" variant="outline">
          <Link to="/helpers">Meet helpers</Link>
        </Button>
      </div>
    </div>
  );
}

function NearYou() {
  const featured = useQuery({ queryKey: ["featured-jobs", 4], queryFn: () => fetchFeaturedJobs(4) });
  const jobs = featured.data ?? [];
  const [first, ...others] = jobs;

  return (
    <section className="page-wide pt-24 lg:pt-32" aria-labelledby="near-heading">
      <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow">Live on Ginie</p>
          <h2 id="near-heading" className="display-2 mt-3 text-balance">
            What's happening <em>near you.</em>
          </h2>
          <p className="lede mt-4">Real requests from neighbours, newest first.</p>
        </div>
        <Button asChild variant="outline" className="self-start sm:self-auto">
          <Link to="/jobs">
            Explore all jobs <ArrowRight />
          </Link>
        </Button>
      </Reveal>

      <div className="mt-10">
        {featured.isLoading ? (
          <div className="space-y-5" role="status" aria-label="Loading jobs">
            <Skeleton className="h-[320px] w-full rounded-[20px]" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[340px] rounded-[20px]" />
              ))}
            </div>
          </div>
        ) : featured.isError ? (
          <ErrorState message="We couldn't load jobs right now." onRetry={() => featured.refetch()} />
        ) : first ? (
          <div className="space-y-5">
            <Reveal>
              <JobCard job={first} variant="feature" />
            </Reveal>
            {others.length > 0 && (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {others.map((job, i) => (
                  <Reveal key={job.id} delay={i * 80}>
                    <JobCard job={job} />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        ) : (
          <QuietNeighbourhood />
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// F. Why Ginie
// ---------------------------------------------------------------------------

const PILLARS = [
  { icon: Repeat, title: "Reciprocity", body: "Everyone asks and everyone helps. Credits keep it balanced, so no one is only ever giving." },
  { icon: ShieldCheck, title: "Trust", body: "Optional identity checks, honest ratings after every job, and chat that stays private." },
  { icon: MapPin, title: "Truly local", body: "Help from people who live around you. Only approximate areas are ever shown publicly." },
];

function WhyGinie() {
  const stats = useQuery({ queryKey: ["community-stats"], queryFn: fetchCommunityStats });
  // Show community numbers once they say something; never pad them.
  const showStats = !!stats.data && (stats.data.members ?? 0) >= 25;

  return (
    <section className="page-wide pt-24 lg:pt-32" aria-labelledby="why-heading">
      <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-20">
        <Reveal className="relative order-2 pb-16 sm:pb-20 lg:order-1">
          <Photo slug="bench-friends" decorative sizes="(min-width: 1024px) 560px, 90vw" className="ml-auto aspect-[4/3.6] w-[88%] rounded-[28px] shadow-photo" />
          <Photo
            slug="pune-rooftops"
            decorative
            sizes="(min-width: 1024px) 240px, 40vw"
            className="absolute bottom-0 left-0 aspect-[3/4] w-[40%] rounded-[22px] shadow-photo ring-[6px] ring-canvas"
          />
        </Reveal>

        <Reveal className="order-1 lg:order-2">
          <p className="eyebrow">Why Ginie</p>
          <h2 id="why-heading" className="display-2 mt-3 text-balance">
            Small acts of help make <em>stronger neighbourhoods.</em>
          </h2>
          <p className="lede mt-5 max-w-lg">
            Carrying groceries upstairs, fixing a leaking tap, an hour of maths before an exam. Ginie turns small moments into
            relationships, so the people around you become people you know.
          </p>
          <ul className="mt-10 divide-y divide-line border-y border-line">
            {PILLARS.map((pillar) => (
              <li key={pillar.title} className="flex gap-5 py-5">
                <pillar.icon className="mt-0.5 h-5 w-5 shrink-0 text-plum" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-semibold">{pillar.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-mist">{pillar.body}</p>
                </div>
              </li>
            ))}
          </ul>
          {showStats && stats.data && (
            <dl className="mt-10 grid grid-cols-3 gap-6">
              {[
                { label: "Neighbours", value: stats.data.members },
                { label: "Jobs done", value: stats.data.completed_jobs },
                { label: "Credits exchanged", value: stats.data.credits_exchanged },
              ].map((s) => (
                <div key={s.label}>
                  <dd className="font-serif text-[34px] leading-none text-plum tabular-nums">{(s.value ?? 0).toLocaleString()}</dd>
                  <dt className="mt-2 text-xs text-mist">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </Reveal>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// G. Join the community
// ---------------------------------------------------------------------------

function JoinCommunity() {
  const { user } = useAuth();
  return (
    <section className="page-wide pt-24 lg:pt-32" aria-labelledby="join-heading">
      <Reveal className="relative isolate overflow-hidden rounded-[28px] bg-ink sm:rounded-[36px]">
        <Photo slug="sikkim-street" decorative focus="30% 100%" sizes="(min-width: 1320px) 1290px, 100vw" className="absolute inset-0 -z-10" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,hsl(264_29%_14%/0.55)_0%,hsl(264_32%_20%/0.78)_100%)]" />
        <div className="flex min-h-[520px] flex-col items-center justify-center px-6 py-20 text-center sm:min-h-[560px]">
          <Sparkles className="h-6 w-6 text-lilac" aria-hidden="true" />
          <h2 id="join-heading" className="display-1 mt-6 max-w-3xl text-balance text-white [&_em]:text-lilac sm:text-[56px] lg:text-[64px]">
            Someone nearby might be able to <em>help.</em>
          </h2>
          <p className="mt-5 max-w-md text-pretty text-[17px] leading-relaxed text-white/85">
            Join your neighbours, offer what you're good at, and ask for a hand when you need one.
          </p>
          <div className="mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button asChild size="lg" className="h-12 bg-white px-7 text-plum hover:bg-lavender">
              <Link to="/jobs">Explore Jobs</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 border-white/40 bg-white/5 px-7 text-white backdrop-blur hover:border-white/70 hover:bg-white/15 hover:text-white">
              <Link to={user ? "/dashboard" : authPath("signup", "/dashboard")}>{user ? "Go to your dashboard" : "Join Ginie"}</Link>
            </Button>
          </div>
        </div>
        <PhotoCredit slug="sikkim-street" className="absolute bottom-4 right-5 text-white/70" />
      </Reveal>
    </section>
  );
}

export default function HomePage() {
  usePageTitle(null);
  return (
    <AppShell>
      <Hero />
      <Categories />
      <HowItWorks />
      <PriceTag />
      <NearYou />
      <WhyGinie />
      <JoinCommunity />
    </AppShell>
  );
}
