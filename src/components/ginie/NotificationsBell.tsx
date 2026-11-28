import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BadgeCheck,
  CheckCheck,
  CircleCheck,
  CircleX,
  Flag,
  HandHeart,
  MessageCircle,
  MessageSquareText,
  Star,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { CreditGlyph } from "@/components/ginie/Badges";
import { markNotificationsRead } from "@/lib/api/actions";
import { toGinieError } from "@/lib/api/errors";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

type Notification = Database["public"]["Tables"]["notifications"]["Row"];

const ICONS: Record<string, LucideIcon | typeof CreditGlyph> = {
  new_offer: MessageSquareText,
  offer_accepted: HandHeart,
  offer_declined: CircleX,
  job_marked_done: CircleCheck,
  job_completed: CircleCheck,
  job_cancelled: CircleX,
  new_message: MessageCircle,
  verification_reviewed: BadgeCheck,
  rating_received: Star,
  report_received: Flag,
  credits_granted: CreditGlyph,
};

export default function NotificationsBell({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const key = ["notifications", userId];

  const list = useQuery({
    queryKey: key,
    queryFn: async () => {
      const [recent, unread] = await Promise.all([
        supabase.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
      ]);
      if (recent.error) throw toGinieError(recent.error);
      return { items: (recent.data ?? []) as Notification[], unread: unread.count ?? 0 };
    },
    staleTime: 60_000,
  });

  // Live updates. RLS means only this member's rows are ever delivered.
  useEffect(() => {
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const n = payload.new as Notification;
          queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
          toast(n.title, {
            description: n.body || undefined,
            action: n.link ? { label: "View", onClick: () => navigate(n.link!) } : undefined,
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient, navigate]);

  const unread = list.data?.unread ?? 0;
  const items = list.data?.items ?? [];

  const markAll = async () => {
    try {
      await markNotificationsRead();
      queryClient.invalidateQueries({ queryKey: key });
    } catch {
      /* the badge simply stays; nothing else depends on it */
    }
  };

  const open = async (n: Notification) => {
    if (!n.read_at) {
      void markNotificationsRead([n.id]).then(() => queryClient.invalidateQueries({ queryKey: key }));
    }
    if (n.link) navigate(n.link);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="!h-5 !w-5" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-plum px-1 text-[10px] font-semibold leading-none text-white" aria-hidden="true">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={10} className="w-[min(92vw,400px)] overflow-hidden rounded-[22px] border-line p-0 shadow-raised">
        <div className="flex items-center justify-between border-b border-line bg-[linear-gradient(120deg,#FFFFFF_0%,#F7F5FA_100%)] px-5 py-3.5">
          <div>
            <p className="text-sm font-semibold text-ink">Notifications</p>
            <p className="text-[11px] text-mist">{unread > 0 ? `${unread} unread` : "All caught up"}</p>
          </div>
          {unread > 0 && (
            <Button variant="quiet" size="sm" className="h-8 px-2 text-xs" onClick={markAll}>
              <CheckCheck /> Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-[min(70vh,460px)] overflow-y-auto p-2">
          {list.isLoading ? (
            <div className="space-y-2 p-2" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-lavender/70" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lavender text-plum ring-8 ring-lavender/40">
                <Bell className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm font-medium text-ink">You're all caught up</p>
              <p className="mt-1 text-xs text-mist">Offers, messages and updates on your jobs will appear here.</p>
            </div>
          ) : (
            <ul>
              {items.map((n) => {
                const Icon = ICONS[n.kind] ?? Bell;
                return (
                  <li key={n.id}>
                    <button
                      onClick={() => open(n)}
                      className={cn(
                        "flex w-full gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
                        !n.read_at && "bg-lavender/40 hover:bg-lavender/60",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                          n.read_at ? "bg-white text-dusty ring-1 ring-line" : "bg-plum text-white",
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block text-sm leading-snug text-ink", !n.read_at && "font-semibold")}>{n.title}</span>
                        {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-mist">{n.body}</span>}
                        <span className="mt-1 block text-[11px] text-mist">{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-plum" aria-label="Unread" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
