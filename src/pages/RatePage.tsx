import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Star, Loader2 } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type Job = Database["public"]["Tables"]["jobs"]["Row"];

export default function RatePage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [job, setJob] = useState<Job | null>(null);
  const [stars, setStars] = useState(0);
  const [hoverStars, setHoverStars] = useState(0);
  const [review, setReview] = useState("");
  const [loading, setLoading] = useState(false);
  const [alreadyRated, setAlreadyRated] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    if (!jobId || !user) return;
    const init = async () => {
      const { data: jobData } = await supabase.from("jobs").select("*").eq("id", jobId).single();
      setJob(jobData);

      const { data: existing } = await supabase
        .from("ratings")
        .select("id")
        .eq("job_id", jobId)
        .eq("rater_id", user.id)
        .maybeSingle();
      setAlreadyRated(!!existing);
      setPageLoading(false);
    };
    init();
  }, [jobId, user]);

  const handleSubmit = async () => {
    if (!user || !job || !jobId || stars === 0) {
      toast({ title: "Error", description: "Please select a rating.", variant: "destructive" });
      return;
    }

    const ratedId = user.id === job.poster_id ? job.selected_helper_id : job.poster_id;
    if (!ratedId) return;

    setLoading(true);
    const { error } = await supabase.from("ratings").insert({
      job_id: jobId,
      rater_id: user.id,
      rated_id: ratedId,
      stars,
      review: review.trim(),
    });

    setLoading(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Rating submitted!", description: "Thank you for your feedback." });
      navigate("/dashboard");
    }
  };

  if (pageLoading) {
    return <DashboardLayout><div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div></DashboardLayout>;
  }

  if (alreadyRated) {
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-md glass-card rounded-xl p-8 text-center">
          <Star className="mx-auto mb-3 h-10 w-10 text-accent fill-accent" />
          <p className="text-foreground font-medium">You've already rated this job.</p>
          <Button onClick={() => navigate("/dashboard")} variant="ghost" className="mt-4">Back to Dashboard</Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-md">
        <div className="glass-card overflow-hidden rounded-2xl">
          {/* Rating hero image */}
          <div className="relative h-32 w-full overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1531498860502-7c67cf02f657?w=600&h=300&fit=crop&q=80"
              alt="Rate experience"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/50 to-transparent" />
          </div>

          <div className="px-8 pb-8 -mt-6 relative text-center">
            <h1 className="mb-2 text-2xl font-bold text-foreground">Rate Your Experience</h1>
            <p className="mb-6 text-sm text-muted-foreground">{job?.title}</p>

            <div className="mb-6 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  onMouseEnter={() => setHoverStars(n)}
                  onMouseLeave={() => setHoverStars(0)}
                  onClick={() => setStars(n)}
                  className="transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-10 w-10 ${
                      n <= (hoverStars || stars) ? "fill-accent text-accent" : "text-muted-foreground/30"
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="mb-6 space-y-1.5 text-left">
              <Label>Written Review (optional)</Label>
              <Textarea value={review} onChange={e => setReview(e.target.value)} placeholder="Share your experience..." rows={3} maxLength={500} />
            </div>

            <Button onClick={handleSubmit} disabled={loading || stars === 0} className="w-full gradient-primary-bg text-primary-foreground">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit Rating
            </Button>
          </div>
        </div>
      </motion.div>
    </DashboardLayout>
  );
}
