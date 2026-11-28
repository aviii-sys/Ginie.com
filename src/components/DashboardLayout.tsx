import type { ReactNode } from "react";
import AppShell from "@/components/ginie/AppShell";
import { cn } from "@/lib/utils";

/**
 * Layout for signed-in pages. Uses the same shell as the public site so the
 * whole product shares one navigation, and keeps the old name so existing
 * pages keep working.
 */
export default function DashboardLayout({
  children,
  width = "default",
}: {
  children: ReactNode;
  width?: "narrow" | "default" | "wide";
}) {
  return (
    <AppShell footer={false}>
      <div
        className={cn(
          "mx-auto w-full px-4 pb-10 pt-4 sm:px-6 sm:pb-14 sm:pt-6",
          width === "narrow" && "max-w-2xl",
          // Matches the header's frame so pages line up with the navigation.
          (width === "default" || width === "wide") && "max-w-[1320px]",
        )}
      >
        {children}
      </div>
    </AppShell>
  );
}
