import { useSearchParams } from "react-router-dom";
import { Activity, BadgeCheck, Briefcase, Flag, HeartPulse, LayoutGrid, Users, Wallet } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { MemberHero } from "@/components/ginie/member/MemberUi";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AdminOverview from "@/components/admin/AdminOverview";
import AdminUsers from "@/components/admin/AdminUsers";
import AdminJobs from "@/components/admin/AdminJobs";
import AdminVerifications from "@/components/admin/AdminVerifications";
import AdminCredits from "@/components/admin/AdminCredits";
import AdminLogs from "@/components/admin/AdminLogs";
import AdminReports from "@/components/admin/AdminReports";
import AdminHealth from "@/components/admin/AdminHealth";
import { useAdminReports, useAdminVerifications, type AdminTab } from "@/components/admin/adminData";
import { usePageTitle } from "@/hooks/usePageTitle";

const TABS: { value: AdminTab; label: string; icon: typeof Users }[] = [
  { value: "overview", label: "Overview", icon: LayoutGrid },
  { value: "members", label: "Members", icon: Users },
  { value: "jobs", label: "Jobs", icon: Briefcase },
  { value: "verifications", label: "Verifications", icon: BadgeCheck },
  { value: "reports", label: "Reports", icon: Flag },
  { value: "credits", label: "Credits & escrow", icon: Wallet },
  { value: "health", label: "Health", icon: HeartPulse },
  { value: "activity", label: "Activity log", icon: Activity },
];

const isTab = (value: string | null): value is AdminTab => TABS.some((t) => t.value === value);

export default function AdminPage() {
  usePageTitle("Admin");
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab: AdminTab = isTab(requested) ? requested : "overview";
  const { data: verifications } = useAdminVerifications();
  const pending = (verifications ?? []).filter((v) => v.status === "pending").length;
  const { data: reports } = useAdminReports();
  const openReports = (reports ?? []).filter((r) => r.status === "open").length;
  const badges: Partial<Record<AdminTab, { count: number; label: string }>> = {
    verifications: { count: pending, label: "pending" },
    reports: { count: openReports, label: "open" },
  };

  const go = (next: AdminTab) => setParams(next === "overview" ? {} : { tab: next }, { replace: true });

  return (
    <DashboardLayout width="wide">
      <MemberHero
        tone="soft"
        eyebrow="Ginie admin"
        title="Admin"
        description="Look after members, jobs and credits. The database checks every action here and records it in the activity log."
        aside={
          <div className="grid grid-cols-2 gap-3 lg:min-w-[300px]">
            {[
              { tab: "verifications" as const, icon: BadgeCheck, count: pending, label: "Verifications waiting" },
              { tab: "reports" as const, icon: Flag, count: openReports, label: "Open reports" },
            ].map((signal) => (
              <button
                key={signal.tab}
                type="button"
                onClick={() => go(signal.tab)}
                className="rounded-[18px] border border-line bg-white/80 p-4 text-left shadow-soft transition-colors hover:border-lilac focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
              >
                <signal.icon className="h-4 w-4 text-plum" aria-hidden="true" />
                <p className="mt-2 font-serif text-[30px] leading-none tabular-nums text-ink">{signal.count}</p>
                <p className="mt-1.5 text-xs text-mist">{signal.label}</p>
              </button>
            ))}
          </div>
        }
      />

      <Tabs value={tab} onValueChange={(v) => go(v as AdminTab)} className="mt-6">
        <div className="sticky top-16 z-30 -mx-4 overflow-x-auto bg-canvas/90 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-canvas/75 sm:mx-0 sm:px-0">
          <TabsList className="relative h-auto w-max gap-1 rounded-full border border-line bg-white p-1 shadow-soft">
            {TABS.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="gap-2 rounded-full px-3.5 py-2 text-mist hover:text-ink data-[state=active]:bg-plum data-[state=active]:text-white data-[state=active]:shadow-soft"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
                {(badges[value]?.count ?? 0) > 0 && (
                  <span className="rounded-full bg-lavender px-1.5 text-[11px] font-semibold leading-5 text-plum tabular-nums">
                    {badges[value]?.count}
                    <span className="sr-only"> {badges[value]?.label}</span>
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-6"><AdminOverview onNavigate={go} /></TabsContent>
        <TabsContent value="members" className="mt-6"><AdminUsers /></TabsContent>
        <TabsContent value="jobs" className="mt-6"><AdminJobs /></TabsContent>
        <TabsContent value="verifications" className="mt-6"><AdminVerifications /></TabsContent>
        <TabsContent value="reports" className="mt-6"><AdminReports /></TabsContent>
        <TabsContent value="credits" className="mt-6"><AdminCredits /></TabsContent>
        <TabsContent value="health" className="mt-6"><AdminHealth /></TabsContent>
        <TabsContent value="activity" className="mt-6"><AdminLogs /></TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}
