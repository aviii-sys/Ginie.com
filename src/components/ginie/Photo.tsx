import { useState, type CSSProperties } from "react";
import { PHOTOS, photoSrcSet, photoUrl, type PhotoSlug } from "@/lib/photos";
import { cn } from "@/lib/utils";

interface PhotoProps {
  slug: PhotoSlug;
  /** The `sizes` attribute: how wide the image renders at each breakpoint. */
  sizes: string;
  /** Load straight away with high priority (the hero). Everything else is lazy. */
  priority?: boolean;
  /** Hide from assistive tech when nearby text already says what it shows. */
  decorative?: boolean;
  /** Overrides the photo's default focal point (CSS object-position). */
  focus?: string;
  /** Classes for the frame: give it a size or an aspect ratio. */
  className?: string;
  imgClassName?: string;
  /** Slow zoom when a parent with the `group` class is hovered. */
  zoom?: boolean;
  style?: CSSProperties;
}

/**
 * A responsive, lazy-loaded photo from the library. The frame shows the photo's
 * average colour until the image arrives, then the image fades in.
 */
export default function Photo({
  slug,
  sizes,
  priority = false,
  decorative = false,
  focus,
  className,
  imgClassName,
  zoom = false,
  style,
}: PhotoProps) {
  const photo = PHOTOS[slug];
  const [loaded, setLoaded] = useState(false);
  // React 18 does not know fetchPriority yet; lower-case passes straight through.
  const priorityAttrs = priority ? ({ fetchpriority: "high" } as Record<string, string>) : {};

  return (
    <div className={cn("relative overflow-hidden", className)} style={{ backgroundColor: photo.color, ...style }}>
      <img
        src={photoUrl(slug, 960)}
        srcSet={photoSrcSet(slug)}
        sizes={sizes}
        width={photo.width}
        height={photo.height}
        alt={decorative ? "" : photo.alt}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        {...priorityAttrs}
        onLoad={() => setLoaded(true)}
        ref={(img) => {
          // Cached images can finish before React attaches onLoad.
          if (img?.complete && img.naturalWidth > 0 && !loaded) setLoaded(true);
        }}
        className={cn(
          "absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 ease-out [object-position:var(--photo-focus)]",
          loaded || priority ? "opacity-100" : "opacity-0",
          zoom && "group-hover:scale-[1.04] motion-reduce:group-hover:scale-100",
          imgClassName,
        )}
        // A CSS variable, so a responsive class (sm:[object-position:...]) can still override it.
        style={{ "--photo-focus": focus ?? photo.focus ?? "50% 50%" } as CSSProperties}
      />
    </div>
  );
}

/** A small "Photo: name" line linking to the photo's Unsplash page. */
export function PhotoCredit({ slug, className }: { slug: PhotoSlug; className?: string }) {
  const { credit } = PHOTOS[slug];
  return (
    <a
      href={`https://unsplash.com/photos/${credit.unsplashId}`}
      target="_blank"
      rel="noreferrer noopener"
      className={cn("text-[11px] leading-none underline-offset-2 hover:underline", className)}
    >
      Photo: {credit.photographer} / Unsplash
    </a>
  );
}
