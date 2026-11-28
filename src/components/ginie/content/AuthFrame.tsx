import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Logo from "@/components/ginie/Logo";
import Photo, { PhotoCredit } from "@/components/ginie/Photo";
import type { PhotoSlug } from "@/lib/photos";
import { cn } from "@/lib/utils";

interface AuthFrameProps {
  /** Library photo for the panel shown beside the form on large screens. */
  photo: PhotoSlug;
  /** Optional focal point override for the photo (CSS object-position). */
  focus?: string;
  /** Serif line over the photo. Use <em> for the accent. */
  line: ReactNode;
  /** Short points under the line. */
  points?: string[];
  /** Top-right action above the form (e.g. "Continue exploring"). */
  topAction?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Split layout for sign-in, sign-up and account recovery. Large screens get a
 * framed photograph with a short line of copy; phones get the form straight away.
 */
export default function AuthFrame({ photo, focus, line, points, topAction, children, className }: AuthFrameProps) {
  return (
    <div className={cn("grid min-h-screen grid-cols-1 bg-canvas lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]", className)}>
      <aside className="relative hidden p-3 lg:block" aria-label="About Ginie">
        <div className="sticky top-3 isolate flex h-[calc(100vh-24px)] min-h-[600px] flex-col justify-between overflow-hidden rounded-[28px] bg-ink p-10 shadow-photo xl:p-12">
          <Photo slug={photo} focus={focus} decorative sizes="(min-width: 1024px) 52vw, 1px" className="absolute inset-0 -z-10" />
          <div className="scrim-bottom absolute inset-0 -z-10" />
          <div className="absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-ink/55 to-transparent" />

          <div className="flex items-start justify-between gap-4">
            <Link
              to="/"
              aria-label="Ginie home"
              className="rounded-full bg-white/90 px-3.5 py-2 shadow-soft backdrop-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Logo />
            </Link>
            <PhotoCredit slug={photo} className="pt-3 text-white/80" />
          </div>

          <div className="max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/85">Help each other. Grow together.</p>
            <p className="display-2 mt-4 text-balance text-white [&_em]:text-lilac">{line}</p>
            {points && points.length > 0 && (
              <ul className="mt-8 space-y-3 text-[15px] text-white/90">
                {points.map((point) => (
                  <li key={point} className="flex items-center gap-3">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-lilac" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-8 text-xs text-white/80">Credits are for exchanging help. They're not money.</p>
          </div>
        </div>
      </aside>

      <main className="flex flex-col px-5 py-6 sm:px-10 sm:py-8">
        <div className="flex items-center justify-between gap-3 lg:justify-end">
          <Link to="/" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty lg:hidden" aria-label="Ginie home">
            <Logo />
          </Link>
          {topAction}
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
