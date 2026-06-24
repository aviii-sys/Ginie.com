import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Briefcase, Coins, Shield, Activity, BadgeCheck } from "lucide-react";
import AdminOverview from "@/components/admin/AdminOverview";
import AdminUsers from "@/components/admin/AdminUsers";
import AdminJobs from "@/components/admin/AdminJobs";
import AdminCredits from "@/components/admin/AdminCredits";
import AdminLogs from "@/components/admin/AdminLogs";
import AdminVerifications from "@/components/admin/AdminVerifications";

export default function AdminPage() {
  return (
    <DashboardLayout>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-destructive/5 blur-3xl" />
        <div className="absolute -right-32 top-48 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10">
            <Shield className="h-5 w-5 text-destructive" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
            <p className="text-sm text-muted-foreground">Platform management & oversight</p>
          </div>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="glass-card border border-border/50 bg-card/80 p-1">
            <TabsTrigger value="overview" className="gap-1.5 data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Activity className="h-4 w-4" /> Overview
            </TabsTrigger>
            <TabsTrigger value="users" className="gap-1.5 data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Users className="h-4 w-4" /> Users
            </TabsTrigger>
            <TabsTrigger value="jobs" className="gap-1.5 data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Briefcase className="h-4 w-4" /> Jobs
            </TabsTrigger>
            <TabsTrigger value="credits" className="gap-1.5 data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Coins className="h-4 w-4" /> Credits
            </TabsTrigger>
            <TabsTrigger value="logs" className="gap-1.5 data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Shield className="h-4 w-4" /> Logs
            </TabsTrigger>
            <TabsTrigger value="verifications" className="gap-1.5 data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <BadgeCheck className="h-4 w-4" /> Verify
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview"><AdminOverview /></TabsContent>
          <TabsContent value="users"><AdminUsers /></TabsContent>
          <TabsContent value="jobs"><AdminJobs /></TabsContent>
          <TabsContent value="credits"><AdminCredits /></TabsContent>
          <TabsContent value="logs"><AdminLogs /></TabsContent>
          <TabsContent value="verifications"><AdminVerifications /></TabsContent>
        </Tabs>
      </motion.div>
    </DashboardLayout>
  );
}
