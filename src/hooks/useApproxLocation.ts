import { useCallback, useState } from "react";
import { approximate, type Point } from "@/lib/api/public";

type Status = "idle" | "locating" | "ready" | "denied" | "unsupported";

/**
 * The visitor's location, only when they ask for it, and rounded to the same
 * ~1 km grid used everywhere else. It never leaves the browser.
 */
export function useApproxLocation() {
  const [point, setPoint] = useState<Point | null>(null);
  const [status, setStatus] = useState<Status>("idle");

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPoint(approximate({ lat: pos.coords.latitude, lng: pos.coords.longitude }));
        setStatus("ready");
      },
      () => setStatus("denied"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60 * 1000 },
    );
  }, []);

  const clear = useCallback(() => {
    setPoint(null);
    setStatus("idle");
  }, []);

  return { point, status, locate, clear };
}
