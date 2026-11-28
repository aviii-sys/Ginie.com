import { createContext } from "react";

/** What a guest was trying to do when we asked them to join. */
export type GuestIntent = "post" | "bid" | "chat" | "contact" | "rate" | "generic";

export const GUEST_INTENT_COPY: Record<GuestIntent, { title: string; body: string }> = {
  post: {
    title: "Need a helping hand?",
    body: "Join Ginie to post your request and connect with people nearby.",
  },
  bid: {
    title: "Want to help someone nearby?",
    body: "Create an account to offer your help and earn community credits.",
  },
  chat: {
    title: "You're almost there.",
    body: "Join Ginie to connect and coordinate with your neighbour.",
  },
  contact: {
    title: "Say hello to a neighbour",
    body: "Join Ginie to ask people nearby for help. Conversations stay private between the two of you.",
  },
  rate: {
    title: "Share how it went",
    body: "Sign in to rate the people you've worked with.",
  },
  generic: {
    title: "Join your neighbourhood",
    body: "Create a free account to take part. Browsing stays open to everyone.",
  },
};

export interface GuestActionContextValue {
  /**
   * Returns true when the visitor is signed in. Otherwise opens the join
   * dialog for `intent` and returns false. After signing in, the visitor is
   * sent to `redirectTo` (defaults to the current page).
   */
  requireAuth: (intent: GuestIntent, redirectTo?: string) => boolean;
}

export const GuestActionContext = createContext<GuestActionContextValue | null>(null);
