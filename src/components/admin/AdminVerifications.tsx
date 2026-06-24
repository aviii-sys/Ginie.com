import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CheckCircle2, XCircle, Eye, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Verification {
  id: string;
  user_id: string;
  aadhaar_name: string;
  aadhaar_number_masked: string;
  front_image_url: string;
  back_image_url: string;
  status: string;
  created_at: string;
  profile?: { full_name: string; avatar_url: string | null };
}

export default function AdminVerifications() {
  const { user } = useAuth();
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewItem, setViewItem] = useState<Verification | null>(null);
  const [frontUrl, setFrontUrl] = useState("");
  const [backUrl, setBackUrl] = useState("");
  const [acting, setActing] = useState(false);

  const fetchVerifications = async () => {
    const { data } = await supabase.from("verifications").select("*").order("created_at", { ascending: false });

    if (data && data.length > 0) {
      const userIds = data.map(v => v.user_id);
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", userIds);

      const enriched = data.map(v => ({
        ...v,
        profile: profiles?.find(p => p.user_id === v.user_id),
      }));
      setVerifications(enriched);
    } else {
      setVerifications([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchVerifications(); }, []);

  const handleView = async (item: Verification) => {
    setViewItem(item);
    // Get signed URLs for the images
    const { data: frontData } = await supabase.storage.from("aadhaar-docs").createSignedUrl(item.front_image_url, 300);
    const { data: backData } = await supabase.storage.from("aadhaar-docs").createSignedUrl(item.back_image_url, 300);
    setFrontUrl(frontData?.signedUrl ?? "");
    setBackUrl(backData?.signedUrl ?? "");
  };

  const handleAction = async (verificationId: string, userId: string, action: "approved" | "rejected") => {
    setActing(true);
    const { error } = await supabase.from("verifications").update({ status: action }).eq("id", verificationId);

    if (error) {
      toast.error("Failed to update verification");
      setActing(false);
      return;
    }

    await supabase.from("admin_logs").insert({
      admin_id: user!.id,
      action: action === "approved" ? "approve_verification" : "reject_verification",
      target_type: "verification",
      target_id: userId,
      details: `${action === "approved" ? "Approved" : "Rejected"} Aadhaar verification`,
    });

    toast.success(action === "approved" ? "Verification approved" : "Verification rejected");
    setViewItem(null);
    setActing(false);
    fetchVerifications();
  };

  const statusBadge = (status: string) => {
    const styles = {
      pending: "bg-accent/10 text-accent",
      approved: "bg-primary/10 text-primary",
      rejected: "bg-destructive/10 text-destructive",
    };
    return (
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[status as keyof typeof styles] ?? "bg-secondary text-muted-foreground"}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      <div className="glass-card overflow-hidden rounded-xl">
        <Table>
          <TableHeader>
            <TableRow className="border-border/50">
              <TableHead>Helper</TableHead>
              <TableHead>Aadhaar Name</TableHead>
              <TableHead>Masked Number</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {verifications.map(v => (
              <TableRow key={v.id} className="border-border/30">
                <TableCell className="font-medium text-foreground">
                  <div className="flex items-center gap-2">
                    {v.profile?.avatar_url ? (
                      <img src={v.profile.avatar_url} className="h-7 w-7 rounded-full object-cover" alt="" />
                    ) : (
                      <div className="h-7 w-7 rounded-full bg-secondary" />
                    )}
                    {v.profile?.full_name || "Unknown"}
                  </div>
                </TableCell>
                <TableCell>{v.aadhaar_name}</TableCell>
                <TableCell className="font-mono text-xs">{v.aadhaar_number_masked}</TableCell>
                <TableCell>{statusBadge(v.status)}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(v.created_at).toLocaleDateString()}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => handleView(v)}>
                    <Eye className="mr-1 h-4 w-4" /> Review
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {verifications.length === 0 && (
          <p className="p-8 text-center text-sm text-muted-foreground">No verification requests</p>
        )}
      </div>

      {/* Review Dialog */}
      <Dialog open={!!viewItem} onOpenChange={() => setViewItem(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Review Verification</DialogTitle>
          </DialogHeader>

          {viewItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Helper</p>
                  <p className="font-medium text-foreground">{viewItem.profile?.full_name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Aadhaar Name</p>
                  <p className="font-medium text-foreground">{viewItem.aadhaar_name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Masked Number</p>
                  <p className="font-mono font-medium text-foreground">{viewItem.aadhaar_number_masked}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  {statusBadge(viewItem.status)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Front</p>
                  {frontUrl ? (
                    <img src={frontUrl} alt="Aadhaar Front" className="w-full rounded-lg border border-border" />
                  ) : (
                    <div className="h-32 rounded-lg bg-secondary flex items-center justify-center text-xs text-muted-foreground">Loading...</div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Back</p>
                  {backUrl ? (
                    <img src={backUrl} alt="Aadhaar Back" className="w-full rounded-lg border border-border" />
                  ) : (
                    <div className="h-32 rounded-lg bg-secondary flex items-center justify-center text-xs text-muted-foreground">Loading...</div>
                  )}
                </div>
              </div>

              {viewItem.status === "pending" && (
                <div className="flex gap-3 pt-2">
                  <Button onClick={() => handleAction(viewItem.id, viewItem.user_id, "approved")} disabled={acting} className="flex-1 gradient-primary-bg text-primary-foreground">
                    <CheckCircle2 className="mr-1 h-4 w-4" /> Approve
                  </Button>
                  <Button onClick={() => handleAction(viewItem.id, viewItem.user_id, "rejected")} disabled={acting} variant="destructive" className="flex-1">
                    <XCircle className="mr-1 h-4 w-4" /> Reject
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
