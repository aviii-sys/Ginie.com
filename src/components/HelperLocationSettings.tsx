import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { MapPin, Navigation, Loader2, Radio } from "lucide-react";

export default function HelperLocationSettings() {
  const { user, refreshProfile } = useAuth();
  const { toast } = useToast();

  const [isAvailable, setIsAvailable] = useState(false);
  const [workRadius, setWorkRadius] = useState(10);
  const [hasLocation, setHasLocation] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("is_available, work_radius_km, location_lat, location_lng").eq("user_id", user.id).single()
      .then(({ data }) => {
        if (data) {
          setIsAvailable(data.is_available ?? false);
          setWorkRadius(data.work_radius_km ?? 10);
          setHasLocation(data.location_lat != null && data.location_lng != null);
        }
      });
  }, [user]);

  const handleUpdateLocation = () => {
    if (!user) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { error } = await supabase.from("profiles").update({
          location_lat: pos.coords.latitude,
          location_lng: pos.coords.longitude,
        }).eq("user_id", user.id);

        setLocating(false);
        if (error) {
          toast({ title: "Error", description: error.message, variant: "destructive" });
        } else {
          setHasLocation(true);
          toast({ title: "Location updated!" });
          await refreshProfile();
        }
      },
      () => {
        setLocating(false);
        toast({ title: "Location denied", description: "Please allow location access.", variant: "destructive" });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleAvailability = async (checked: boolean) => {
    if (!user) return;
    setIsAvailable(checked);
    const { error } = await supabase.from("profiles").update({ is_available: checked }).eq("user_id", user.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setIsAvailable(!checked);
    } else {
      toast({ title: checked ? "You're now visible on the map!" : "You're hidden from the map" });
    }
  };

  const handleSaveRadius = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ work_radius_km: workRadius }).eq("user_id", user.id);
    setSaving(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Work radius saved!" });
    }
  };

  return (
    <div className="glass-card rounded-xl p-6 space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
          <MapPin className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-foreground">Location & Availability</h2>
          <p className="text-xs text-muted-foreground">Control how users find you on the map</p>
        </div>
      </div>

      {/* Availability toggle */}
      <div className="flex items-center justify-between rounded-lg bg-secondary/50 p-4">
        <div className="flex items-center gap-3">
          <Radio className={`h-5 w-5 ${isAvailable ? "text-primary" : "text-muted-foreground"}`} />
          <div>
            <p className="font-medium text-foreground">Available For Work</p>
            <p className="text-xs text-muted-foreground">{isAvailable ? "You appear on the map to nearby users" : "You're hidden from the map"}</p>
          </div>
        </div>
        <Switch checked={isAvailable} onCheckedChange={handleToggleAvailability} />
      </div>

      {/* Location */}
      <div className="space-y-2">
        <Label className="flex items-center gap-2"><Navigation className="h-4 w-4 text-muted-foreground" /> Your Location</Label>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handleUpdateLocation} disabled={locating}>
            {locating ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Navigation className="mr-1 h-4 w-4" />}
            {hasLocation ? "Update Location" : "Set Location"}
          </Button>
          {hasLocation && (
            <span className="text-xs text-primary font-medium">✓ Location set</span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Your exact coordinates are never shown publicly, only your approximate distance from job posters.</p>
      </div>

      {/* Work radius */}
      <div className="space-y-2">
        <Label>Accept jobs within</Label>
        <div className="flex gap-2">
          {[10, 20, 50].map(km => (
            <button
              key={km}
              onClick={() => setWorkRadius(km)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition-all ${
                workRadius === km
                  ? "border-primary bg-primary/5 text-primary shadow-sm"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40"
              }`}
            >
              {km} km
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={handleSaveRadius} disabled={saving} className="mt-2">
          {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
          Save Radius
        </Button>
      </div>
    </div>
  );
}
