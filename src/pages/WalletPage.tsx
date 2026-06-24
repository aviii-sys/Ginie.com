import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { Coins, ArrowUpRight, ArrowDownRight, Clock, Wallet } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type Transaction = Database["public"]["Tables"]["transactions"]["Row"];

export default function WalletPage() {
  const { profile, user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchTransactions = async () => {
      const { data } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      setTransactions(data ?? []);
      setLoading(false);
    };
    fetchTransactions();
  }, [user]);

  const getTypeConfig = (type: string) => {
    if (type === "credit_added" || type === "refund") return { icon: ArrowDownRight, color: "text-green-600", bg: "bg-green-50", label: "Earned" };
    if (type === "credit_deducted") return { icon: ArrowUpRight, color: "text-red-500", bg: "bg-red-50", label: "Spent" };
    if (type === "escrow_hold") return { icon: Clock, color: "text-amber-500", bg: "bg-amber-50", label: "Held" };
    if (type === "escrow_release") return { icon: ArrowDownRight, color: "text-blue-500", bg: "bg-blue-50", label: "Released" };
    return { icon: Clock, color: "text-muted-foreground", bg: "bg-secondary", label: type };
  };

  const getTypeLabel = (type: string) => {
    const map: Record<string, string> = {
      credit_added: "Credit Added",
      credit_deducted: "Credit Used",
      escrow_hold: "Escrow Hold",
      escrow_release: "Escrow Released",
      refund: "Refund",
    };
    return map[type] || type;
  };

  return (
    <DashboardLayout>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-2xl">
        {/* Wallet hero */}
        <div className="relative mb-8 overflow-hidden rounded-2xl shadow-md">
          <div className="h-48 w-full overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&h=400&fit=crop&q=80"
              alt="Wallet"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-6 text-center">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
              <Coins className="h-6 w-6 text-white" />
            </div>
            <p className="text-sm text-white/80">Available Credits</p>
            <p className="text-4xl font-bold text-white">{profile?.credits_balance ?? 0}</p>
          </div>
        </div>

        {/* Transaction history */}
        <div className="glass-card rounded-2xl p-6">
          <h2 className="mb-4 text-lg font-semibold text-foreground">Transaction History</h2>
          {loading ? (
            <p className="text-center text-muted-foreground">Loading...</p>
          ) : transactions.length === 0 ? (
            <div className="text-center py-8">
              <Wallet className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-muted-foreground">No transactions yet. You start with 10 credits!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map(tx => {
                const config = getTypeConfig(tx.type);
                const TypeIcon = config.icon;
                return (
                  <div key={tx.id} className="flex items-center justify-between rounded-xl bg-secondary/30 p-3.5">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${config.bg}`}>
                        <TypeIcon className={`h-4 w-4 ${config.color}`} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{getTypeLabel(tx.type)}</p>
                        <p className="text-xs text-muted-foreground">{tx.description || "—"}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-semibold ${config.color}`}>
                        {tx.type === "credit_added" || tx.type === "refund" ? "+" : "-"}{tx.amount}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(tx.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </DashboardLayout>
  );
}
