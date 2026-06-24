import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";

interface AdminLog {
  id: string;
  admin_id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  details: string | null;
  created_at: string;
}

export default function AdminLogs() {
  const [logs, setLogs] = useState<AdminLog[]>([]);

  useEffect(() => {
    supabase
      .from("admin_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => setLogs((data as AdminLog[]) ?? []));
  }, []);

  const actionColor = (action: string) =>
    action.includes("suspend") ? "text-destructive" :
    action.includes("delete") ? "text-destructive" :
    action.includes("refund") ? "text-accent" :
    "text-primary";

  return (
    <div className="glass-card overflow-hidden rounded-xl">
      <Table>
        <TableHeader>
          <TableRow className="border-border/50">
            <TableHead>Time</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Target</TableHead>
            <TableHead>Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.map(log => (
            <TableRow key={log.id} className="border-border/30">
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                {format(new Date(log.created_at), "MMM d, HH:mm")}
              </TableCell>
              <TableCell className={`font-medium ${actionColor(log.action)}`}>
                {log.action.replace(/_/g, " ")}
              </TableCell>
              <TableCell className="text-muted-foreground capitalize">{log.target_type}</TableCell>
              <TableCell className="max-w-[300px] truncate text-sm text-muted-foreground">{log.details}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {logs.length === 0 && (
        <p className="p-8 text-center text-sm text-muted-foreground">No admin actions logged yet</p>
      )}
    </div>
  );
}
