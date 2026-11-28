import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import PageHeader from "@/components/ginie/PageHeader";
import Photo from "@/components/ginie/Photo";
import Reveal from "@/components/ginie/Reveal";
import { NAMED_CATEGORIES, SERVICE_CATEGORIES } from "@/lib/categories";
import ProtectedAction from "@/components/auth/ProtectedAction";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function ServiceCategoryPage() {
  usePageTitle("Categories");
  const other = SERVICE_CATEGORIES.find((c) => c.key === "Other");
  return (
    <AppShell>
      <div className="page-wide py-12 sm:py-16">
        <PageHeader
          serif
          eyebrow="Categories"
          title={
            <>
              What do you need <em>a hand with?</em>
            </>
          }
          description="Pick a category to see the kinds of help neighbours offer, and a fair range of credits for each."
        />

        <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {NAMED_CATEGORIES.map((cat, i) => {
            const href = `/services/${encodeURIComponent(cat.key)}`;
            return (
              <Reveal as="li" key={cat.key} delay={(i % 3) * 70}>
                <Link
                  to={href}
                  className="group relative isolate flex aspect-[4/3] overflow-hidden rounded-[22px] bg-ink shadow-soft transition-shadow duration-300 hover:shadow-photo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty focus-visible:ring-offset-2 sm:aspect-[4/4.4]"
                >
                  <Photo
                    slug={cat.photo}
                    decorative
                    zoom
                    sizes="(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw"
                    className="absolute inset-0 -z-10"
                  />
                  <div className="scrim-bottom absolute inset-0 -z-10" />
                  <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-plum shadow-soft transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="mt-auto p-6">
                    <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur">
                      <cat.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <h2 className="display-3 text-white">{cat.label}</h2>
                    <p className="mt-1.5 text-pretty text-sm leading-relaxed text-white/85">{cat.description}</p>
                    <p className="mt-4 inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur">
                      {cat.subcategories.length} kinds of help
                    </p>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </ul>
        {other && (
          <Reveal className="mt-5 grid grid-cols-1 overflow-hidden rounded-[22px] border border-line bg-white shadow-soft sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <Photo slug={other.photo} decorative sizes="(min-width: 640px) 40vw, 100vw" className="aspect-[16/9] sm:aspect-auto sm:min-h-[260px]" />
            <div className="flex flex-col justify-center p-7 sm:p-10">
              <p className="eyebrow inline-flex items-center gap-2">
                <other.icon className="h-4 w-4" aria-hidden="true" /> {other.label}
              </p>
              <h2 className="display-3 mt-3 text-balance">Not on the list? Ask anyway.</h2>
              <p className="mt-2 max-w-md text-[15px] leading-relaxed text-mist">{other.intro}</p>
              <div className="mt-6">
                <ProtectedAction intent="post" redirectTo="/post-job?category=Other">
                  <Button asChild>
                    <Link to="/post-job?category=Other">Describe what you need</Link>
                  </Button>
                </ProtectedAction>
              </div>
            </div>
          </Reveal>
        )}
        <p className="mt-6 text-xs text-mist">
          Photos are illustrative, from Unsplash photographers.{" "}
          <Link to="/credits" className="underline underline-offset-2 hover:text-plum">
            Photo credits
          </Link>
        </p>
      </div>
    </AppShell>
  );
}
