import { Children, cloneElement, isValidElement, type MouseEvent, type ReactElement } from "react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import type { GuestIntent } from "@/contexts/GuestActionContext";

interface ProtectedActionProps {
  intent: GuestIntent;
  /** Where to land after signing in. Defaults to the current page. */
  redirectTo?: string;
  children: ReactElement<{ onClick?: (event: MouseEvent<HTMLElement>) => void }>;
}

/**
 * Wraps a button or link. Signed-in members get the normal click; guests get
 * the contextual join dialog instead (and links do not navigate).
 *
 *   <ProtectedAction intent="post" redirectTo="/post-job">
 *     <Button asChild><Link to="/post-job">Post a job</Link></Button>
 *   </ProtectedAction>
 */
export default function ProtectedAction({ intent, redirectTo, children }: ProtectedActionProps) {
  const requireAuth = useRequireAuth();
  const child = Children.only(children);
  if (!isValidElement(child)) return child;

  return cloneElement(child, {
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (!requireAuth(intent, redirectTo)) {
        event.preventDefault();
        return;
      }
      child.props.onClick?.(event);
    },
  });
}
