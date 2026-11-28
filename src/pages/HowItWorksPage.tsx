import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  HandHeart,
  Handshake,
  Lock,
  MapPin,
  MessageCircle,
  PenLine,
  RotateCcw,
  Search,
  Star,
  Users,
} from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import Photo, { PhotoCredit } from "@/components/ginie/Photo";
import Reveal from "@/components/ginie/Reveal";
import ProtectedAction from "@/components/auth/ProtectedAction";
import { CreditGlyph } from "@/components/ginie/Badges";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import type { PhotoSlug } from "@/lib/photos";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/utils";

const ASKING = [
  { icon: PenLine, title: "Describe what you need", body: "Pick a category, add a few details and the general area. Photos help." },
  { icon: CreditGlyph, title: "Offer credits", body: "Choose a reward between 1 and 20 credits. They're held safely in escrow straight away." },
  { icon: Users, title: "Pick a helper", body: "Compare offers, ratings and verification, then choose the person who feels right." },
  { icon: Handshake, title: "Confirm when it's done", body: "Chat privately to arrange details. When you're happy, confirm and the credits are released." },
];

const HELPING = [
  { icon: Search, title: "Find something you can do", body: "Browse requests by category or area. No account needed to look around." },
  { icon: MessageCircle, title: "Make an offer", body: "Say hello, explain how you can help and when. You can suggest a different reward." },
  { icon: HandHeart, title: "Lend a hand", body: "If you're chosen, a private chat opens. Mark the job as done when you've finished." },
  { icon: Star, title: "Earn credits and trust", body: "Credits arrive when the poster confirms. Ratings build your reputation over time." },
];

const FAQ = [
  {
    q: "Is Ginie free to use?",
    a: "Yes. Browsing is open to everyone and creating an account is free. Help is exchanged through community credits, never money.",
  },
  {
    q: "Are credits money?",
    a: "No. Credits only exist to keep help flowing both ways. They can't be bought, sold or cashed out, and they have no value outside Ginie.",
  },
  {
    q: "How do I get credits?",
    a: "Everyone starts with 10 welcome credits. You earn more each time someone confirms a job you helped with, and the community gives a small daily top-up to active members.",
  },
  {
    q: "What happens if a job doesn't go to plan?",
    a: "Before you choose a helper you can cancel and get every credit back immediately. Once someone is helping, the credits stay in escrow until you confirm, and our team can step in to refund or release them fairly.",
  },
  {
    q: "Who can see where I live?",
    a: "Nobody sees an exact location. Jobs and helpers are shown only as an area of roughly a kilometre, and helpers appear on the map only while they choose to be available. Share an exact address in your private chat, after you've chosen someone.",
  },
  {
    q: "How does verification work?",
    a: "Members can verify their identity with an Aadhaar card. The images are stored privately, only reviewing admins can open them for a few minutes at a time, and only the last four digits of the number are kept. Verified members get a badge.",
  },
];

type Step = (typeof ASKING)[number];

