import type { ReactNode } from "react";
import AppShell from "@/components/ginie/AppShell";
import { usePageTitle } from "@/hooks/usePageTitle";
import { SITE } from "@/lib/site";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** Shared layout for Privacy and Terms: readable measure, contents list, anchors. */
export default function LegalPage({ title, intro, sections }: { title: string; intro: ReactNode; sections: LegalSection[] }) {
  usePageTitle(title);
  return (
    <AppShell>
      <header className="border-b border-line bg-white/60">
        <div className="page-wide py-12 sm:py-16">
          <p className="eyebrow">Last updated {SITE.legalUpdated}</p>
          <h1 className="display-1 mt-4 text-balance">{title}</h1>
          <div className="lede mt-5 max-w-[62ch]">{intro}</div>
        </div>
      </header>

      <div className="page-wide py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-20">
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-24">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-plum">On this page</p>
              <ol className="space-y-1 border-l border-line text-sm">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="-ml-px flex gap-3 border-l border-transparent py-1.5 pl-4 text-mist transition-colors hover:border-plum hover:text-plum focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
                    >
                      <span className="w-5 shrink-0 font-serif tabular-nums text-plum">{String(i + 1).padStart(2, "0")}</span>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>

          <article className="max-w-[68ch]">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 border-b border-line pb-10 pt-10 first:pt-0 last:border-b-0">
                <h2 className="flex items-baseline gap-3 font-serif text-[26px] font-normal leading-tight text-ink sm:text-[28px]">
                  <span className="font-serif text-base tabular-nums text-plum" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {s.title}
                </h2>
                <div className="legal-body mt-4 space-y-3 text-[15px] leading-relaxed text-ink/90">{s.body}</div>
              </section>
            ))}
            <p className="mt-4 rounded-2xl bg-lavender/70 p-5 text-sm text-ink">
              Questions? Write to{" "}
              <a className="text-plum underline decoration-lilac underline-offset-4 hover:decoration-plum" href={`mailto:${SITE.contactEmail}`}>
                {SITE.contactEmail}
              </a>
              .
            </p>
          </article>
        </div>
      </div>
    </AppShell>
  );
}
