import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { Search, MapPin, Clock, Coins, Zap, ChevronRight, Briefcase } from "lucide-react";
import { JOB_CATEGORIES, URGENCY_OPTIONS } from "@/lib/categories";
import type { Database } from "@/integrations/supabase/types";

type Job = Database["public"]["Tables"]["jobs"]["Row"];

export default function BrowseJobsPage() {
  const { user, mode } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterMinCredits, setFilterMinCredits] = useState("");

  useEffect(() => {
    fetchJobs();
  }, [filterCategory, filterMinCredits, mode, user]);

  const fetchJobs = async () => {
    let query = supabase.from("jobs").select("*").order("created_at", { ascending: false });

    if (mode === "helper") {
      query = query.eq("status", "open");
    } else if (user) {
      query = query.eq("poster_id", user.id);
    }

    if (filterCategory) query = query.eq("category", filterCategory);
    if (filterMinCredits) query = query.gte("credit_reward", Number(filterMinCredits));

    const { data } = await query;
    setJobs(data ?? []);
    setLoading(false);
  };

  const filtered = jobs.filter(j =>
    !searchQuery || j.title.toLowerCase().includes(searchQuery.toLowerCase()) || j.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getUrgencyBadge = (urgency: string) => {
    const opt = URGENCY_OPTIONS.find(o => o.value === urgency);
    return opt ? (
      <span className={`inline-flex items-center gap-1 text-xs font-medium ${opt.color}`}>
        {urgency === "urgent" && <Zap className="h-3 w-3" />}
        {opt.label}
      </span>
    ) : null;
  };

  return (
    <DashboardLayout>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        {/* Hero banner */}
        <div className="relative mb-6 overflow-hidden rounded-2xl shadow-md">
          <div className="h-36 w-full overflow-hidden">
            <img
              src={mode === "helper"
                ? "https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=1000&h=300&fit=crop&q=80"
                : "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1000&h=300&fit=crop&q=80"
              }
              alt="Jobs"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-primary/80 via-primary/40 to-transparent" />
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-5 flex items-end justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">
                {mode === "helper" ? "Available Jobs" : "My Jobs"}
              </h1>
              <p className="text-sm text-white/80">
                {mode === "helper" ? "Find jobs that match your skills" : "Track your posted requests"}
              </p>
            </div>
            {mode === "help_seeker" && (
              <Link to="/services">
                <Button className="bg-white text-primary hover:bg-white/90 shadow-sm font-semibold">Post a Job</Button>
              </Link>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="mb-6 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search jobs..."
              className="pl-10"
            />
          </div>
          <select
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
            className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
          >
            <option value="">All Categories</option>
            {Object.keys(JOB_CATEGORIES).map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <Input
            type="number"
            min={1}
            max={20}
            placeholder="Min credits"
            value={filterMinCredits}
            onChange={e => setFilterMinCredits(e.target.value)}
            className="w-28"
          />
        </div>

        {/* Job list */}
        {loading ? (
          <p className="text-center text-muted-foreground">Loading...</p>
        ) : filtered.length === 0 ? (
          <div className="glass-card overflow-hidden rounded-2xl">
            <div className="relative h-32 w-full overflow-hidden">
              <img src="https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=800&h=300&fit=crop&q=80" alt="No jobs" className="h-full w-full object-cover opacity-60" />
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/70 to-transparent" />
            </div>
            <div className="px-6 pb-6 -mt-4 relative text-center">
              <Briefcase className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
              <p className="text-muted-foreground">No jobs found. Try adjusting your filters.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((job, i) => (
              <motion.div
                key={job.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Link to={`/job/${job.id}`}>
                  <div className="glass-card card-hover group flex items-center gap-4 rounded-xl p-5">
                    {/* Thumbnail */}
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-secondary">
                      {job.images && job.images.length > 0 ? (
                        <img src={job.images[0]} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Briefcase className="h-6 w-6 text-muted-foreground/30" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-foreground truncate">{job.title}</h3>
                        {getUrgencyBadge(job.urgency)}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-1">{job.description}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5">
                          {job.category}{job.subcategory ? ` · ${job.subcategory}` : ""}
                        </span>
                        {job.location_text && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />{job.location_text}
                          </span>
                        )}
                        {job.date_time && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />{new Date(job.date_time).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="inline-flex items-center gap-1 text-lg font-bold text-primary">
                        <Coins className="h-4 w-4" />{job.credit_reward}
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </DashboardLayout>
  );
}
