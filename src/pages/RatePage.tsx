import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Clock, Heart, Loader2, Lock, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { EmptyState, ErrorState, PageLoader } from "@/components/ginie/States";
import UserAvatar from "@/components/ginie/UserAvatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import { Ripples } from "@/components/ginie/member/MemberUi";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitRating } from "@/lib/api/actions";
import { fetchPublicProfile, type PublicProfile } from "@/lib/api/public";
import { errorMessage } from "@/lib/api/errors";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

type Job = Database["public"]["Tables"]["jobs"]["Row"];

const STAR_WORDS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];
const REVIEW_MAX = 1000;

export default function RatePage() {
  usePageTitle("Rate the exchange");
  const { jobId } = useParams<{ jobId: string }>();
  const { user } = useAuth();

  const [job, setJob] = useState<Job | null>(null);
  const [rated, setRated] = useState<PublicProfile | null>(null);
  const [state, setState] = useState<"loading" | "form" | "done" | "private" | "not-complete" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [review, setReview] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!jobId || !user) return;
    let active = true;
    setState("loading");

    (async () => {
      try {
        // RLS returns the job only to its two participants.
        const { data: row, error } = await supabase.from("jobs").select("*").eq("id", jobId).maybeSingle();
        if (error) throw error;
        if (!active) return;
        if (!row || (row.poster_id !== user.id && row.selected_helper_id !== user.id)) {
          setState("private");
          return;
        }
        setJob(row);

        const ratedId = row.poster_id === user.id ? row.selected_helper_id : row.poster_id;
        const [{ data: existing, error: ratingError }, profile] = await Promise.all([
          supabase.from("ratings").select("id").eq("job_id", jobId).eq("rater_id", user.id).maybeSingle(),
          ratedId ? fetchPublicProfile(ratedId) : Promise.resolve(null),
        ]);
        if (ratingError) throw ratingError;
        if (!active) return;
        setRated(profile);

        if (existing) setState("done");
        else if (row.status !== "completed") setState("not-complete");
        else setState("form");
      } catch {
        if (active) setState("error");
      }
    })();

    return () => {
      active = false;
    };
  }, [jobId, user, reloadKey]);

  const name = firstName(rated?.full_name ?? "them");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!job || stars === 0 || submitting) return;
    setSubmitting(true);
    try {
      await submitRating(job.id, stars, review.trim());
      setState("done");
      toast.success("Thanks for your rating");
    } catch (error) {
      toast.error("Couldn't save your rating", { description: errorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  };

  if (state === "loading") {
    return (
      <DashboardLayout width="narrow">
        <PageLoader />
      </DashboardLayout>
    );
  }

  if (state === "error") {
    return (
      <DashboardLayout width="narrow">
        <ErrorState message="We couldn't load this job." onRetry={() => setReloadKey((k) => k + 1)} />
      </DashboardLayout>
    );
  }

  if (state === "private" || !job) {
    return (
      <DashboardLayout width="narrow">
        <EmptyState
          icon={Lock}
          title="Only the people involved can rate this job"
          description="Ratings come from the person who posted a job and the helper they chose."
          action={
            <Button asChild variant="outline">
              <Link to="/dashboard">Back to dashboard</Link>
            </Button>
          }
        />
      </DashboardLayout>
    );
  }

  if (state === "not-complete") {
    return (
      <DashboardLayout width="narrow">
        <EmptyState
          icon={Clock}
          title="You can rate once the job is complete"
          description={`When the job "${job.title}" has been confirmed as done, come back here to share how it went.`}
          action={
            <Button asChild variant="outline">
              <Link to={job.status === "in_progress" ? `/chat/${job.id}` : `/job/${job.id}`}>
                {job.status === "in_progress" ? "Open chat" : "View job"}
              </Link>
            </Button>
          }
        />
      </DashboardLayout>
    );
  }

  if (state === "done") {
    return (
      <DashboardLayout width="narrow">
        <div className="animate-fade-up overflow-hidden rounded-[28px] border border-line bg-white text-center shadow-card">
          <div className="relative isolate h-32 overflow-hidden bg-plum bg-[linear-gradient(135deg,#493568_0%,#302442_100%)]">
            <Ripples className="absolute left-1/2 top-full -z-10 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 text-lilac/[0.18]" />
          </div>
          <span className="relative mx-auto -mt-9 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-white text-plum shadow-raised ring-8 ring-white">
            <Heart className="h-7 w-7 fill-plum" aria-hidden="true" />
          </span>
          <div className="px-6 pb-12 pt-5 sm:px-10">
            <h1 className="display-3">Thank you</h1>
            <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-mist">
              Your rating for {name} is saved. Honest feedback helps the whole neighbourhood find people they can trust.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Button asChild>
                <Link to="/dashboard">Back to dashboard</Link>
              </Button>
              {rated && (
                <Button asChild variant="outline">
                  <Link to={`/helpers/${rated.user_id}`}>View {name}'s profile</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const shown = hover || stars;

  return (
    <DashboardLayout width="narrow">
      <form
        onSubmit={handleSubmit}
        className="animate-fade-up overflow-hidden rounded-[28px] border border-line bg-white shadow-card"
        aria-labelledby="rate-title"
      >
        <div className="relative isolate h-32 overflow-hidden bg-plum bg-[linear-gradient(135deg,#493568_0%,#302442_100%)]">
          <Ripples className="absolute left-1/2 top-full -z-10 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 text-lilac/[0.18]" />
          <p className="pt-6 text-center text-xs font-semibold uppercase tracking-[0.16em] text-lilac">Job complete</p>
        </div>
        <div className="px-6 pb-8 sm:px-10 sm:pb-10">
          <div className="-mt-10 flex flex-col items-center text-center">
            <UserAvatar src={rated?.avatar_url} name={rated?.full_name} size="xl" className="ring-8 ring-white" />
            <div className="mt-3 flex items-center gap-1.5 text-sm text-mist">
              {rated?.full_name ?? "Your neighbour"}
              {rated?.is_verified && <VerifiedBadge />}
            </div>
            <h1 id="rate-title" className="display-3 mt-3 text-balance">
              How was it working with <em>{name}</em>?
            </h1>
            <p className="mt-2 text-sm text-mist">For “{job.title}”</p>
          </div>

          <fieldset className="mt-8">
            <legend className="sr-only">Your rating</legend>
            <div className="flex justify-center gap-1.5" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="cursor-pointer" onMouseEnter={() => setHover(n)}>
                  <input
                    type="radio"
                    name="stars"
                    value={n}
                    checked={stars === n}
                    onChange={() => setStars(n)}
                    className="peer sr-only"
                  />
                  <span className="sr-only">
                    {n} out of 5 ({STAR_WORDS[n]})
                  </span>
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-lavender/60 peer-focus-visible:ring-2 peer-focus-visible:ring-dusty motion-reduce:hover:translate-y-0">
                    <Star
                      className={cn("h-9 w-9 transition-colors", n <= shown ? "fill-plum text-plum" : "text-lilac")}
                      aria-hidden="true"
                    />
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-3 h-5 text-center text-sm font-medium text-plum" aria-live="polite">
              {shown ? `${STAR_WORDS[shown]} · ${shown} out of 5` : "Choose a rating"}
            </p>
          </fieldset>

          <div className="mt-8 space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="review">
                A few words <span className="font-normal text-mist">(optional)</span>
              </Label>
              <span className="text-xs tabular-nums text-mist">
                {review.length}/{REVIEW_MAX}
              </span>
            </div>
            <Textarea
              id="review"
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder={`What was it like working with ${name}?`}
              rows={4}
              maxLength={REVIEW_MAX}
            />
            <p className="text-xs text-mist">Ratings and reviews are public on {name}'s profile.</p>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button asChild variant="quiet">
              <Link to="/dashboard">Skip for now</Link>
            </Button>
            <Button type="submit" size="lg" disabled={stars === 0 || submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              Submit rating
            </Button>
          </div>
        </div>
      </form>
    </DashboardLayout>
  );
}
