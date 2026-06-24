import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Send, ImagePlus, Loader2 } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import ChatBubble from "@/components/chat/ChatBubble";
import ChatHeader from "@/components/chat/ChatHeader";

type Message = Database["public"]["Tables"]["messages"]["Row"];
type Job = Database["public"]["Tables"]["jobs"]["Row"];

export default function ChatPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [job, setJob] = useState<Job | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!jobId) return;
    fetchData();
    const channel = supabase
      .channel(`messages-${jobId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `job_id=eq.${jobId}` },
        (payload) => setMessages(prev => [...prev, payload.new as Message]))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [jobId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const fetchData = async () => {
    const { data: jobData } = await supabase.from("jobs").select("*").eq("id", jobId!).single();
    setJob(jobData);
    const { data: msgData } = await supabase.from("messages").select("*").eq("job_id", jobId!).order("created_at", { ascending: true });
    setMessages(msgData ?? []);
    setLoading(false);
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !user || !jobId) return;
    setSending(true);
    await supabase.from("messages").insert({ job_id: jobId, sender_id: user.id, content: newMessage.trim() });
    setNewMessage("");
    setSending(false);
  };

  const handleImageSend = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !jobId) return;
    const ext = file.name.split(".").pop();
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("job-images").upload(path, file);
    if (error) return;
    const { data: { publicUrl } } = supabase.storage.from("job-images").getPublicUrl(path);
    await supabase.from("messages").insert({ job_id: jobId, sender_id: user.id, content: "📎 Image", image_url: publicUrl });
  };

  const handleComplete = async () => {
    if (!jobId) return;
    setCompleting(true);
    const { error } = await supabase.rpc("complete_job", { _job_id: jobId });
    setCompleting(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Job completed!", description: "Credits released. Please rate each other." });
      navigate(`/rate/${jobId}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  if (loading) {
    return <DashboardLayout><div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div></DashboardLayout>;
  }

  const isParticipant = user && job && (user.id === job.poster_id || user.id === job.selected_helper_id);

  if (!job || !isParticipant) {
    return (
      <DashboardLayout>
        <div className="glass-card rounded-xl p-12 text-center">
          <p className="text-muted-foreground">You don't have access to this chat.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto flex max-w-3xl flex-col" style={{ height: "calc(100vh - 10rem)" }}>
        <ChatHeader job={job} completing={completing} onBack={() => navigate(`/job/${job.id}`)} onComplete={handleComplete} />

        {/* Messages area */}
        <div className="relative flex-1 overflow-y-auto rounded-2xl bg-secondary/20">
          <div className="relative space-y-1 p-4">
            {messages.length === 0 && (
              <div className="flex h-48 items-center justify-center">
                <p className="text-sm text-muted-foreground">No messages yet. Say hello!</p>
              </div>
            )}
            {messages.map(msg => (
              <ChatBubble key={msg.id} message={msg} isMe={msg.sender_id === user?.id} />
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        {job.status === "in_progress" && (
          <div className="mt-3 flex gap-2">
            <label className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-secondary text-muted-foreground hover:text-foreground transition-colors">
              <ImagePlus className="h-5 w-5" />
              <input type="file" accept="image/*" onChange={handleImageSend} className="hidden" />
            </label>
            <Input
              value={newMessage} onChange={e => setNewMessage(e.target.value)} onKeyDown={handleKeyDown}
              placeholder="Type a message..." className="flex-1 rounded-xl"
            />
            <Button onClick={handleSend} disabled={sending || !newMessage.trim()} size="icon"
              className="shrink-0 rounded-xl gradient-primary-bg text-primary-foreground">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
