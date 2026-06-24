import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { Coins, Star, Briefcase, TrendingUp, Search, Clock, MessageSquare, Sparkles, ArrowRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Database } from "@/integrations/supabase/types";

type Job = Database["public"]["Tables"]["jobs"]["Row"];

export default function Dashboard() {
  const { profile, mode, user } = useAuth();
  const [myJobs, setMyJobs] = useState<Job[]>([]);
  const [activeChats, setActiveChats] = useState<Job[]>([]);

  useEffect(() => {
    if (!user) return;
    const fetchJobs = async () => {
      if (mode === "help_seeker") {
        const { data } = await supabase.from("jobs").select("*").eq("poster_id", user.id).order("created_at", { ascending: false }).limit(5);
        setMyJobs(data ?? []);
      }
      const { data: chats } = await supabase
        .from("jobs").select("*").eq("status", "in_progress")
        .or(`poster_id.eq.${user.id},selected_helper_id.eq.${user.id}`)
        .order("updated_at", { ascending: false }).limit(5);
      setActiveChats(chats ?? []);
    };
    fetchJobs();
  }, [user, mode]);

  const stats = [
    { label: "Credits", value: profile?.credits_balance ?? 0, icon: Coins, color: "text-primary", bg: "bg-primary/5", path: "/wallet" },
    { label: "Rating", value: profile?.rating ?? 0, icon: Star, color: "text-accent", bg: "bg-accent/5", path: "/profile" },
    { label: "Jobs Done", value: profile?.completed_jobs ?? 0, icon: Briefcase, color: "text-primary", bg: "bg-primary/5", path: "/jobs" },
    { label: "Level", value: profile?.experience_level ?? "Beginner", icon: TrendingUp, color: "text-accent", bg: "bg-accent/5", path: "/profile" },
  ];

  return (
    <DashboardLayout>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative">
        {/* Hero banner */}
        <div className="relative mb-6 sm:mb-8 overflow-hidden rounded-2xl shadow-md">
          <div className="h-36 sm:h-44 w-full overflow-hidden">
            <img
              src={mode === "helper"
                ? "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=1200&h=400&fit=crop&q=80"
                : "https://images.unsplash.com/photo-1521791136064-7986c2920216?w=1200&h=400&fit=crop&q=80"
              }
              alt="Dashboard"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r from-primary/90 via-primary/60 to-primary/20" />
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6">
            <h1 className="text-xl sm:text-2xl font-bold text-white mb-0.5 sm:mb-1">
              {mode === "help_seeker" ? "Find Help Today" : "Start Earning"}
            </h1>
            <p className="text-xs sm:text-sm text-white/80 mb-3 sm:mb-0">
              {mode === "help_seeker" ? "Browse services and post your requests" : "Browse available jobs and submit proposals"}
            </p>
            <div className="flex flex-wrap gap-2 sm:absolute sm:bottom-6 sm:right-6">
              {mode === "help_seeker" && (
                <>
                  <Link to="/services">
                    <Button size="sm" className="bg-white text-primary hover:bg-white/90 shadow-sm font-semibold text-xs sm:text-sm h-8 sm:h-9">
                      <Sparkles className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4" />Post a Job
                    </Button>
                  </Link>
                  <Link to="/nearby">
                    <Button size="sm" variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm text-xs sm:text-sm h-8 sm:h-9">
                      <MapPin className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4" />Find Helpers
                    </Button>
                  </Link>
                </>
              )}
              <Link to="/jobs">
                <Button size="sm" variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm text-xs sm:text-sm h-8 sm:h-9">
                  <Search className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4" />{mode === "helper" ? "Browse Jobs" : "My Jobs"}
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="mb-6 sm:mb-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {stats.map((stat, i) => (
            <Link key={stat.label} to={stat.path}>
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                className="glass-card card-hover rounded-xl sm:rounded-2xl p-4 sm:p-5 cursor-pointer">
                <div className="mb-2 sm:mb-3 flex items-center gap-2">
                  <div className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg ${stat.bg}`}>
                    <stat.icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${stat.color}`} />
                  </div>
                  <span className="text-xs sm:text-sm text-muted-foreground">{stat.label}</span>
                </div>
                <p className="text-xl sm:text-2xl font-bold text-foreground">{stat.value}</p>
              </motion.div>
            </Link>
          ))}
        </div>

        {/* Active Chats */}
        {activeChats.length > 0 && (
          <div className="mb-6 sm:mb-8">
            <h2 className="mb-3 sm:mb-4 text-base sm:text-lg font-semibold text-foreground">Active Chats</h2>
            <div className="space-y-2 sm:space-y-3">
              {activeChats.map(job => (
                <Link key={job.id} to={`/chat/${job.id}`}>
                  <div className="glass-card card-hover flex items-center gap-3 rounded-xl p-3 sm:p-4">
                    <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-primary/5 shrink-0">
                      <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm sm:text-base text-foreground truncate">{job.title}</p>
                      <p className="text-xs text-muted-foreground">{job.category}</p>
                    </div>
                    <span className="text-xs text-primary font-semibold shrink-0">{job.credit_reward} cr</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Recent Jobs (seeker) */}
        {mode === "help_seeker" && myJobs.length > 0 && (
          <div>
            <h2 className="mb-3 sm:mb-4 text-base sm:text-lg font-semibold text-foreground">My Recent Jobs</h2>
            <div className="space-y-2 sm:space-y-3">
              {myJobs.map(job => (
                <Link key={job.id} to={`/job/${job.id}`}>
                  <div className="glass-card card-hover flex items-center gap-3 rounded-xl p-3 sm:p-4">
                    <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-secondary shrink-0">
                      <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm sm:text-base text-foreground truncate">{job.title}</p>
                      <p className="text-xs text-muted-foreground">{job.category}</p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 sm:px-2.5 sm:py-1 text-xs font-medium shrink-0 ${
                      job.status === "open" ? "bg-primary/5 text-primary" :
                      job.status === "in_progress" ? "bg-accent/10 text-accent-foreground" :
                      "bg-secondary text-muted-foreground"
                    }`}>{job.status.replace("_", " ")}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Empty states */}
        {mode === "help_seeker" && myJobs.length === 0 && activeChats.length === 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="glass-card overflow-hidden rounded-2xl">
            <div className="relative h-32 sm:h-40 w-full overflow-hidden">
              <img src="https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=800&h=300&fit=crop&q=80" alt="Get started" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/60 to-transparent" />
            </div>
            <div className="px-6 sm:px-8 pb-6 sm:pb-8 -mt-6 sm:-mt-8 relative text-center">
              <h3 className="mb-2 text-base sm:text-lg font-semibold text-foreground">Post your first request</h3>
              <p className="mb-4 sm:mb-6 text-xs sm:text-sm text-muted-foreground">Browse our service categories and find the help you need.</p>
              <Link to="/services">
                <Button className="gradient-primary-bg text-primary-foreground">
                  Get Started <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </motion.div>
        )}

        {mode === "helper" && activeChats.length === 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="glass-card overflow-hidden rounded-2xl">
            <div className="relative h-32 sm:h-40 w-full overflow-hidden">
              <img src="https://images.unsplash.com/photo-1552664730-d307ca884978?w=800&h=300&fit=crop&q=80" alt="Browse jobs" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/60 to-transparent" />
            </div>
            <div className="px-6 sm:px-8 pb-6 sm:pb-8 -mt-6 sm:-mt-8 relative text-center">
              <h3 className="mb-2 text-base sm:text-lg font-semibold text-foreground">Waiting for your first gig</h3>
              <p className="mb-4 sm:mb-6 text-xs sm:text-sm text-muted-foreground">Browse available jobs and start bidding to earn credits.</p>
              <Link to="/jobs">
                <Button variant="outline">
                  Browse Jobs <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </motion.div>
        )}
      </motion.div>
    </DashboardLayout>
  );
}
