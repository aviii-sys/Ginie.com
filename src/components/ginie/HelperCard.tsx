import { Link } from "react-router-dom";
import { ArrowUpRight, Briefcase, MapPin } from "lucide-react";
import type { PublicProfile } from "@/lib/api/public";
import UserAvatar from "@/components/ginie/UserAvatar";
import CategoryArt from "@/components/ginie/CategoryArt";
import VerifiedBadge from "@/components/VerifiedBadge";
import { RatingInline } from "@/components/ginie/Badges";
import { getDistanceLabel } from "@/lib/distance";
import { findCategory } from "@/lib/categories";
import { categoryLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface HelperCardProps {
  helper: PublicProfile;
  distanceKm?: number | null;
  className?: string;
}

/**
 * A member who helps. The cover is a designed composition for their main
 * category, never a photo: the only picture of a person is their own avatar.
 */
export default function HelperCard({ helper, distanceKm, className }: HelperCardProps) {
  const tags = [...new Set([...(helper.categories ?? []).map(categoryLabel), ...(helper.skills ?? [])].filter(Boolean))];
  const shown = tags.slice(0, 3);
  const more = tags.length - shown.length;
  const mainCategory = (helper.categories ?? []).map((c) => findCategory(c)).find(Boolean);
  const name = helper.full_name || "Ginie member";

  return (
    <Link
      to={`/helpers/${helper.user_id}`}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-[22px] border border-line bg-white shadow-soft transition-[box-shadow,transform,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-lilac hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty motion-reduce:hover:translate-y-0",
        className,
      )}
    >
      <div className="relative h-24">
        <CategoryArt category={mainCategory?.key ?? "Other"} label={false} className="absolute inset-0" />
        {helper.is_available && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-plum shadow-soft">
            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-plum/60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-plum" />
            </span>
            Available
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-6 pb-6">
        <div className="-mt-8 flex items-end justify-between gap-3">
          <UserAvatar src={helper.avatar_url} name={helper.full_name} size="lg" className="ring-4 ring-white" />
          <span className="mb-1 flex h-8 w-8 items-center justify-center rounded-full border border-line text-plum opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <div className="mt-3 flex min-w-0 items-center gap-1.5">
          <h3 className="truncate text-lg font-semibold text-ink transition-colors group-hover:text-plum">{name}</h3>
          {helper.is_verified && <VerifiedBadge />}
        </div>
        {(helper.neighbourhood || distanceKm != null) && (
          <p className="mt-0.5 inline-flex min-w-0 items-center gap-1 text-[13px] text-mist">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
            <span className="truncate">
              {helper.neighbourhood || "Nearby"}
              {distanceKm != null && ` · ~${getDistanceLabel(distanceKm)}`}
            </span>
          </p>
        )}

        {helper.bio && <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-ink/80">{helper.bio}</p>}

        {shown.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {shown.map((tag) => (
              <span key={tag} className="rounded-full bg-canvas px-2.5 py-1 text-xs text-ink/80 ring-1 ring-line">
                {tag}
              </span>
            ))}
            {more > 0 && <span className="rounded-full px-1.5 py-1 text-xs text-mist">+{more}</span>}
          </div>
        )}

        <div className="mt-auto pt-5">
          <div className="flex items-center gap-4 border-t border-line pt-4 text-sm">
            <RatingInline rating={helper.rating} count={helper.rating_count} />
            <span className="inline-flex items-center gap-1 text-mist">
              <Briefcase className="h-3.5 w-3.5 text-dusty" aria-hidden="true" />
              {helper.completed_jobs} {helper.completed_jobs === 1 ? "job" : "jobs"} done
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
