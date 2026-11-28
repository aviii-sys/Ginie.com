import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Gift,
  HandHeart,
  Loader2,
  Lock,
  ReceiptText,
  Sparkles,
  Sun,
  Undo2,
  Unlock,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { CreditGlyph } from "@/components/ginie/Badges";
import { MemberHero, SectionCard } from "@/components/ginie/member/MemberUi";
import { EmptyState, ErrorState } from "@/components/ginie/States";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Database } from "@/integrations/supabase/types";
import { toGinieError, errorMessage } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

type Transaction = Database["public"]["Tables"]["transactions"]["Row"];

const PAGE_SIZE = 30;

/** sign: +1 credits in, -1 credits out. */
const TYPES: Record<string, { label: string; sign: 1 | -1; icon: LucideIcon }> = {
  signup_bonus: { label: "Welcome bonus", sign: 1, icon: Gift },
  daily_bonus: { label: "Daily bonus", sign: 1, icon: Sun },
  credit_added: { label: "Payment received", sign: 1, icon: ArrowDownLeft },
  escrow_hold: { label: "Held for a job", sign: -1, icon: Lock },
  credit_deducted: { label: "Credits used", sign: -1, icon: ArrowUpRight },
  escrow_refund: { label: "Returned from escrow", sign: 1, icon: Undo2 },
  refund: { label: "Refund", sign: 1, icon: Undo2 },
  admin_adjustment: { label: "Added by Ginie", sign: 1, icon: Sparkles },
  escrow_release: { label: "Released from escrow", sign: 1, icon: Unlock },
};

function LedgerRow({ tx }: { tx: Transaction }) {
  const config = TYPES[tx.type];
  const Icon = config?.icon ?? ReceiptText;
  const incoming = config ? config.sign > 0 : true;
  const amountLabel = config ? `${incoming ? "+" : "−"}${tx.amount}` : String(tx.amount);

  return (
    <li className="flex items-center gap-3.5 rounded-2xl px-2 py-3 transition-colors hover:bg-canvas sm:px-3">
      <div
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
          incoming ? "bg-lavender text-plum" : "border border-line bg-white text-mist",
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{config?.label ?? tx.type.replace(/_/g, " ")}</p>
        <p className="truncate text-xs text-mist">
          {tx.job_id ? (
            <Link to={`/job/${tx.job_id}`} className="hover:text-plum hover:underline">
              {tx.description || "View job"}
            </Link>
          ) : (
            tx.description || formatDate(tx.created_at)
          )}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className={cn("font-serif text-lg leading-none tabular-nums", incoming ? "text-plum" : "text-ink")}>
          {amountLabel}
          <span className="sr-only"> credits</span>
        </p>
        <p className="mt-1 text-xs text-mist">
          {formatDate(tx.created_at, "d MMM")} · <span className="tabular-nums">{tx.balance_after}</span> after
        </p>
      </div>
    </li>
  );
}

