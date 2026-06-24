import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Database } from "@/integrations/supabase/types";

type Job = Database["public"]["Tables"]["jobs"]["Row"];

interface ChatHeaderProps {
  job: Job;
  completing: boolean;
  onBack: () => void;
  onComplete: () => void;
}

export default function ChatHeader({ job, completing, onBack, onComplete }: ChatHeaderProps) {
  return (
    <div className="glass-card mb-3 flex items-center justify-between rounded-2xl px-4 py-3">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h2 className="font-semibold text-foreground">{job.title}</h2>
          <p className="text-xs text-muted-foreground">
            {job.status === "completed" ? "Completed" : "In Progress"}
          </p>
        </div>
      </div>
      {job.status === "in_progress" && (
        <Button onClick={onComplete} disabled={completing} size="sm" className="gradient-primary-bg text-primary-foreground">
          {completing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
          Mark Complete
        </Button>
      )}
    </div>
  );
}
