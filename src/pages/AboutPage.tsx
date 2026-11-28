import { Link } from "react-router-dom";
import { ArrowRight, Eye, Feather, HeartHandshake, Repeat } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import Photo, { PhotoCredit } from "@/components/ginie/Photo";
import Reveal from "@/components/ginie/Reveal";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { authPath } from "@/lib/auth-redirect";
import { usePageTitle } from "@/hooks/usePageTitle";

const VALUES = [
  {
    icon: Repeat,
    title: "Reciprocity",
    body: "Everyone is both a helper and someone who sometimes needs help. Credits keep that balance visible and fair.",
  },
  {
    icon: HeartHandshake,
    title: "Trust",
    body: "Verification, honest ratings and escrow give people the confidence to open their door to a neighbour.",
  },
  {
    icon: Eye,
    title: "Privacy",
    body: "We show only what's needed: an approximate area, a first name, a public profile. Everything else stays private.",
  },
  {
    icon: Feather,
    title: "Simplicity",
    body: "Asking for help should feel as easy as knocking next door. No bidding wars, no fees, no fine print.",
  },
];

export default function AboutPage() {
  usePageTitle("About");
  const { user } = useAuth();

  return (
    <AppShell>
      {/* Opening */}
      <section className="page-wide pt-10 sm:pt-14" aria-labelledby="about-heading">
        <div className="max-w-4xl animate-hero-in">
          <p className="eyebrow">About Ginie</p>
          <h1 id="about-heading" className="display-1 mt-4 text-balance">
            Good neighbours make life <em>easier.</em>
          </h1>
          <p className="lede mt-6 max-w-2xl">
            Most of us live surrounded by people with skills we could use and time we could share, yet we rarely ask. Ginie is
            a neighbourhood help exchange that makes asking, and offering, feel natural again.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-3 gap-3 sm:mt-16 sm:gap-5">
          <Photo
            slug="family-gathering"
            priority
            focus="42% 55%"
            sizes="(min-width: 1320px) 860px, 66vw"
            className="col-span-3 aspect-[16/10] rounded-[24px] shadow-photo sm:col-span-2 sm:aspect-auto sm:h-full sm:rounded-[28px]"
          />
          <div className="col-span-3 grid grid-cols-2 gap-3 sm:col-span-1 sm:grid-cols-1 sm:gap-5">
            <Photo slug="pune-rooftops" sizes="(min-width: 640px) 33vw, 50vw" className="aspect-[4/5] rounded-[24px] shadow-photo sm:aspect-[4/3.2] sm:rounded-[28px]" />
            <Photo slug="balcony-flowers" sizes="(min-width: 640px) 33vw, 50vw" className="aspect-[4/5] rounded-[24px] shadow-photo sm:aspect-[4/3.2] sm:rounded-[28px]" focus="50% 42%" />
          </div>
        </div>
        <p className="mt-4 text-xs text-mist">
          Photos are illustrative, from Unsplash photographers.{" "}
          <Link to="/credits" className="underline underline-offset-2 hover:text-plum">
            Photo credits
          </Link>
        </p>
      </section>

      {/* Not another gig app */}
      <section className="page-wide pt-24 lg:pt-32" aria-labelledby="gig-heading">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-20">
          <Reveal>
            <p className="eyebrow">Our idea</p>
            <h2 id="gig-heading" className="display-2 mt-3 text-balance">
              Not another <em>gig app.</em>
            </h2>
            <blockquote className="mt-8 border-l-2 border-lilac pl-6 font-serif text-[24px] leading-[1.3] text-ink sm:text-[28px]">
              Gig platforms are built around transactions between strangers. Ginie is built around relationships between
              neighbours.
            </blockquote>
          </Reveal>
          <Reveal className="space-y-8 lg:pt-12">
            <p className="text-pretty text-[17px] leading-relaxed text-mist">
              There's no cash and no commission, just people exchanging time and skills through community credits, so help can
              flow in every direction.
            </p>
            <div>
              <h3 className="display-3">Why credits?</h3>
              <p className="mt-3 text-pretty text-[17px] leading-relaxed text-mist">
                Credits are a simple way to say thank you and to keep things balanced. Help someone today, and you'll have credits
                ready when you need a hand yourself. They're never sold or cashed out, because the point isn't to earn money.
                It's to know the people around you.
              </p>
            </div>
            <Link to="/how-it-works#credits" className="inline-flex items-center gap-1.5 text-sm font-medium text-plum underline-offset-4 hover:underline">
              How credits work <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Values */}
      <section className="page-wide pt-24 lg:pt-32" aria-labelledby="values-heading">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20">
          <Reveal className="lg:sticky lg:top-24">
            <Photo slug="bench-friends" decorative focus="50% 78%" sizes="(min-width: 1024px) 560px, 100vw" className="aspect-[4/3] rounded-[28px] shadow-photo lg:aspect-[4/4.4]" />
            <PhotoCredit slug="bench-friends" className="mt-3 block text-mist" />
          </Reveal>
          <Reveal>
            <p className="eyebrow">What we care about</p>
            <h2 id="values-heading" className="display-2 mt-3 text-balance">
              Four things we <em>won't compromise.</em>
            </h2>
            <ol className="mt-10 divide-y divide-line border-y border-line">
              {VALUES.map((v, i) => (
                <li key={v.title} className="flex gap-5 py-7">
                  <span className="w-10 shrink-0 font-serif text-[30px] leading-none text-plum tabular-nums">0{i + 1}</span>
                  <div>
                    <h3 className="flex items-center gap-2 text-lg font-semibold">
                      <v.icon className="h-[18px] w-[18px] text-dusty" aria-hidden="true" />
                      {v.title}
                    </h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-mist">{v.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {/* Closing */}
      <section className="page-wide pt-24 lg:pt-32" aria-labelledby="about-cta-heading">
        <Reveal className="grid grid-cols-1 overflow-hidden rounded-[28px] bg-lavender sm:rounded-[36px] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="flex flex-col justify-center p-8 sm:p-12 lg:p-16">
            <p className="eyebrow">Help each other. Grow together.</p>
            <h2 id="about-cta-heading" className="display-2 mt-3 text-balance">
              See what your neighbours <em>need today.</em>
            </h2>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/jobs">
                  Explore jobs <ArrowRight />
                </Link>
              </Button>
              {!user && (
                <Button asChild size="lg" variant="outline" className="bg-white/60">
                  <Link to={authPath("signup", "/dashboard")}>Join Ginie</Link>
                </Button>
              )}
            </div>
          </div>
          <div className="relative isolate min-h-[260px] bg-ink lg:min-h-[420px]">
            <Photo slug="cooking-together" decorative sizes="(min-width: 1024px) 560px, 100vw" className="absolute inset-0" focus="62% 50%" />
            <PhotoCredit slug="cooking-together" className="absolute bottom-4 right-5 text-white/85" />
          </div>
        </Reveal>
      </section>
    </AppShell>
  );
}
