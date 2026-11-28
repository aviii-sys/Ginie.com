import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, MapPin, Navigation } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { approximate } from "@/lib/api/public";
import { errorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

const RADII = [5, 10, 20, 50];

export default function HelperLocationSettings() {
  const { user, profile, refreshProfile } = useAuth();

  const [isAvailable, setIsAvailable] = useState(false);
  const [workRadius, setWorkRadius] = useState(10);
  const [hasArea, setHasArea] = useState(false);
  const [busy, setBusy] = useState<"available" | "radius" | "locate" | "clear" | null>(null);

  useEffect(() => {
    if (!profile) return;
    setIsAvailable(profile.is_available ?? false);
    setWorkRadius(profile.work_radius_km ?? 10);
    setHasArea(profile.location_lat != null && profile.location_lng != null);
  }, [profile]);

  const save = async (patch: {
    is_available?: boolean;
    work_radius_km?: number;
    location_lat?: number | null;
    location_lng?: number | null;
  }) => {
    if (!user) return false;
    const { error } = await supabase.from("profiles").update(patch).eq("user_id", user.id);
    if (error) {
      toast.error(errorMessage(error));
      return false;
    }
    await refreshProfile();
    return true;
  };

  const toggleAvailable = async (checked: boolean) => {
    setIsAvailable(checked);
    setBusy("available");
    const ok = await save({ is_available: checked });
    setBusy(null);
    if (!ok) setIsAvailable(!checked);
    else toast.success(checked ? "You're now listed as available to help" : "You're no longer listed as available");
  };

  const chooseRadius = async (km: number) => {
    const previous = workRadius;
    setWorkRadius(km);
    setBusy("radius");
    const ok = await save({ work_radius_km: km });
    setBusy(null);
    if (!ok) setWorkRadius(previous);
  };

  const setArea = () => {
    if (!navigator.geolocation) {
      toast.error("Your browser can't share a location.");
      return;
    }
    setBusy("locate");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        // Rounded to ~1 km on this device, before anything is sent.
        const area = approximate({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        const ok = await save({ location_lat: area.lat, location_lng: area.lng });
        setBusy(null);
        if (ok) {
          setHasArea(true);
          toast.success("Approximate area saved");
        }
      },
      () => {
        setBusy(null);
        toast.error("We couldn't get your location. Please allow location access and try again.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  };

  const clearArea = async () => {
    setBusy("clear");
    const ok = await save({ location_lat: null, location_lng: null });
    setBusy(null);
    if (ok) {
      setHasArea(false);
      toast.success("Location removed");
    }
  };

  return (
    <section className="rounded-[22px] border border-line bg-white p-5 shadow-soft sm:p-7" aria-labelledby="location-heading">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lavender text-plum">
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 id="location-heading" className="text-lg font-semibold">Location and availability</h2>
          <p className="mt-0.5 text-sm text-mist">Choose whether neighbours can find you, and roughly where.</p>
        </div>
      </div>

      <div className="mt-5 space-y-5">
        <div className="flex items-start justify-between gap-4 rounded-2xl bg-canvas p-4">
          <div>
            <Label htmlFor="available-switch" className="text-[15px] font-medium text-ink">
              Available to help
            </Label>
            <p className="mt-0.5 text-sm text-mist">
              {isAvailable
                ? "You're listed in Find Helpers, and your approximate area shows on the map."
                : "Your area is hidden from the map. People can still find your profile through your skills."}
            </p>
          </div>
          <Switch
            id="available-switch"
            checked={isAvailable}
            onCheckedChange={toggleAvailable}
            disabled={busy === "available"}
          />
        </div>

        <div className="space-y-2.5">
          <p className="text-sm font-medium text-ink">Your approximate area</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={setArea} disabled={busy === "locate"}>
              {busy === "locate" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Navigation aria-hidden="true" />}
              {hasArea ? "Update my approximate area" : "Set my approximate area"}
            </Button>
            {hasArea && (
              <Button variant="quiet" onClick={clearArea} disabled={busy === "clear"}>
                Remove my location
              </Button>
            )}
          </div>
          <p className="text-xs leading-relaxed text-mist">
            {hasArea ? "Area saved. " : ""}
            We round your location to about 1 km before saving it. Others only ever see that rounded area, and only while
            you're available. Your exact location is never stored.
          </p>
        </div>

        <div className="space-y-2.5">
          <p id="radius-label" className="text-sm font-medium text-ink">
            I'm happy to help within
          </p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="radius-label">
            {RADII.map((km) => {
              const selected = workRadius === km;
              return (
                <button
                  key={km}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={busy === "radius"}
                  onClick={() => !selected && chooseRadius(km)}
                  className={cn(
                    "h-10 rounded-lg border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
                    selected ? "border-plum bg-plum text-white" : "border-line bg-white text-mist hover:border-lilac hover:text-plum",
                  )}
                >
                  {km} km
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
