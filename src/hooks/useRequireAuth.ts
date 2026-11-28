import { useContext } from "react";
import { GuestActionContext } from "@/contexts/GuestActionContext";

/**
 * Gate a participation action behind sign-in.
 *
 *   const requireAuth = useRequireAuth();
 *   const onBid = () => { if (!requireAuth("bid")) return; ...place the bid };
 */
export function useRequireAuth() {
  const context = useContext(GuestActionContext);
  if (!context) throw new Error("useRequireAuth must be used within GuestActionProvider");
  return context.requireAuth;
}
