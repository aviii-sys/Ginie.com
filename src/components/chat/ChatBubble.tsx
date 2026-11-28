import { useEffect, useState } from "react";
import { Flag, ImageOff } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import { resolveChatImage } from "@/lib/storage";
import ReportDialog from "@/components/ginie/ReportDialog";
import { cn } from "@/lib/utils";

type Message = Database["public"]["Tables"]["messages"]["Row"];

interface ChatBubbleProps {
  message: Message;
  isMe: boolean;
}

/** Chat images live in a private bucket, so each one is shown through a short-lived signed URL. */
function ChatImage({ value }: { value: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setFailed(false);
    resolveChatImage(value).then((resolved) => {
      if (!active) return;
      if (resolved) setUrl(resolved);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [value]);

  if (failed) {
    return (
      <span className="mb-1.5 flex items-center gap-2 rounded-lg bg-canvas px-3 py-2 text-xs text-mist">
        <ImageOff className="h-4 w-4" aria-hidden="true" /> Image unavailable
      </span>
    );
  }
  if (!url) {
    return <span className="mb-1.5 block h-40 w-56 max-w-full animate-pulse rounded-2xl bg-lavender/70" aria-label="Loading image" />;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="mb-1.5 block">
      <img src={url} alt="Shared photo" loading="lazy" className="max-h-72 w-auto max-w-full rounded-2xl object-cover" />
    </a>
  );
}

export default function ChatBubble({ message, isMe }: ChatBubbleProps) {
  const time = new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const isImageOnly = !!message.image_url && (message.content === "📎 Image" || message.content.trim() === "");
  const excerpt = isImageOnly ? "A shared photo" : message.content.length > 80 ? `${message.content.slice(0, 80)}…` : message.content;

  return (
    <div className={cn("group flex flex-col", isMe ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-[20px] px-4 py-2.5 sm:max-w-[70%]",
          isMe
            ? "rounded-br-md bg-plum bg-[linear-gradient(135deg,#5A4479_0%,#493568_100%)] text-white shadow-soft"
            : "rounded-bl-md border border-line bg-white text-ink shadow-soft",
          isImageOnly && "p-1.5",
        )}
      >
        {message.image_url && <ChatImage value={message.image_url} />}
        {!isImageOnly && <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{message.content}</p>}
      </div>
      <div className="mt-1 flex items-center gap-1 px-1">
        <time dateTime={message.created_at} className="text-[11px] text-mist">
          {time}
        </time>
        {!isMe && (
          <ReportDialog
            targetType="message"
            targetId={message.id}
            targetLabel={excerpt}
            trigger={
              <button
                type="button"
                aria-label="Report this message"
                title="Report this message"
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-md text-mist transition-[opacity,color] hover:text-wine focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
                  // Always reachable on touch; revealed on hover/focus where a pointer can hover.
                  "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100",
                )}
              >
                <Flag className="h-3 w-3" aria-hidden="true" />
              </button>
            }
          />
        )}
      </div>
    </div>
  );
}
