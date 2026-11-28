import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Briefcase,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  Expand,
  Flag,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquareText,
  SearchX,
} from "lucide-react";
import { toast } from "sonner";
import AppShell from "@/components/ginie/AppShell";
import UserAvatar from "@/components/ginie/UserAvatar";
import ReportDialog from "@/components/ginie/ReportDialog";
import VerifiedBadge from "@/components/VerifiedBadge";
import CategoryArt from "@/components/ginie/CategoryArt";
import { CreditBadge, CreditGlyph, RatingInline, StatusBadge, UrgencyTag } from "@/components/ginie/Badges";
import { EmptyState, ErrorState, PageLoader } from "@/components/ginie/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { usePageTitle } from "@/hooks/usePageTitle";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { fetchProfilesByIds, fetchPublicJob, type PublicProfile } from "@/lib/api/public";
import { cancelJob, placeBid, selectHelper } from "@/lib/api/actions";
import { errorMessage, toGinieError } from "@/lib/api/errors";
import { categoryLabel, credits, firstName, formatDateTime, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const PublicMap = lazy(() => import("@/components/ginie/PublicMap"));

type Bid = Database["public"]["Tables"]["bids"]["Row"];
type BaseJob = Database["public"]["Tables"]["jobs"]["Row"];

export default function JobDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const { user, refreshProfile } = useAuth();
  const requireAuth = useRequireAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const job = useQuery({ queryKey: ["public-job", id], queryFn: () => fetchPublicJob(id), enabled: !!id });
  const isPoster = !!user && job.data?.poster_id === user.id;
  usePageTitle(job.data?.title ?? "Job");

  // Private details: only the poster and the chosen helper can read the base row (RLS).
  const baseJob = useQuery({
    queryKey: ["job-private", id, user?.id],
    enabled: !!user && !!id,
    queryFn: async (): Promise<BaseJob | null> => {
      const { data, error } = await supabase.from("jobs").select("*").eq("id", id).maybeSingle();
      if (error) throw toGinieError(error);
      return data;
    },
  });

  const myBid = useQuery({
    queryKey: ["my-bid", id, user?.id],
    enabled: !!user && !!job.data && !isPoster,
    queryFn: async (): Promise<Bid | null> => {
      const { data, error } = await supabase.from("bids").select("*").eq("job_id", id).eq("helper_id", user!.id).maybeSingle();
      if (error) throw toGinieError(error);
      return data;
    },
  });

  const offers = useQuery({
    queryKey: ["job-offers", id],
    enabled: isPoster,
    queryFn: async () => {
      const { data, error } = await supabase.from("bids").select("*").eq("job_id", id).order("created_at");
      if (error) throw toGinieError(error);
      const profiles = await fetchProfilesByIds((data ?? []).map((b) => b.helper_id));
      return (data ?? []).map((b) => ({ ...b, profile: profiles[b.helper_id] as PublicProfile | undefined }));
    },
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["public-job", id] });
    queryClient.invalidateQueries({ queryKey: ["job-private", id] });
    queryClient.invalidateQueries({ queryKey: ["my-bid", id] });
    queryClient.invalidateQueries({ queryKey: ["job-offers", id] });
    queryClient.invalidateQueries({ queryKey: ["public-jobs"] });
  };

  // The phone-only "Offer to help" bar shows until the offer card itself scrolls into view.
  const [offerCardAhead, setOfferCardAhead] = useState(true);
  useEffect(() => {
    const el = document.getElementById("take-part");
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setOfferCardAhead(!entry.isIntersecting && entry.boundingClientRect.top > 0);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [job.data]);

  // ---- Offer form ----
  const bidRef = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState("");
  const [suggested, setSuggested] = useState("");
  const [timeline, setTimeline] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const wantsToBid = params.get("action") === "bid";
  useEffect(() => {
    if (wantsToBid && user && job.data && !myBid.isLoading) {
      bidRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      bidRef.current?.focus({ preventScroll: true });
    }
  }, [wantsToBid, user, job.data, myBid.isLoading]);

  const startBid = () => {
    if (!requireAuth("bid", `/job/${id}?action=bid`)) return;
    bidRef.current?.focus();
  };

  const submitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth("bid", `/job/${id}?action=bid`)) return;
    if (!message.trim()) {
      toast.error("Add a short message so they know why you're a good fit.");
      return;
    }
    setSubmitting(true);
    try {
      await placeBid({
        _job_id: id,
        _message: message.trim(),
        _suggested_credits: suggested ? Number(suggested) : null,
        _timeline: timeline.trim() || null,
      });
      toast.success("Offer sent. You'll be able to chat once they choose you.");
      setMessage("");
      refreshAll();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Poster actions ----
  const [choosing, setChoosing] = useState<{ bidId: string; name: string } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const onChoose = async () => {
    if (!choosing) return;
    setBusy(true);
    try {
      await selectHelper(id, choosing.bidId);
      toast.success(`${choosing.name} is helping you. Chat is now open.`);
      refreshAll();
      navigate(`/chat/${id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
      setChoosing(null);
    }
  };

  const onCancel = async () => {
    setBusy(true);
    try {
      const refunded = await cancelJob(id);
      toast.success(`Job cancelled. ${credits(refunded)} returned to your wallet.`);
      await refreshProfile();
      refreshAll();
      navigate("/dashboard");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
      setConfirmCancel(false);
    }
  };

  if (job.isLoading) {
    return (
      <AppShell>
        <PageLoader />
      </AppShell>
    );
  }

  if (job.isError) {
    return (
      <AppShell>
        <div className="page-container py-16">
          <ErrorState message={toGinieError(job.error).message} onRetry={() => job.refetch()} />
        </div>
      </AppShell>
    );
  }

  if (!job.data) {
    return (
      <AppShell>
        <div className="page-container py-16">
          <EmptyState
            icon={SearchX}
            title="This job isn't available"
            description="It may have been cancelled or removed. There are plenty of other ways to help nearby."
            action={<Button asChild><Link to="/jobs">Explore jobs</Link></Button>}
          />
        </div>
      </AppShell>
    );
  }

  const j = job.data;
  const isHelper = !!user && baseJob.data?.selected_helper_id === user.id;
  const isParticipant = isPoster || isHelper;
  const markedDone = !!baseJob.data?.helper_marked_done_at;
  const hasPoint = j.approx_lat != null && j.approx_lng != null;
  const photos = (j.images ?? []).filter(Boolean);
  // A quick way to the offer form on phones, where the sidebar sits below the details.
  const showMobileOffer = !isParticipant && j.status === "open" && !myBid.data && offerCardAhead;

  return (
    <AppShell>
      <div className="page-wide pb-6 pt-8 sm:pt-10">
        <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm text-mist transition-colors hover:text-plum">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All jobs
        </Link>

        {/* Title block */}
        <header className="mt-6 max-w-4xl animate-hero-in">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-plum">{categoryLabel(j.category)}</span>
            <span className="text-lilac" aria-hidden="true">·</span>
            <StatusBadge status={j.status} />
            {j.status === "open" && <UrgencyTag urgency={j.urgency} />}
          </div>
          <h1 className="display-2 mt-4 text-balance lg:text-[54px]">{j.title}</h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-mist">
            <span>Posted {timeAgo(j.created_at)}</span>
            {j.subcategory && j.subcategory !== j.category && (
              <>
                <span className="text-lilac" aria-hidden="true">·</span>
                <span>{j.subcategory}</span>
              </>
            )}
          </p>
        </header>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
          {/* Main column */}
          <article className="min-w-0">
            {/* Media: only the poster's own photos, otherwise a designed composition. */}
            <div>
              {photos.length > 0 ? (
                <div className={cn("grid gap-2 sm:gap-3", photos.length > 1 && "sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
                  <button
                    type="button"
                    onClick={() => setLightbox(photos[0])}
                    className="group relative aspect-[16/10] overflow-hidden rounded-[24px] bg-lavender focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty focus-visible:ring-offset-2 sm:aspect-[16/9]"
                    aria-label="View photo 1"
                  >
                    <img
                      src={photos[0]}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
                    />
                    <span className="photo-pill absolute bottom-4 left-4">
                      <Camera className="h-3.5 w-3.5 text-plum" aria-hidden="true" />
                      {photos.length === 1 ? "Photo from the poster" : `${photos.length} photos from the poster`}
                    </span>
                    <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-plum opacity-0 shadow-soft transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <Expand className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </button>
                  {photos.length > 1 && (
                    <div className={cn("grid gap-2 sm:grid-cols-1 sm:gap-3", photos.length === 2 ? "grid-cols-1 sm:grid-rows-1" : "grid-cols-2 sm:grid-rows-2")}>
                      {photos.slice(1, 3).map((src, i) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => setLightbox(src)}
                          className={cn(
                            "group relative overflow-hidden rounded-[18px] bg-lavender focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty focus-visible:ring-offset-2 sm:aspect-auto sm:rounded-[24px]",
                            photos.length === 2 ? "aspect-[16/10]" : "aspect-[4/3]",
                          )}
                          aria-label={i === 1 && photos.length > 3 ? `View photo ${i + 2} and ${photos.length - 3} more` : `View photo ${i + 2}`}
                        >
                          <img
                            src={src}
                            alt=""
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transform-none"
                          />
                          {i === 1 && photos.length > 3 && (
                            <span className="absolute inset-0 flex items-center justify-center bg-ink/55 text-sm font-semibold text-white">
                              +{photos.length - 3} more
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <CategoryArt category={j.category} label={false} size="lg" className="h-44 rounded-[24px] sm:h-56 lg:h-64" />
              )}
            </div>

            <section className="mt-10" aria-labelledby="needed-heading">
              <p className="eyebrow">The request</p>
              <h2 id="needed-heading" className="display-3 mt-2">What's needed</h2>
              <p className="mt-4 max-w-[64ch] whitespace-pre-line text-pretty text-[17px] leading-relaxed text-ink/90">
                {j.description || "No extra details were added."}
              </p>
            </section>

            <dl className="mt-10 grid grid-cols-1 divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-white shadow-soft sm:grid-cols-3 sm:gap-3 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent sm:shadow-none">
              {[
                { icon: MapPin, label: "Area", value: j.location_text || (hasPoint ? "Pinned on the map" : "Not specified") },
                { icon: CalendarClock, label: "When", value: j.date_time ? formatDateTime(j.date_time) : "Flexible" },
                { icon: MessageSquareText, label: "Offers so far", value: String(j.bid_count) },
              ].map((d) => (
                <div key={d.label} className="relative min-h-[72px] p-4 pl-[70px] sm:rounded-[18px] sm:border sm:border-line sm:bg-white sm:shadow-soft">
                  <dt className="text-xs text-mist">
                    <span className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-lavender text-plum" aria-hidden="true">
                      <d.icon className="h-[18px] w-[18px]" />
                    </span>
                    {d.label}
                  </dt>
                  <dd className="mt-0.5 break-words text-[15px] font-medium text-ink">{d.value}</dd>
                </div>
              ))}
            </dl>

            {hasPoint && (
              <section className="mt-10" aria-label="Approximate area">
                <Suspense fallback={<div className="h-64 animate-pulse rounded-[24px] bg-lavender" />}>
                  <PublicMap
                    items={[{ id: j.id, lat: j.approx_lat!, lng: j.approx_lng!, title: j.title, href: `/job/${j.id}` }]}
                    singleZoom={13}
                    className="h-64 overflow-hidden rounded-[24px] border border-line bg-white p-1.5 shadow-soft sm:h-72"
                  />
                </Suspense>
                <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-mist">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
                  Approximate area only (~1 km). The exact address is shared in chat once a helper is chosen.
                </p>
              </section>
            )}

            {/* Offers, visible to the poster only */}
            {isPoster && (
              <section className="mt-14" aria-labelledby="offers-heading">
                <p className="eyebrow">For you</p>
                <h2 id="offers-heading" className="display-3 mt-2">
                  Offers {offers.data && offers.data.length > 0 && <span className="text-mist">({offers.data.length})</span>}
                </h2>
                {offers.isLoading ? (
                  <div className="mt-5"><Loader2 className="h-5 w-5 animate-spin text-dusty" aria-label="Loading offers" /></div>
                ) : !offers.data || offers.data.length === 0 ? (
                  <EmptyState
                    className="mt-5 py-10"
                    icon={MessageSquareText}
                    title="No offers yet"
                    description="People nearby will see your request. You'll find their offers here."
                  />
                ) : (
                  <ul className="mt-5 space-y-4">
                    {offers.data.map((bid) => (
                      <li
                        key={bid.id}
                        className={cn(
                          "rounded-[20px] border bg-white p-5 shadow-soft sm:p-6",
                          bid.status === "accepted" ? "border-plum/40 ring-1 ring-plum/20" : "border-line",
                          bid.status === "rejected" && "opacity-75",
                        )}
                      >
                        <div className="flex items-start gap-3.5">
                          <UserAvatar src={bid.profile?.avatar_url} name={bid.profile?.full_name} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link to={`/helpers/${bid.helper_id}`} className="font-semibold text-ink hover:text-plum">
                                {bid.profile?.full_name || "Ginie member"}
                              </Link>
                              {bid.profile?.is_verified && <VerifiedBadge />}
                              {bid.status === "accepted" && <span className="rounded-full bg-plum px-2 py-0.5 text-xs font-medium text-white">Chosen</span>}
                              {bid.status === "rejected" && <span className="text-xs text-mist">Not chosen</span>}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mist">
                              <RatingInline rating={bid.profile?.rating} count={bid.profile?.rating_count} className="text-xs" />
                              <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3 text-dusty" aria-hidden="true" />{bid.profile?.completed_jobs ?? 0} jobs</span>
                              <span>{timeAgo(bid.created_at)}</span>
                            </div>
                          </div>
                          {bid.suggested_credits ? <CreditBadge amount={bid.suggested_credits} size="sm" /> : null}
                        </div>
                        <p className="mt-4 whitespace-pre-line rounded-2xl bg-canvas p-4 text-[15px] leading-relaxed text-ink/90">{bid.message}</p>
                        {bid.timeline && <p className="mt-3 text-sm text-mist">Timeline: {bid.timeline}</p>}
                        {bid.suggested_credits && bid.suggested_credits !== j.credit_reward && (
                          <p className="mt-2 text-xs text-mist">
                            Suggested {credits(bid.suggested_credits)}. Your escrow stays at {credits(j.credit_reward)}; agree any change in chat.
                          </p>
                        )}
                        {j.status === "open" && bid.status === "pending" && (
                          <Button className="mt-4" size="sm" onClick={() => setChoosing({ bidId: bid.id, name: firstName(bid.profile?.full_name) })}>
                            Choose {firstName(bid.profile?.full_name)}
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </article>

          {/* Sidebar */}
          <aside id="take-part" className="scroll-mt-24 space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="overflow-hidden rounded-[24px] border border-line bg-white shadow-raised">
              <div className="relative isolate overflow-hidden bg-[linear-gradient(135deg,#EAE3F3_0%,#D5C8E5_100%)] px-6 pb-6 pt-5">
                <svg className="absolute -right-16 -top-20 -z-10 h-64 w-64 text-plum/[0.08]" viewBox="0 0 200 200" fill="none" aria-hidden="true">
                  {[30, 55, 80, 100].map((r) => (
                    <circle key={r} cx="100" cy="100" r={r} stroke="currentColor" strokeWidth="1.25" />
                  ))}
                </svg>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-plum">Reward</p>
                <p className="mt-2 flex items-end gap-2 text-plum">
                  <span className="font-serif text-[56px] leading-[0.9] tabular-nums">{j.credit_reward}</span>
                  <span className="mb-1 inline-flex items-center gap-1.5 text-base font-medium">
                    <CreditGlyph className="h-4 w-4" /> {j.credit_reward === 1 ? "credit" : "credits"}
                  </span>
                </p>
                <p className="mt-3 text-sm leading-relaxed text-ink/80">
                  Held safely by Ginie and released to the helper when the job is confirmed done.
                </p>
              </div>

              <div className="p-6">
                {/* Poster */}
                {isPoster && j.status === "open" && (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-ink">This is your request</p>
                    <p className="text-sm text-mist">Choose someone from the offers to start chatting.</p>
                    <Button variant="outline" className="w-full" onClick={() => setConfirmCancel(true)}>
                      Cancel and refund credits
                    </Button>
                  </div>
                )}
                {isPoster && j.status === "in_progress" && (
                  <div className="space-y-3">
                    {markedDone && (
                      <p className="rounded-xl bg-lavender p-3 text-sm text-plum">
                        Your helper has marked this as done. Confirm in chat to release the credits.
                      </p>
                    )}
                    <Button asChild className="w-full"><Link to={`/chat/${j.id}`}><MessageCircle /> Open chat</Link></Button>
                  </div>
                )}

                {/* Chosen helper */}
                {isHelper && j.status === "in_progress" && (
                  <div className="space-y-3">
                    <p className="flex items-center gap-2 text-sm font-medium text-ink"><CheckCircle2 className="h-4 w-4 text-plum" aria-hidden="true" /> You're helping with this job</p>
                    <Button asChild className="w-full"><Link to={`/chat/${j.id}`}><MessageCircle /> Open chat</Link></Button>
                  </div>
                )}

                {isParticipant && j.status === "completed" && (
                  <div className="space-y-3">
                    <p className="flex items-center gap-2 text-sm font-medium text-ink"><CheckCircle2 className="h-4 w-4 text-plum" aria-hidden="true" /> This job is complete</p>
                    <Button asChild variant="outline" className="w-full"><Link to={`/rate/${j.id}`}>Rate the exchange</Link></Button>
                  </div>
                )}

                {/* Everyone else */}
                {!isParticipant && j.status === "open" && (
                  myBid.data ? (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-2 text-sm font-medium text-ink"><CheckCircle2 className="h-4 w-4 text-plum" aria-hidden="true" /> You've offered to help</p>
                      <p className="text-sm text-mist">
                        {myBid.data.status === "pending" ? "We'll let you know here if you're chosen." : myBid.data.status === "rejected" ? "Someone else was chosen this time." : "You were chosen."}
                      </p>
                    </div>
                  ) : user ? (
                    <form onSubmit={submitBid} className="space-y-4" aria-label="Offer to help">
                      <div>
                        <p className="text-base font-semibold text-ink">Want to help? Place a bid.</p>
                        <p className="mt-1 text-sm text-mist">Say hello and explain how you can help.</p>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="bid-message">Message</Label>
                        <Textarea
                          id="bid-message"
                          ref={bidRef}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Hi! I live nearby and I can help on Saturday morning…"
                          maxLength={1000}
                          rows={4}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="bid-credits">Suggest credits</Label>
                          <Input id="bid-credits" type="number" inputMode="numeric" min={1} max={20} value={suggested} onChange={(e) => setSuggested(e.target.value)} placeholder={String(j.credit_reward)} />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="bid-timeline">When</Label>
                          <Input id="bid-timeline" value={timeline} onChange={(e) => setTimeline(e.target.value)} placeholder="e.g. this evening" maxLength={100} />
                        </div>
                      </div>
                      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                        {submitting && <Loader2 className="animate-spin" />} Send offer
                      </Button>
                    </form>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-base font-semibold text-ink">Want to help? Place a bid.</p>
                      <p className="text-sm text-mist">Offer your time and earn community credits.</p>
                      <Button size="lg" className="w-full" onClick={startBid}>Place a bid</Button>
                    </div>
                  )
                )}
                {!isParticipant && j.status === "in_progress" && (
                  <p className="text-sm text-mist">A neighbour is already helping with this one.</p>
                )}
                {!isParticipant && j.status === "completed" && (
                  <p className="text-sm text-mist">This job was completed. Thanks to everyone who offered.</p>
                )}
              </div>
            </div>

            {/* Poster card */}
            <Link
              to={`/helpers/${j.poster_id}`}
              className="group flex items-center gap-3.5 rounded-[22px] border border-line bg-white p-5 shadow-soft transition-[border-color,box-shadow] hover:border-lilac hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
            >
              <UserAvatar src={j.poster_avatar_url} name={j.poster_name} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-mist">Asked by</p>
                <p className="flex items-center gap-1.5 truncate font-semibold text-ink group-hover:text-plum">
                  {j.poster_name || "Ginie member"} {j.poster_verified && <VerifiedBadge />}
                </p>
                <RatingInline rating={j.poster_rating} className="text-xs" />
              </div>
              <ArrowLeft className="h-4 w-4 rotate-180 text-dusty transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>

            {!isPoster && (
              <div className="px-1">
                <ReportDialog
                  targetType="job"
                  targetId={j.id}
                  targetLabel={j.title}
                  trigger={
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 rounded-md px-1 text-xs text-mist transition-colors hover:text-wine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report this job
                    </button>
                  }
                />
              </div>
            )}

            <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-mist">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dusty" aria-hidden="true" />
              Messages are private between the poster and the chosen helper. Never share passwords or payment details.
            </p>
          </aside>
        </div>
      </div>

      {/* Phones: keep the way to help in reach while reading. */}
      {showMobileOffer && (
        <div
          className={cn(
            "fixed inset-x-0 z-30 border-t border-line bg-white/95 px-4 pt-3 backdrop-blur lg:hidden",
            user
              ? "bottom-[calc(4rem+env(safe-area-inset-bottom))] pb-3 md:bottom-0"
              : "bottom-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))]",
          )}
        >
          <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
            <p className="flex items-center gap-1.5 text-sm text-ink">
              <CreditGlyph className="h-4 w-4 text-plum" />
              <span className="font-semibold tabular-nums">{j.credit_reward}</span> {j.credit_reward === 1 ? "credit" : "credits"}
              <span className="text-mist">reward</span>
            </p>
            <Button
              onClick={() => {
                if (!user) return startBid();
                document.getElementById("take-part")?.scrollIntoView({ behavior: "smooth", block: "start" });
                window.setTimeout(() => bidRef.current?.focus({ preventScroll: true }), 400);
              }}
            >
              Offer to help
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!lightbox} onOpenChange={(open) => !open && setLightbox(null)}>
        <DialogContent className="max-w-4xl rounded-[24px] p-2 sm:p-3">
          <DialogTitle className="sr-only">Photos from the poster</DialogTitle>
          {lightbox && <img src={lightbox} alt="" className="max-h-[72vh] w-full rounded-[18px] bg-canvas object-contain" />}
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-1" aria-label="All photos" role="group">
              {photos.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setLightbox(src)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={lightbox === src}
                  className={cn(
                    "h-16 w-20 shrink-0 overflow-hidden rounded-xl ring-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
                    lightbox === src ? "ring-2 ring-plum" : "opacity-70 hover:opacity-100",
                  )}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!choosing} onOpenChange={(open) => !open && setChoosing(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Choose {choosing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Other offers will be closed and a private chat will open between you. Your {credits(j.credit_reward)} stay in escrow
              until you confirm the job is done.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void onChoose(); }} disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} Choose helper
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this request?</AlertDialogTitle>
            <AlertDialogDescription>
              The job will be closed, pending offers declined, and {credits(j.credit_reward)} returned to your wallet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep it open</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); void onCancel(); }}
              disabled={busy}
              className="bg-wine text-white hover:bg-wine/90"
            >
              {busy && <Loader2 className="animate-spin" />} Cancel and refund
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
