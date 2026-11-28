import { Link, useLocation } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import Photo, { PhotoCredit } from "@/components/ginie/Photo";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";

const PLACES = [
  { to: "/jobs", label: "Explore jobs nearby", body: "See what neighbours are asking for." },
  { to: "/helpers", label: "Find helpers", body: "Meet people who like to lend a hand." },
  { to: "/services", label: "Browse categories", body: "From errands to tutoring." },
  { to: "/how-it-works", label: "How Ginie works", body: "Asking, helping and credits." },
];

export default function NotFound() {
  usePageTitle("Page not found");
  const { pathname } = useLocation();
  return (
    <AppShell>
      <section className="page-wide py-12 sm:py-16">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-20">
          <div className="animate-hero-in">
            <p className="eyebrow">404 · Page not found</p>
            <h1 className="display-1 mt-4 text-balance">
              We couldn't find <em>that page.</em>
            </h1>
            <p className="lede mt-5 max-w-lg">
              There's nothing at <span className="break-all font-mono text-[15px] text-ink">{pathname}</span>. It may have
              moved, or the link may be mistyped. Here are a few good places to go instead.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/">Back to home</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/jobs">
                  Explore jobs <ArrowRight />
                </Link>
              </Button>
            </div>

            <ul className="mt-12 grid grid-cols-1 border-t border-line sm:grid-cols-2">
              {PLACES.map((place) => (
                <li key={place.to} className="border-b border-line">
                  <Link
                    to={place.to}
                    className="group flex items-start justify-between gap-3 py-4 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty sm:pr-6"
                  >
                    <span>
                      <span className="block text-[15px] font-medium text-ink group-hover:text-plum">{place.label}</span>
                      <span className="mt-0.5 block text-sm text-mist">{place.body}</span>
                    </span>
                    <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-dusty transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-[460px]">
            <Photo
              slug="balcony-flowers"
              decorative
              sizes="(min-width: 1024px) 460px, 90vw"
              className="aspect-[4/3] rounded-[28px] shadow-photo sm:aspect-[4/5]"
            />
            <PhotoCredit slug="balcony-flowers" className="mt-3 block text-right text-mist" />
          </div>
        </div>
      </section>
    </AppShell>
  );
}
