import { ArrowUpRight } from "lucide-react";
import AppShell from "@/components/ginie/AppShell";
import Photo from "@/components/ginie/Photo";
import { PHOTOS, PHOTO_SLUGS, unsplashUrl } from "@/lib/photos";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function PhotoCreditsPage() {
  usePageTitle("Photo credits");
  return (
    <AppShell>
      <div className="page-wide py-12 sm:py-16">
        <div className="max-w-2xl">
          <p className="eyebrow">Photo credits</p>
          <h1 className="display-2 mt-3 text-balance">The photographers behind our pictures</h1>
          <p className="lede mt-5">
            The photos around Ginie are real photographs shared on Unsplash under the Unsplash License. They illustrate the
            kinds of help neighbours exchange. They are not pictures of Ginie members or of real Ginie requests. Thank you to
            every photographer below.
          </p>
        </div>

        <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {PHOTO_SLUGS.map((slug) => {
            const photo = PHOTOS[slug];
            return (
              <li key={slug}>
                <a href={unsplashUrl(slug)} target="_blank" rel="noreferrer noopener" className="group block focus-visible:outline-none">
                  <Photo slug={slug} zoom sizes="(min-width: 1024px) 300px, (min-width: 640px) 33vw, 50vw" className="aspect-[4/3] rounded-2xl shadow-soft group-focus-visible:ring-2 group-focus-visible:ring-dusty" />
                  <p className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-ink group-hover:text-plum">
                    {photo.credit.photographer}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only">(opens Unsplash)</span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-mist">
                    {photo.alt}
                    {"place" in photo && photo.place ? ` · ${photo.place}` : ""}
                  </p>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </AppShell>
  );
}
