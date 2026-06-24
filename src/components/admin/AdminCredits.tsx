import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Coins, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type Escrow = Database["public"]["Tables"]["escrow"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export default function AdminCredits() {
  const { user } = useAuth();
  const [escrows, setEscrows] = useState<Escrow[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [refundTarget, setRefundTarget] = useState<Profile | null>(null);
  const [refundAmount, setRefundAmount] = useState("");

  const fetchData = async () => {
    const [e, p] = await Promise.all([
      supabase.from("escrow").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("credits_balance", { ascending: false }),
    ]);
    setEscrows(e.data ?? []);
    setProfiles(p.data ?? []);
  };

  useEffect(() => { fetchData(); }, []);

  const releaseEscrow = async (escrow: Escrow) => {
    const { error } = await supabase.from("escrow").update({ status: "released" }).eq("id", escrow.id);
    if (error) { toast.error("Failed to release escrow"); return; }

    await supabase.from("admin_logs").insert({
      admin_id: user!.id,
      action: "release_escrow",
      target_type: "escrow",
      target_id: escrow.id,
      details: `Released ${escrow.amount} credits from escrow for job ${escrow.job_id}`,
    });

    toast.success("Escrow released");
    fetchData();
  };

  const refundCredits = async () => {
    if (!refundTarget || !refundAmount) return;
    const amount = parseInt(refundAmount);
    if (isNaN(amount) || amount <= 0) { toast.error("Invalid amount"); return; }

    const newBalance = refundTarget.credits_balance + amount;
    const { error } = await supabase.from("profiles").update({ credits_balance: newBalance }).eq("user_id", refundTarget.user_id);
    if (error) { toast.error("Failed to refund"); return; }

    await supabase.from("transactions").insert({
      user_id: refundTarget.user_id,
      type: "refund",
      amount,
      balance_after: newBalance,
      description: "Admin refund",
    });

    await supabase.from("admin_logs").insert({
      admin_id: user!.id,
      action: "refund_credits",
      target_type: "user",
      target_id: refundTarget.user_id,
      details: `Refunded ${amount} credits to ${refundTarget.full_name}`,
    });

    toast.success(`Refunded ${amount} credits`);
    setRefundTarget(null);
    setRefundAmount("");
    fetchData();
  };

  const heldEscrows = escrows.filter(e => e.status === "held");

  return (
    <div className="space-y-8">
      {/* Held Escrows */}
      <div>
        <h3 className="mb-3 text-lg font-semibold text-foreground">Held Escrows</h3>
        <div className="glass-card overflow-hidden rounded-xl">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50">
                <TableHead>Job ID</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {heldEscrows.map(e => (
                <TableRow key={e.id} className="border-border/30">
                  <TableCell className="max-w-[150px] truncate font-mono text-xs text-muted-foreground">{e.job_id}</TableCell>
                  <TableCell className="text-accent font-medium">{e.amount} credits</TableCell>
                  <TableCell>
                    <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">Held</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" className="text-primary" onClick={() => releaseEscrow(e)}>
                      <RefreshCw className="mr-1 h-4 w-4" /> Release
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {heldEscrows.length === 0 && (
            <p className="p-8 text-center text-sm text-muted-foreground">No held escrows</p>
          )}
        </div>
      </div>

      {/* User Balances */}
      <div>
        <h3 className="mb-3 text-lg font-semibold text-foreground">User Balances</h3>
        <div className="relative mb-3 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>

        <div className="glass-card overflow-hidden rounded-xl">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50">
                <TableHead>Name</TableHead>
                <TableHead>Balance</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles
                .filter(p => p.full_name.toLowerCase().includes(search.toLowerCase()))
                .map(p => (
                  <TableRow key={p.id} className="border-border/30">
                    <TableCell className="font-medium text-foreground">{p.full_name || "Unnamed"}</TableCell>
                    <TableCell className="text-accent font-medium">{p.credits_balance} credits</TableCell>
                    <TableCell className="text-right">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="text-primary" onClick={() => setRefundTarget(p)}>
                            <Coins className="mr-1 h-4 w-4" /> Refund
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Refund Credits to {p.full_name}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 pt-2">
                            <div>
                              <Label>Current Balance</Label>
                              <p className="text-lg font-bold text-accent">{p.credits_balance} credits</p>
                            </div>
                            <div>
                              <Label>Refund Amount</Label>
                              <Input type="number" min={1} value={refundAmount} onChange={e => setRefundAmount(e.target.value)} placeholder="Enter amount" />
                            </div>
                            <Button className="w-full gradient-primary-bg text-primary-foreground" onClick={refundCredits}>
                              Confirm Refund
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
