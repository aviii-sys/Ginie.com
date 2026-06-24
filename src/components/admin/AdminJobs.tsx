import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type Job = Database["public"]["Tables"]["jobs"]["Row"];

export default function AdminJobs() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [search, setSearch] = useState("");

  const fetchJobs = async () => {
    const { data } = await supabase.from("jobs").select("*").order("created_at", { ascending: false });
    setJobs(data ?? []);
  };

  useEffect(() => { fetchJobs(); }, []);

  const deleteJob = async (job: Job) => {
    const { error } = await supabase.from("jobs").delete().eq("id", job.id);
    if (error) { toast.error("Failed to delete job"); return; }

    await supabase.from("admin_logs").insert({
      admin_id: user!.id,
      action: "delete_job",
      target_type: "job",
      target_id: job.id,
      details: `Deleted job: ${job.title}`,
    });

    toast.success("Job deleted");
    fetchJobs();
  };

  const statusColor = (s: string) =>
    s === "open" ? "bg-primary/10 text-primary" :
    s === "in_progress" ? "bg-accent/10 text-accent" :
    s === "completed" ? "bg-primary/10 text-primary" :
    "bg-secondary text-muted-foreground";

  const filtered = jobs.filter(j =>
    j.title.toLowerCase().includes(search.toLowerCase()) ||
    j.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search jobs..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <div className="glass-card overflow-hidden rounded-xl">
        <Table>
          <TableHeader>
            <TableRow className="border-border/50">
              <TableHead>Title</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Credits</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Urgency</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(j => (
              <TableRow key={j.id} className="border-border/30">
                <TableCell className="max-w-[200px] truncate font-medium text-foreground">{j.title}</TableCell>
                <TableCell className="text-muted-foreground">{j.category}</TableCell>
                <TableCell className="text-accent">{j.credit_reward}</TableCell>
                <TableCell>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor(j.status)}`}>
                    {j.status.replace("_", " ")}
                  </span>
                </TableCell>
                <TableCell className="capitalize text-muted-foreground">{j.urgency}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => deleteJob(j)}>
                    <Trash2 className="mr-1 h-4 w-4" /> Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-sm text-muted-foreground">No jobs found</p>
        )}
      </div>
    </div>
  );
}
