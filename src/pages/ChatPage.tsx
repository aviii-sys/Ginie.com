import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { format, isToday, isYesterday } from "date-fns";
import { ArrowUpRight, CheckCircle2, Clock, ImagePlus, Loader2, Lock, MapPin, MessageCircle, Send, ShieldCheck, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import AppShell from "@/components/ginie/AppShell";
import { EmptyState, ErrorState, PageLoader } from "@/components/ginie/States";
import ChatBubble from "@/components/chat/ChatBubble";
import ChatHeader from "@/components/chat/ChatHeader";
import CategoryArt from "@/components/ginie/CategoryArt";
import { CreditBadge, StatusBadge } from "@/components/ginie/Badges";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { confirmCompletion, markJobDone } from "@/lib/api/actions";
import { fetchProfilesByIds, type PublicProfile } from "@/lib/api/public";
import { errorMessage } from "@/lib/api/errors";
import { uploadChatImage } from "@/lib/storage";
import { categoryLabel, firstName, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

type Message = Database["public"]["Tables"]["messages"]["Row"];
type Job = Database["public"]["Tables"]["jobs"]["Row"];

function dayLabel(value: string): string {
  const date = new Date(value);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEE d MMM");
}

function ChatFrame({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <AppShell footer={false}>
      <div
        className={cn(
          "mx-auto flex h-[calc(100vh-10rem)] w-full max-w-3xl flex-col supports-[height:100dvh]:h-[calc(100dvh-10rem)] sm:px-6 md:h-[calc(100vh-4rem)] md:py-6 md:supports-[height:100dvh]:h-[calc(100dvh-4rem)]",
          aside && "lg:grid lg:max-w-[1120px] lg:grid-cols-[minmax(0,1fr)_300px] lg:grid-rows-[minmax(0,1fr)] lg:gap-6",
        )}
      >
        {children}
        {aside}
      </div>
    </AppShell>
  );
}

/** Job context beside the conversation on wide screens. */
function JobContext({ job, isPoster, otherName }: { job: Job; isPoster: boolean; otherName: string }) {
  return (
    <aside className="hidden min-h-0 flex-col gap-4 overflow-y-auto lg:flex" aria-label="About this job">
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-soft">
        <CategoryArt category={job.category} label={false} className="aspect-[16/10]" />
        <div className="p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-plum">{categoryLabel(job.category)}</p>
          <p className="mt-2 text-[17px] font-semibold leading-snug text-ink">{job.title}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={job.status} />
            <CreditBadge amount={job.credit_reward} size="sm" />
          </div>
          {job.location_text && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-mist">
              <MapPin className="h-3.5 w-3.5 text-dusty" aria-hidden="true" /> {job.location_text}
            </p>
          )}
          <Link
            to={`/job/${job.id}`}
            className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm font-medium text-plum hover:underline"
          >
            View the job <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className="rounded-[22px] border border-line bg-white/70 p-5 text-sm leading-relaxed text-mist">
        <p className="flex items-center gap-2 font-medium text-ink">
          <ShieldCheck className="h-4 w-4 text-plum" aria-hidden="true" /> Good to know
        </p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>Only you and {otherName} can read this chat.</li>
          <li>Share the exact address here, never in the public job.</li>
          <li>
            {isPoster
              ? "Credits stay in escrow until you confirm the work is done."
              : "Credits are released to you when the poster confirms the work is done."}
          </li>
        </ul>
      </div>
    </aside>
  );
}

export default function ChatPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  usePageTitle("Chat");

  const [job, setJob] = useState<Job | null>(null);
  const [other, setOther] = useState<PublicProfile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "private" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [acting, setActing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const appendMessage = useCallback((message: Message) => {
    setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
  }, []);

  // RLS returns the job row only to its poster and chosen helper.
  const loadJob = useCallback(async () => {
    if (!jobId) return null;
    const { data, error } = await supabase.from("jobs").select("*").eq("id", jobId).maybeSingle();
    if (error) throw error;
    setJob(data);
    return data;
  }, [jobId]);

  useEffect(() => {
    if (!jobId || !user) return;
    let active = true;
    setStatus("loading");

    (async () => {
      try {
        const row = await loadJob();
        if (!active) return;
        if (!row || (row.poster_id !== user.id && row.selected_helper_id !== user.id)) {
          setStatus("private");
          return;
        }
        const otherId = row.poster_id === user.id ? row.selected_helper_id : row.poster_id;
        const [{ data: rows, error }, profiles] = await Promise.all([
          supabase.from("messages").select("*").eq("job_id", jobId).order("created_at", { ascending: true }),
          otherId ? fetchProfilesByIds([otherId]) : Promise.resolve({} as Record<string, PublicProfile>),
        ]);
        if (error) throw error;
        if (!active) return;
        setMessages(rows ?? []);
        setOther(otherId ? (profiles[otherId] ?? null) : null);
        setStatus("ready");
      } catch {
        if (active) setStatus("error");
      }
    })();

    return () => {
      active = false;
    };
  }, [jobId, user, loadJob, reloadKey]);

  // Live messages. A message from the other person may come with a status change, so refresh the job too.
  useEffect(() => {
    if (!jobId || status !== "ready") return;
    const channel = supabase
      .channel(`messages-${jobId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `job_id=eq.${jobId}` },
        (payload) => {
          const message = payload.new as Message;
          appendMessage(message);
          if (message.sender_id !== user?.id) loadJob().catch(() => undefined);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [jobId, status, user?.id, appendMessage, loadJob]);

  // Job status (e.g. the poster confirming) isn't broadcast, so check now and then while work is under way.
  useEffect(() => {
    if (job?.status !== "in_progress") return;
    const refresh = () => loadJob().catch(() => undefined);
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [job?.status, loadJob]);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    endRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "end" });
  }, [messages.length]);

  // Grow the composer with its content, up to a limit.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [draft]);

  if (!user || status === "loading") {
    return (
      <ChatFrame>
        <PageLoader label="Loading conversation" />
      </ChatFrame>
    );
  }

  if (status === "private" || !job) {
    return (
      <ChatFrame>
        <div className="px-4 pt-6 sm:px-0">
          <EmptyState
            icon={Lock}
            title="This conversation is private"
            description="Only the person who posted a job and the helper they chose can read its chat."
            action={
              <Button asChild variant="outline">
                <Link to="/jobs">Explore jobs</Link>
              </Button>
            }
          />
        </div>
      </ChatFrame>
    );
  }

  if (status === "error") {
    return (
      <ChatFrame>
        <div className="px-4 pt-6 sm:px-0">
          <ErrorState message="We couldn't load this conversation." onRetry={() => setReloadKey((k) => k + 1)} />
        </div>
      </ChatFrame>
    );
  }

  const isPoster = job.poster_id === user.id;
  const otherName = firstName(other?.full_name ?? (isPoster ? "your helper" : "the poster"));
  const reward = job.credit_reward;
  const rewardLabel = `${reward} ${reward === 1 ? "credit" : "credits"}`;
  const canSend = (job.status === "in_progress" || job.status === "completed") && !!job.selected_helper_id;

  const send = async () => {
    const content = draft.trim();
    if (!content || sending || !canSend) return;
    setSending(true);
    const { data, error } = await supabase
      .from("messages")
      .insert({ job_id: job.id, sender_id: user.id, content })
      .select()
      .single();
    setSending(false);
    if (error) {
      toast.error("Message not sent", { description: errorMessage(error) });
      return;
    }
    setDraft("");
    if (data) appendMessage(data);
    textareaRef.current?.focus();
  };

  const sendImage = async (file: File) => {
    setUploading(true);
    try {
      const path = await uploadChatImage(job.id, user.id, file);
      const { data, error } = await supabase
        .from("messages")
        .insert({ job_id: job.id, sender_id: user.id, content: "📎 Image", image_url: path })
        .select()
        .single();
      if (error) throw error;
      if (data) appendMessage(data);
    } catch (error) {
      toast.error("Photo not sent", { description: errorMessage(error) });
    } finally {
      setUploading(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  };

  const handleMarkDone = async () => {
    setActing(true);
    try {
      await markJobDone(job.id);
      await loadJob();
      toast.success("Marked as done", { description: `${otherName} will be asked to confirm.` });
    } catch (error) {
      toast.error("Couldn't mark the job as done", { description: errorMessage(error) });
    } finally {
      setActing(false);
    }
  };

  const handleConfirm = async () => {
    setActing(true);
    try {
      const paid = await confirmCompletion(job.id);
      await refreshProfile();
      toast.success("Job complete", {
        description: paid > 0 ? `${paid} ${paid === 1 ? "credit" : "credits"} released to ${otherName}.` : "Thanks for confirming.",
      });
      navigate(`/rate/${job.id}`);
    } catch (error) {
      toast.error("Couldn't complete the job", { description: errorMessage(error) });
      setActing(false);
      setConfirmOpen(false);
    }
  };

  return (
    <ChatFrame aside={<JobContext job={job} isPoster={isPoster} otherName={otherName} />}>
      <section
        className="flex h-full min-h-0 flex-col overflow-hidden bg-white sm:rounded-[24px] sm:border sm:border-line sm:shadow-card"
        aria-label={`Conversation about ${job.title}`}
      >
        <ChatHeader job={job} other={other} otherRole={isPoster ? "helper" : "poster"} />

        {/* Where the job stands, and what this person can do next */}
        {job.status === "in_progress" && isPoster && (
          <div
            className={cn(
              "flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:px-5",
              job.helper_marked_done_at ? "bg-[linear-gradient(120deg,#FFFFFF_0%,#EAE3F3_100%)] shadow-[inset_4px_0_0_hsl(var(--plum))]" : "bg-canvas",
            )}
          >
            <p className="flex-1 text-sm leading-relaxed text-ink">
              {job.helper_marked_done_at ? (
                <>
                  <span className="font-medium">{otherName} has marked this job as done.</span>{" "}
                  <span className="text-mist">Check the work, then confirm to release the {rewardLabel} held for it.</span>
                </>
              ) : (
                <span className="text-mist">When the work is done, confirm to release {rewardLabel} to {otherName}.</span>
              )}
            </p>
            <Button
              size="sm"
              variant={job.helper_marked_done_at ? "default" : "outline"}
              onClick={() => setConfirmOpen(true)}
              disabled={acting}
              className="shrink-0"
            >
              <CheckCircle2 /> Confirm &amp; release {rewardLabel}
            </Button>
          </div>
        )}

        {job.status === "in_progress" && !isPoster && (
          <div className="flex flex-col gap-3 border-b border-line bg-canvas px-4 py-3 sm:flex-row sm:items-center sm:px-5">
            {job.helper_marked_done_at ? (
              <p className="flex flex-1 items-center gap-2 text-sm text-mist">
                <Clock className="h-4 w-4 shrink-0 text-dusty" aria-hidden="true" />
                You marked this as done {timeAgo(job.helper_marked_done_at)}. Waiting for {otherName} to confirm.
              </p>
            ) : (
              <>
                <p className="flex-1 text-sm text-mist">
                  Finished? Let {otherName} know so they can confirm and release your {rewardLabel}.
                </p>
                <Button size="sm" variant="outline" onClick={handleMarkDone} disabled={acting} className="shrink-0">
                  {acting ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Mark as done
                </Button>
              </>
            )}
          </div>
        )}

        {job.status === "completed" && (
          <div className="flex flex-col gap-3 border-b border-line bg-[linear-gradient(120deg,#FFFFFF_0%,#EAE3F3_100%)] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
            <p className="flex flex-1 items-center gap-2 text-sm text-plum">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              This job is complete. Thank you for helping each other.
            </p>
            <Button asChild size="sm" variant="outline" className="shrink-0">
              <Link to={`/rate/${job.id}`}>
                <Star /> Rate {otherName}
              </Link>
            </Button>
          </div>
        )}

        {job.status === "cancelled" && (
          <div className="border-b border-line bg-canvas px-4 py-3 text-sm text-mist sm:px-5">
            This job was cancelled, so the conversation is now read-only.
          </div>
        )}

        {/* Messages */}
        <div
          className="min-h-0 flex-1 overflow-y-auto bg-canvas bg-[radial-gradient(circle_at_100%_0%,hsl(var(--lavender))_0%,transparent_45%)] px-3 py-5 sm:px-6"
          role="log"
          aria-live="polite"
          aria-label="Messages"
        >
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white text-plum shadow-soft ring-8 ring-lavender/60">
                <MessageCircle className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="font-serif text-2xl text-ink">Say hello to {otherName}</p>
              <p className="mt-1 max-w-xs text-sm text-mist">
                Agree on a time, and share the exact address here. Only the two of you can see this chat.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((message, i) => {
                const showDay = i === 0 || dayLabel(messages[i - 1].created_at) !== dayLabel(message.created_at);
                return (
                  <div key={message.id}>
                    {showDay && (
                      <div className="my-4 flex justify-center">
                        <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-mist shadow-soft ring-1 ring-line">
                          {dayLabel(message.created_at)}
                        </span>
                      </div>
                    )}
                    <ChatBubble message={message} isMe={message.sender_id === user.id} />
                  </div>
                );
              })}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        {canSend ? (
          <form
            className="flex items-end gap-2 border-t border-line bg-white p-3 sm:px-5 sm:py-4"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <label
              className={cn(
                "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line text-mist transition-colors hover:border-lilac hover:bg-lavender hover:text-plum focus-within:ring-2 focus-within:ring-dusty",
                uploading && "pointer-events-none opacity-60",
              )}
              title="Send a photo"
            >
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
              <span className="sr-only">Send a photo</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={uploading}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void sendImage(file);
                }}
              />
            </label>
            <label htmlFor="chat-draft" className="sr-only">
              Message {otherName}
            </label>
            <textarea
              id="chat-draft"
              ref={textareaRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={2000}
              placeholder={`Message ${otherName}…`}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] border border-input bg-canvas px-4 py-2.5 text-base text-ink placeholder:text-mist hover:border-lilac focus-visible:border-dusty focus-visible:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lilac/50 md:text-sm"
            />
            <Button type="submit" size="icon" className="h-11 w-11 shrink-0 rounded-full" disabled={sending || !draft.trim()} aria-label="Send message">
              {sending ? <Loader2 className="animate-spin" /> : <Send />}
            </Button>
          </form>
        ) : (
          job.status !== "cancelled" && (
            <p className="border-t border-line bg-white px-4 py-3 text-center text-sm text-mist">
              Chat opens once a helper has been chosen.
            </p>
          )
        )}
      </section>

      <AlertDialog open={confirmOpen} onOpenChange={(open) => !acting && setConfirmOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Release {rewardLabel} to {otherName}?</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              Only confirm once the work is done. This pays {otherName} the {rewardLabel} held in escrow for this job and
              marks it complete. It can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={acting}>Not yet</AlertDialogCancel>
            <AlertDialogAction
              disabled={acting}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirm();
              }}
            >
              {acting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm &amp; release
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ChatFrame>
  );
}
