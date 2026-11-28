import { Link } from "react-router-dom";
import { Camera, Clock, MapPin, MessageSquareText } from "lucide-react";
import type { PublicJob } from "@/lib/api/public";
import { CreditGlyph, StatusBadge, UrgencyTag } from "@/components/ginie/Badges";
import CategoryArt from "@/components/ginie/CategoryArt";
import UserAvatar from "@/components/ginie/UserAvatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import { categoryLabel, firstName, timeAgo } from "@/lib/format";
import { getDistanceLabel } from "@/lib/distance";
import { cn } from "@/lib/utils";

interface JobCardProps {
  job: PublicJob;
  distanceKm?: number | null;
  /**
   * card: photo or composition on top (default).
   * feature: a wide, side-by-side layout for the lead item in a grid.
   * plain: no media, for dense lists and narrow columns.
   */
  variant?: "card" | "feature" | "plain";
  className?: string;
}

/** The poster's own photo if they added one; otherwise a designed category composition. */
function JobMedia({ job, className, size }: { job: PublicJob; className?: string; size?: "md" | "lg" }) {
  const photos = (job.images ?? []).filter(Boolean);
  if (photos.length > 0) {
    return (
      <div className={cn("relative overflow-hidden bg-lavender", className)}>
        <img
          src={photos[0]}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transform-none"
        />
        <span className="photo-pill absolute bottom-3 left-3 !py-0.5 text-[11px]">
          <Camera className="h-3 w-3 text-plum" aria-hidden="true" />
          {photos.length === 1 ? "Photo from the poster" : `${photos.length} photos from the poster`}
        </span>
      </div>
    );
  }
  return <CategoryArt category={job.category} className={className} size={size} label={false} />;
}

function RewardTag({ amount, onMedia }: { amount: number; onMedia?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold tabular-nums",
        onMedia ? "bg-white text-plum shadow-soft" : "bg-lavender text-plum",
      )}
      aria-label={`${amount} ${amount === 1 ? "credit" : "credits"}`}
    >
      <CreditGlyph className="h-4 w-4" />
      {amount}
      <span className="font-normal">{amount === 1 ? "credit" : "credits"}</span>
    </span>
  );
}

function Meta({ job, distanceKm }: { job: PublicJob; distanceKm?: number | null }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mist">
      {(job.location_text || distanceKm != null) && (
        <span className="inline-flex min-w-0 items-center gap-1">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
          <span className="truncate">
            {job.location_text || "Nearby"}
            {distanceKm != null && ` · ~${getDistanceLabel(distanceKm)}`}
          </span>
        </span>
      )}
      <span className="inline-flex items-center gap-1">
        <Clock className="h-3.5 w-3.5 text-dusty" aria-hidden="true" />
        {timeAgo(job.created_at)}
      </span>
      {job.bid_count > 0 && (
        <span className="inline-flex items-center gap-1">
          <MessageSquareText className="h-3.5 w-3.5 text-dusty" aria-hidden="true" />
          {job.bid_count} {job.bid_count === 1 ? "offer" : "offers"}
        </span>
      )}
    </div>
  );
}

function Poster({ job }: { job: PublicJob }) {
  return (
    <div className="flex items-center gap-2">
      <UserAvatar src={job.poster_avatar_url} name={job.poster_name} size="xs" />
      <span className="truncate text-sm text-ink">{firstName(job.poster_name) || "A neighbour"}</span>
      {job.poster_verified && <VerifiedBadge />}
    </div>
  );
}

function Tags({ job }: { job: PublicJob }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <span className="truncate text-xs font-semibold uppercase tracking-[0.12em] text-plum">{categoryLabel(job.category)}</span>
      {job.status !== "open" && <StatusBadge status={job.status} />}
      {job.status === "open" && <UrgencyTag urgency={job.urgency} />}
    </div>
  );
}

const frame =
  "group flex h-full overflow-hidden rounded-[20px] border border-line bg-white shadow-soft transition-[box-shadow,transform,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-lilac hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty motion-reduce:hover:translate-y-0";

export default function JobCard({ job, distanceKm, variant = "card", className }: JobCardProps) {
  const reward = Number(job.credit_reward ?? 0);

  if (variant === "plain") {
    return (
      <Link to={`/job/${job.id}`} className={cn(frame, "flex-col p-5", className)}>
        <div className="flex items-start justify-between gap-3">
          <Tags job={job} />
          <RewardTag amount={reward} />
        </div>
        <h3 className="mt-3 line-clamp-2 text-[17px] font-semibold leading-snug text-ink transition-colors group-hover:text-plum">{job.title}</h3>
        {job.description && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-mist">{job.description}</p>}
        <div className="mt-auto space-y-4 pt-5">
          <Meta job={job} distanceKm={distanceKm} />
          <div className="border-t border-line pt-4">
            <Poster job={job} />
          </div>
        </div>
      </Link>
    );
  }

  if (variant === "feature") {
    return (
      <Link to={`/job/${job.id}`} className={cn(frame, "flex-col lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]", className)}>
        <div className="relative">
          <JobMedia job={job} size="lg" className="aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[320px]" />
          <span className="absolute right-4 top-4">
            <RewardTag amount={reward} onMedia />
          </span>
        </div>
        <div className="flex flex-col p-6 sm:p-8">
          <Tags job={job} />
          <h3 className="display-3 mt-3 line-clamp-3 text-ink transition-colors group-hover:text-plum">{job.title}</h3>
          {job.description && <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-mist">{job.description}</p>}
          <div className="mt-auto space-y-5 pt-8">
            <Meta job={job} distanceKm={distanceKm} />
            <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
              <Poster job={job} />
              <span className="text-sm font-medium text-plum">View request →</span>
            </div>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link to={`/job/${job.id}`} className={cn(frame, "flex-col", className)}>
      <div className="relative">
        <JobMedia job={job} className="aspect-[16/9]" />
        <span className="absolute right-3 top-3">
          <RewardTag amount={reward} onMedia />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <Tags job={job} />
        <h3 className="mt-2 line-clamp-2 text-[17px] font-semibold leading-snug text-ink transition-colors group-hover:text-plum">{job.title}</h3>
        {job.description && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-mist">{job.description}</p>}
        <div className="mt-auto space-y-4 pt-5">
          <Meta job={job} distanceKm={distanceKm} />
          <div className="border-t border-line pt-4">
            <Poster job={job} />
          </div>
        </div>
      </div>
    </Link>
  );
}
