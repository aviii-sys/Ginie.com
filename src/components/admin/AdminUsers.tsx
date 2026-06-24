import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Ban, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export default function AdminUsers() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");

  const fetchUsers = async () => {
    const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    setProfiles(data ?? []);
  };

  useEffect(() => { fetchUsers(); }, []);

  const toggleSuspend = async (profile: Profile) => {
    const newStatus = !profile.is_deleted;
    const { error } = await supabase.from("profiles").update({ is_deleted: newStatus }).eq("user_id", profile.user_id);
    if (error) { toast.error("Failed to update user"); return; }

    await supabase.from("admin_logs").insert({
      admin_id: user!.id,
      action: newStatus ? "suspend_user" : "reactivate_user",
      target_type: "user",
      target_id: profile.user_id,
      details: `${newStatus ? "Suspended" : "Reactivated"} user: ${profile.full_name}`,
    });

    toast.success(newStatus ? "User suspended" : "User reactivated");
    fetchUsers();
  };

  const filtered = profiles.filter(p =>
    p.full_name.toLowerCase().includes(search.toLowerCase()) ||
    p.user_id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <div className="glass-card overflow-hidden rounded-xl">
        <Table>
          <TableHeader>
            <TableRow className="border-border/50">
              <TableHead>Name</TableHead>
              <TableHead>Credits</TableHead>
              <TableHead>Rating</TableHead>
              <TableHead>Jobs Done</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(p => (
              <TableRow key={p.id} className="border-border/30">
                <TableCell className="font-medium text-foreground">{p.full_name || "Unnamed"}</TableCell>
                <TableCell className="text-accent">{p.credits_balance}</TableCell>
                <TableCell>{Number(p.rating).toFixed(1)} ⭐</TableCell>
                <TableCell>{p.completed_jobs}</TableCell>
                <TableCell>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    p.is_deleted ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                  }`}>
                    {p.is_deleted ? "Suspended" : "Active"}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => toggleSuspend(p)}
                    className={p.is_deleted ? "text-primary hover:text-primary" : "text-destructive hover:text-destructive"}>
                    {p.is_deleted ? <RotateCcw className="mr-1 h-4 w-4" /> : <Ban className="mr-1 h-4 w-4" />}
                    {p.is_deleted ? "Reactivate" : "Suspend"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-sm text-muted-foreground">No users found</p>
        )}
      </div>
    </div>
  );
}
