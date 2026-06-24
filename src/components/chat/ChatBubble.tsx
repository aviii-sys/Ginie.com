import type { Database } from "@/integrations/supabase/types";
import { motion } from "framer-motion";

type Message = Database["public"]["Tables"]["messages"]["Row"];

interface ChatBubbleProps {
  message: Message;
  isMe: boolean;
}

export default function ChatBubble({ message, isMe }: ChatBubbleProps) {
  const initials = isMe ? "You" : "H";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}
    >
      {/* Avatar */}
      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
        isMe ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
      }`}>
        {initials}
      </div>

      {/* Bubble */}
      <div className={`max-w-[70%] rounded-2xl px-4 py-2.5 ${
        isMe
          ? "rounded-br-md bg-primary text-primary-foreground"
          : "rounded-bl-md bg-secondary text-foreground"
      }`}>
        {message.image_url && (
          <img src={message.image_url} alt="" className="mb-2 max-h-48 rounded-lg" />
        )}
        <p className="text-sm leading-relaxed">{message.content}</p>
        <p className={`mt-1 text-[10px] ${isMe ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
          {new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </motion.div>
  );
}
