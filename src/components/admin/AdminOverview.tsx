import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Users, Briefcase, Coins, CheckCircle, Clock, TrendingUp } from "lucide-react";

interface Stats {
  totalUsers: number;
  totalJobs: number;
  openJobs: number;
  inProgressJobs: number;
  completedJobs: number;
  totalCredits: number;
}

export default function AdminOverview() {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0, totalJobs: 0, openJobs: 0, inProgressJobs: 0, completedJobs: 0, totalCredits: 0,
  });

  useEffect(() => {
    const fetch = async () => {
      const [profiles, jobs, escrow] = await Promise.all([
        supabase.from("profiles").select("credits_balance", { count: "exact" }),
        supabase.from("jobs").select("status", { count: "exact" }),
        supabase.from("escrow").select("amount, status"),
      ]);

      const totalCredits = (profiles.data ?? []).reduce((s, p) => s + (p.credits_balance ?? 0), 0);
      const heldCredits = (escrow.data ?? []).filter(e => e.status === "held").reduce((s, e) => s + e.amount, 0);
      const jobList = jobs.data ?? [];

      setStats({
        totalUsers: profiles.count ?? 0,
        totalJobs: jobs.count ?? 0,
        openJobs: jobList.filter(j => j.status === "open").length,
        inProgressJobs: jobList.filter(j => j.status === "in_progress").length,
        completedJobs: jobList.filter(j => j.status === "completed").length,
        totalCredits: totalCredits + heldCredits,
      });
    };
    fetch();
  }, []);

  const cards = [
    { label: "Total Users", value: stats.totalUsers, icon: Users, color: "text-primary", bg: "bg-primary/5" },
    { label: "Total Jobs", value: stats.totalJobs, icon: Briefcase, color: "text-accent-foreground", bg: "bg-accent/10" },
    { label: "Open Jobs", value: stats.openJobs, icon: Clock, color: "text-primary", bg: "bg-primary/5" },
    { label: "In Progress", value: stats.inProgressJobs, icon: TrendingUp, color: "text-accent-foreground", bg: "bg-accent/10" },
    { label: "Completed", value: stats.completedJobs, icon: CheckCircle, color: "text-green-600", bg: "bg-green-50" },
    { label: "Credits in Circulation", value: stats.totalCredits, icon: Coins, color: "text-primary", bg: "bg-primary/5" },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
      {cards.map((card, i) => (
        <motion.div key={card.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
          className="glass-card rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2">
            <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.bg}`}>
              <card.icon className={`h-4 w-4 ${card.color}`} />
            </div>
            <span className="text-sm text-muted-foreground">{card.label}</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{card.value}</p>
        </motion.div>
      ))}
    </div>
  );
}
