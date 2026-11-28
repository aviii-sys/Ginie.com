import { useEffect } from "react";

const BRAND = "Ginie";

/** Sets the browser tab title: "<title> · Ginie", or the brand line on the home page. */
export function usePageTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · ${BRAND}` : `${BRAND} — Good neighbours make life easier`;
  }, [title]);
}