/** A numbered, editorial list of steps with hairline dividers. */
function StepList({ steps }: { steps: Step[] }) {
  return (
    <ol className="divide-y divide-line border-y border-line">
      {steps.map((s, i) => (
        <li key={s.title} className="flex gap-5 py-6">
          <span className="w-10 shrink-0 font-serif text-[30px] leading-none text-plum tabular-nums">0{i + 1}</span>
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <s.icon className="h-4 w-4 shrink-0 text-dusty" aria-hidden="true" />
              {s.title}
            </h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-mist">{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** One journey: a photograph beside its steps, alternating sides. */
function Journey({
  id,
  eyebrow,
  title,
  body,
  steps,
  photo,
  flip = false,
}: {
  id: string;
  eyebrow: string;
  title: React.ReactNode;
  body: string;
  steps: Step[];
  photo: PhotoSlug;
  flip?: boolean;
}) {
  return (
    <section className="page-wide pt-20 lg:pt-28" aria-labelledby={id}>
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-20">
        <Reveal className={cn("lg:sticky lg:top-24", flip && "lg:order-2")}>
          <Photo slug={photo} decorative sizes="(min-width: 1024px) 600px, 100vw" className="aspect-[4/3] rounded-[28px] shadow-photo lg:aspect-[4/4.2]" />
          <PhotoCredit slug={photo} className="mt-3 block text-mist" />
        </Reveal>
        <Reveal className={cn(flip && "lg:order-1")}>
          <p className="eyebrow">{eyebrow}</p>
          <h2 id={id} className="display-2 mt-3 text-balance">
            {title}
          </h2>
          <p className="lede mt-4 max-w-lg">{body}</p>
          <div className="mt-8">
            <StepList steps={steps} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const ESCROW = [
  { icon: Lock, title: "Held when you post", body: "The credits you offer leave your balance and wait in escrow. Nobody can spend them." },
  { icon: Handshake, title: "Released when you confirm", body: "Your helper marks the job done; you confirm. The credits move to them exactly once." },
  { icon: RotateCcw, title: "Returned if you cancel", body: "Cancel before choosing a helper and every credit comes straight back to you." },
];

const TRUST = [
  { icon: BadgeCheck, title: "Verified neighbours", body: "Optional identity checks, reviewed by a person." },
  { icon: Star, title: "Honest ratings", body: "Only the two people in a completed job can rate it, once." },
  { icon: MessageCircle, title: "Private chat", body: "Only the poster and the chosen helper can read it." },
  { icon: MapPin, title: "Approximate areas", body: "Locations are shown to about a kilometre, never exactly." },
];

export default function HowItWorksPage() {
  usePageTitle("How it works");
  return (
    <AppShell>
      {/* Hero */}
      <section className="page-wide pt-10 sm:pt-14" aria-labelledby="how-heading">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div className="animate-hero-in">
            <p className="eyebrow">How it works</p>
            <h1 id="how-heading" className="display-1 mt-4 text-balance">
              Ask for help. Offer help. <em>Keep it fair.</em>
            </h1>
            <p className="lede mt-6 max-w-xl">
              Ginie connects neighbours who need a hand with neighbours who can give one. Here's how a request goes from
              asking to giving back.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/jobs">
                  Explore jobs <ArrowRight />
                </Link>
              </Button>
              <ProtectedAction intent="post" redirectTo="/post-job">
                <Button asChild size="lg" variant="outline">
                  <Link to="/post-job">Ask for help</Link>
                </Button>
              </ProtectedAction>
            </div>
            <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-2 text-sm">
              {[
                { href: "#asking-heading", label: "Asking for help" },
                { href: "#helping-heading", label: "Helping" },
                { href: "#credits", label: "Credits & escrow" },
                { href: "#faq-heading", label: "Questions" },
              ].map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  className="rounded-full border border-line bg-white px-3.5 py-1.5 text-mist transition-colors hover:border-lilac hover:text-plum"
                >
                  {l.label}
                </a>
              ))}
            </nav>
          </div>
          <div className="relative">
            <Photo
              slug="friends-talking"
              priority
              sizes="(min-width: 1024px) 520px, 100vw"
              className="aspect-[4/3] rounded-[28px] shadow-photo sm:aspect-[16/11] lg:aspect-[4/5]"
              focus="50% 35%"
            />
            <div className="absolute -bottom-6 left-4 right-4 rounded-2xl border border-line bg-white/95 p-4 shadow-raised backdrop-blur sm:left-auto sm:right-6 sm:max-w-[290px]">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lavender text-plum">
                  <CreditGlyph className="h-5 w-5" />
                </span>
                <p className="text-sm leading-snug text-ink">
                  <span className="font-semibold">No money changes hands.</span> Neighbours exchange time through credits.
                </p>
              </div>
            </div>
          </div>
        </div>
        <p className="mt-12 text-xs text-mist lg:mt-6">
          Photos on this page are illustrative, from Unsplash photographers.{" "}
          <Link to="/credits" className="underline underline-offset-2 hover:text-plum">
            Photo credits
          </Link>
        </p>
      </section>

      <Journey
        id="asking-heading"
        eyebrow="When you need help"
        title={
          <>
            Ask, and someone nearby <em>says yes.</em>
          </>
        }
        body="Post what you need in a minute. Neighbours who can help will see it and make you an offer."
        steps={ASKING}
        photo="phone-laugh"
      />

      <Journey
        id="helping-heading"
        eyebrow="When you want to help"
        title={
          <>
            Lend a hand, <em>earn credits.</em>
          </>
        }
        body="Browse requests around you, offer what you're good at, and build a reputation neighbours trust."
        steps={HELPING}
        photo="watering-plants"
        flip
      />

      {/* Credits and escrow */}
      <section id="credits" className="scroll-mt-20 pt-24 lg:pt-32" aria-labelledby="credits-heading">
        <div className="page-wide">
          <div className="relative isolate overflow-hidden rounded-[28px] bg-ink px-6 py-14 text-white sm:rounded-[36px] sm:px-12 sm:py-20 lg:px-16">
            <svg className="absolute -right-40 -top-40 -z-10 h-[620px] w-[620px] text-lilac/10" viewBox="0 0 400 400" fill="none" aria-hidden="true">
              {[50, 95, 140, 185].map((r) => (
                <circle key={r} cx="200" cy="200" r={r} stroke="currentColor" strokeWidth="1.25" />
              ))}
            </svg>
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lilac">Credits &amp; escrow</p>
              <h2 id="credits-heading" className="display-2 mt-3 text-balance text-white [&_em]:text-lilac">
                Not everything needs a <em>price tag.</em>
              </h2>
              <p className="mt-5 text-pretty text-[17px] leading-relaxed text-white/85">
                Credits are how neighbours say thank you. They keep the exchange balanced, so everyone can both ask and help.
                Escrow makes sure nobody is left out of pocket on either side.
              </p>
            </div>

            <ol className="mt-12 grid gap-4 md:grid-cols-3">
              {ESCROW.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-6 backdrop-blur">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-[30px] leading-none text-lilac tabular-nums">0{i + 1}</span>
                    <s.icon className="h-5 w-5 text-lilac" aria-hidden="true" />
                  </div>
                  <h3 className="mt-6 text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/80">{s.body}</p>
                </li>
              ))}
            </ol>

            <dl className="mt-10 grid gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-3">
              {[
                { term: "Earned by", def: "helping a neighbour, plus 10 welcome credits and a small daily top-up" },
                { term: "Spent on", def: "asking for help, from 1 to 20 credits per job" },
                { term: "Never", def: "bought, sold or cashed out; credits are not money" },
              ].map((d) => (
                <div key={d.term} className="bg-ink p-5 sm:p-6">
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-lilac">{d.term}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-white/90">{d.def}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="page-wide pt-24 lg:pt-32" aria-labelledby="trust-heading">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20">
          <Reveal>
            <Photo slug="neighbour-visit" decorative focus="28% 40%" sizes="(min-width: 1024px) 540px, 100vw" className="aspect-[4/3] rounded-[28px] shadow-photo lg:aspect-[4/4.4]" />
            <PhotoCredit slug="neighbour-visit" className="mt-3 block text-mist" />
          </Reveal>
          <Reveal>
            <p className="eyebrow">Safety</p>
            <h2 id="trust-heading" className="display-2 mt-3 text-balance">
              Built on <em>trust.</em>
            </h2>
            <p className="lede mt-4 max-w-lg">Opening your door to a neighbour should feel easy. These are the guard rails.</p>
            <div className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2">
              {TRUST.map((t) => (
                <div key={t.title}>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-plum shadow-soft">
                    <t.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{t.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-mist">{t.body}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="page-wide pt-24 lg:pt-32" aria-labelledby="faq-heading">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 id="faq-heading" className="display-2 mt-3 scroll-mt-24 text-balance">
              Questions, <em>answered.</em>
            </h2>
            <p className="lede mt-4">The short answers to what people ask most.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
              <Button asChild size="lg">
                <Link to="/jobs">
                  Explore jobs <ArrowRight />
                </Link>
              </Button>
              <ProtectedAction intent="post" redirectTo="/post-job">
                <Button asChild size="lg" variant="outline">
                  <Link to="/post-job">Ask for help</Link>
                </Button>
              </ProtectedAction>
            </div>
          </div>
          <Accordion type="single" collapsible className="border-t border-line">
            {FAQ.map((f, i) => (
              <AccordionItem key={f.q} value={`q${i}`} className="border-line">
                <AccordionTrigger className="py-5 text-left text-[17px] font-medium text-ink hover:text-plum hover:no-underline [&>svg]:text-plum">
                  {f.q}
                </AccordionTrigger>
                <AccordionContent className="pb-5 pr-8 text-[15px] leading-relaxed text-mist">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </AppShell>
  );
}