export default function WalletPage() {
  usePageTitle("Wallet");
  const { profile, user, refreshProfile } = useAuth();

  // Balances change when other people confirm or cancel jobs, so refresh on arrival.
  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const held = useQuery({
    queryKey: ["wallet-held", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("escrow")
        .select("amount")
        .eq("payer_id", user!.id)
        .eq("status", "held");
      if (error) throw toGinieError(error);
      return (data ?? []).reduce((sum, row) => sum + row.amount, 0);
    },
  });

  const ledger = useInfiniteQuery({
    queryKey: ["wallet-ledger", user?.id],
    enabled: !!user,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const from = pageParam * PAGE_SIZE;
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw toGinieError(error);
      return data ?? [];
    },
    getNextPageParam: (last, pages) => (last.length === PAGE_SIZE ? pages.length : undefined),
  });

  const transactions = useMemo(() => ledger.data?.pages.flat() ?? [], [ledger.data]);
  const balance = profile?.credits_balance ?? 0;

  // Group the history by month for easier scanning.
  const months = useMemo(() => {
    const groups: { label: string; rows: Transaction[] }[] = [];
    for (const tx of transactions) {
      const label = formatDate(tx.created_at, "MMMM yyyy");
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.rows.push(tx);
      else groups.push({ label, rows: [tx] });
    }
    return groups;
  }, [transactions]);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl animate-fade-up">
        <MemberHero
          eyebrow="Wallet"
          title={
            <>
              Your <em>credits</em>
            </>
          }
          description="Every credit you earn, hold and receive, in one place."
          actions={
            <>
              <Button asChild size="lg" className="h-11 flex-1 bg-white text-plum hover:bg-lavender sm:flex-none">
                <Link to="/post-job">Ask for help</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-11 flex-1 border-white/30 bg-white/5 text-white hover:border-white/60 hover:bg-white/10 hover:text-white sm:flex-none"
              >
                <Link to="/jobs">Help someone</Link>
              </Button>
            </>
          }
          aside={
            <div className="grid grid-cols-2 gap-3 lg:min-w-[340px]">
              <section className="rounded-[22px] border border-white/15 bg-white/[0.08] p-4 backdrop-blur sm:p-5" aria-label="Available credits">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-lilac">
                  <CreditGlyph className="h-3.5 w-3.5" /> Available
                </p>
                <p className="mt-2 font-serif text-[44px] leading-none tabular-nums text-white sm:text-[52px]">{balance}</p>
                <p className="mt-1.5 text-xs text-white/70">{balance === 1 ? "credit" : "credits"} to use</p>
              </section>
              <section className="rounded-[22px] border border-white/10 bg-white/[0.04] p-4 sm:p-5" aria-label="Credits held in escrow">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-lilac">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" /> In escrow
                </p>
                {held.isLoading ? (
                  <Skeleton className="mt-2 h-11 w-14 bg-white/20" />
                ) : (
                  <p className="mt-2 font-serif text-[44px] leading-none tabular-nums text-white/90 sm:text-[52px]">{held.data ?? 0}</p>
                )}
                <p className="mt-1.5 text-xs text-white/70">held for your jobs</p>
              </section>
            </div>
          }
        />

        <p className="mt-4 px-1 text-sm leading-relaxed text-mist">
          <Lock className="mr-1.5 inline h-3.5 w-3.5 -translate-y-px text-dusty" aria-hidden="true" />
          Credits in escrow are set aside for jobs you've posted. Your helper receives them when you confirm the job is done, or
          they come back to you if you cancel.
        </p>

        <section className="mt-8" aria-labelledby="how-credits">
          <h2 id="how-credits" className="flex items-center gap-2 text-base font-semibold">
            <HandHeart className="h-4 w-4 text-dusty" aria-hidden="true" /> How credits work
          </h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { n: "01", title: "Earn", body: "by helping a neighbour. Credits arrive when they confirm the job is done." },
              { n: "02", title: "Spend", body: "by posting a request. The reward is held safely until you confirm." },
              { n: "03", title: "Not money.", body: "Credits are for exchanging help. They can't be bought, sold or cashed out." },
            ].map((step) => (
              <li key={step.n} className="rounded-[20px] border border-line bg-white p-5 shadow-soft">
                <span className="font-serif text-2xl leading-none text-dusty">{step.n}</span>
                <p className="mt-3 text-sm leading-relaxed text-mist">
                  <span className="font-semibold text-ink">{step.title}</span> {step.body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <SectionCard id="history" title="History" icon={ReceiptText} className="mt-8" bodyClassName="mt-3">
          {ledger.isLoading ? (
            <div className="mt-4 space-y-4" role="status" aria-label="Loading history">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="flex items-center gap-3.5">
                  <Skeleton className="h-11 w-11 rounded-2xl" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-56" />
                  </div>
                  <Skeleton className="h-4 w-10" />
                </div>
              ))}
            </div>
          ) : ledger.isError ? (
            <ErrorState
              className="mt-4 border-0 py-8"
              message={errorMessage(ledger.error)}
              onRetry={() => void ledger.refetch()}
            />
          ) : transactions.length === 0 ? (
            <EmptyState
              className="mt-4"
              icon={ReceiptText}
              title="No activity yet"
              description="When you post a job, help someone, or receive a bonus, it will show up here."
            />
          ) : (
            <>
              {months.map((month) => (
                <div key={month.label} className="mt-4 first:mt-2">
                  <h3 className="sticky top-16 z-[1] -mx-1 bg-white/95 px-1 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-plum backdrop-blur">
                    {month.label}
                  </h3>
                  <ul className="-mx-2 sm:-mx-3">
                    {month.rows.map((tx) => (
                      <LedgerRow key={tx.id} tx={tx} />
                    ))}
                  </ul>
                </div>
              ))}
              {ledger.hasNextPage && (
                <div className="mt-4 flex justify-center">
                  <Button
                    variant="outline"
                    onClick={() => void ledger.fetchNextPage()}
                    disabled={ledger.isFetchingNextPage}
                  >
                    {ledger.isFetchingNextPage && <Loader2 className="animate-spin" aria-hidden="true" />}
                    Show older activity
                  </Button>
                </div>
              )}
            </>
          )}
        </SectionCard>
      </div>
    </DashboardLayout>
  );
}
