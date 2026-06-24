import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { MapPin, Clock, Coins, Zap, Star, Briefcase, MessageSquare, Loader2, User, CheckCircle2 } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import VerifiedBadge from "@/components/VerifiedBadge";
import { fetchVerifiedStatuses } from "@/hooks/useVerificationStatus";

type Job = Database["public"]["Tables"]["jobs"]["Row"];
type Bid = Database["public"]["Tables"]["bids"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

interface BidWithProfile extends Bid {
  profile?: Profile;
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [job, setJob] = useState<Job | null>(null);
  const [bids, setBids] = useState<BidWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [bidMessage, setBidMessage] = useState("");
  const [bidCredits, setBidCredits] = useState<number | "">("");
  const [bidTimeline, setBidTimeline] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [hasBid, setHasBid] = useState(false);
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const isPoster = job?.poster_id === user?.id;

  useEffect(() => {
    if (!id) return;
    fetchJob();
  }, [id]);

  const fetchJob = async () => {
    const { data: jobData } = await supabase.from("jobs").select("*").eq("id", id!).single();
    setJob(jobData);

    if (jobData) {
      const { data: bidsData } = await supabase.from("bids").select("*").eq("job_id", id!);

      if (bidsData && bidsData.length > 0) {
        const helperIds = bidsData.map(b => b.helper_id);
        const { data: profiles } = await supabase.from("profiles").select("*").in("user_id", helperIds);

        const bidsWithProfile: BidWithProfile[] = bidsData.map(b => ({
          ...b,
          profile: profiles?.find(p => p.user_id === b.helper_id),
        }));
        setBids(bidsWithProfile);

        // Fetch verification statuses
        const vMap = await fetchVerifiedStatuses(helperIds);
        setVerifiedMap(vMap);
        setBids(bidsWithProfile);

        if (user) {
          setHasBid(bidsData.some(b => b.helper_id === user.id));
        }
      }
    }
    setLoading(false);
  };

  const handleSubmitBid = async () => {
    if (!user || !job) return;
    if (!bidMessage.trim()) {
      toast({ title: "Error", description: "Please write a message.", variant: "destructive" });
      return;
    }
    setSubmitting(true);

    const { error } = await supabase.from("bids").insert({
      job_id: job.id,
      helper_id: user.id,
      message: bidMessage.trim(),
      suggested_credits: bidCredits || null,
      timeline: bidTimeline.trim() || null,
    });

    setSubmitting(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Bid submitted!" });
      setHasBid(true);
      fetchJob();
    }
  };

  const handleSelectHelper = async (helperId: string, bidId: string) => {
    if (!job) return;

    // Update job
    await supabase.from("jobs").update({
      status: "in_progress",
      selected_helper_id: helperId,
    }).eq("id", job.id);

    // Accept bid, reject others
    await supabase.from("bids").update({ status: "accepted" }).eq("id", bidId);
    await supabase.from("bids").update({ status: "rejected" }).eq("job_id", job.id).neq("id", bidId);

    toast({ title: "Helper selected!", description: "Chat is now unlocked." });
    navigate(`/chat/${job.id}`);
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  if (!job) {
    return (
      <DashboardLayout>
        <div className="glass-card rounded-xl p-12 text-center">
          <p className="text-muted-foreground">Job not found.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-3xl">
        {/* Job details */}
        <div className="glass-card mb-6 rounded-xl p-6">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">{job.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span className="rounded-full bg-secondary px-3 py-0.5">
                  {job.category}{job.subcategory ? ` · ${job.subcategory}` : ""}
                </span>
                {job.urgency === "urgent" && (
                  <span className="inline-flex items-center gap-1 text-destructive">
                    <Zap className="h-3 w-3" />Urgent
                  </span>
                )}
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                  job.status === "open" ? "bg-primary/10 text-primary" :
                  job.status === "in_progress" ? "bg-accent/10 text-accent" :
                  job.status === "completed" ? "bg-green-500/10 text-green-400" : "bg-secondary text-muted-foreground"
                }`}>
                  {job.status.replace("_", " ")}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 text-2xl font-bold text-accent">
              <Coins className="h-6 w-6" />{job.credit_reward}
            </div>
          </div>

          {job.description && <p className="mb-4 text-foreground whitespace-pre-wrap">{job.description}</p>}

          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            {job.location_text && (
              <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{job.location_text}</span>
            )}
            {job.date_time && (
              <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" />{new Date(job.date_time).toLocaleString()}</span>
            )}
          </div>

          {job.images && job.images.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3">
              {job.images.map((img, i) => (
                <img key={i} src={img} alt="" className="h-24 w-24 rounded-lg object-cover" />
              ))}
            </div>
          )}

          {/* Chat link for in-progress jobs */}
          {job.status === "in_progress" && (user?.id === job.poster_id || user?.id === job.selected_helper_id) && (
            <Button onClick={() => navigate(`/chat/${job.id}`)} className="mt-4 gradient-primary-bg text-primary-foreground">
              <MessageSquare className="mr-2 h-4 w-4" />Open Chat
            </Button>
          )}
        </div>

        {/* Bid form (for helpers on open jobs) */}
        {!isPoster && job.status === "open" && !hasBid && (
          <div className="glass-card mb-6 rounded-xl p-6">
            <h2 className="mb-4 text-lg font-semibold text-foreground">Submit Your Proposal</h2>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Your Message *</Label>
                <Textarea value={bidMessage} onChange={e => setBidMessage(e.target.value)} placeholder="Explain why you're a good fit..." rows={3} maxLength={500} />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Suggested Credits (optional)</Label>
                  <Input type="number" min={1} max={20} value={bidCredits} onChange={e => setBidCredits(e.target.value ? Number(e.target.value) : "")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Timeline (optional)</Label>
                  <Input value={bidTimeline} onChange={e => setBidTimeline(e.target.value)} placeholder="e.g. 2 days" maxLength={100} />
                </div>
              </div>
              <Button onClick={handleSubmitBid} disabled={submitting} className="w-full gradient-primary-bg text-primary-foreground">
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit Proposal
              </Button>
            </div>
          </div>
        )}

        {hasBid && !isPoster && (
          <div className="glass-card mb-6 rounded-xl p-6 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-primary" />
            <p className="text-foreground">You've already submitted a proposal for this job.</p>
          </div>
        )}

        {/* Bids list (for poster) */}
        {isPoster && bids.length > 0 && (
          <div className="glass-card rounded-xl p-6">
            <h2 className="mb-4 text-lg font-semibold text-foreground">Proposals ({bids.length})</h2>
            <div className="space-y-4">
              {bids.map(bid => (
                <div key={bid.id} className="rounded-lg bg-secondary/30 p-4">
                  <div className="mb-3 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
                      {bid.profile?.avatar_url ? (
                        <img src={bid.profile.avatar_url} alt="" className="h-full w-full rounded-full object-cover" />
                      ) : (
                        <User className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-foreground flex items-center gap-1">
                        {bid.profile?.full_name || "Helper"}
                        {verifiedMap[bid.helper_id] && <VerifiedBadge />}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 text-accent" />{bid.profile?.rating ?? 0}</span>
                        <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3" />{bid.profile?.completed_jobs ?? 0} jobs</span>
                      </div>
                    </div>
                    {bid.suggested_credits && (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
                        <Coins className="h-4 w-4" />{bid.suggested_credits}
                      </span>
                    )}
                  </div>
                  <p className="mb-2 text-sm text-foreground">{bid.message}</p>
                  {bid.timeline && <p className="text-xs text-muted-foreground">Timeline: {bid.timeline}</p>}
                  {job.status === "open" && (
                    <Button
                      onClick={() => handleSelectHelper(bid.helper_id, bid.id)}
                      size="sm"
                      className="mt-3 gradient-primary-bg text-primary-foreground"
                    >
                      Select This Helper
                    </Button>
                  )}
                  {bid.status === "accepted" && (
                    <span className="mt-3 inline-block text-sm font-medium text-primary">✓ Selected</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </DashboardLayout>
  );
}
