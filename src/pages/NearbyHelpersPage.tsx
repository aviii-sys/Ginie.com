import { useEffect, useState, useMemo, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { MapPin, Star, Briefcase, Navigation, Loader2, Filter, BadgeCheck, Wifi, SlidersHorizontal } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { getDistanceKm, getDistanceLabel } from "@/lib/distance";
import { fetchVerifiedStatuses } from "@/hooks/useVerificationStatus";
import VerifiedBadge from "@/components/VerifiedBadge";
import { Link } from "react-router-dom";
import type { Database } from "@/integrations/supabase/types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

interface HelperWithDistance extends Profile {
  distance: number;
  isVerified: boolean;
  location_lat: number;
  location_lng: number;
}

// Fix default Leaflet marker icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const userIcon = new L.Icon({
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  className: "user-marker-icon",
});

function createHelperIcon(priority: "high" | "medium" | "low") {
  const colors = { high: "#6C3AED", medium: "#F59E0B", low: "#9CA3AF" };
  return L.divIcon({
    html: `<div style="background:${colors[priority]};width:32px;height:32px;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="white" stroke="white" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
    </div>`,
    className: "",
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], 13); }, [lat, lng, map]);
  return null;
}

export default function NearbyHelpersPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [helpers, setHelpers] = useState<HelperWithDistance[]>([]);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);

  // Filters
  const [maxDistance, setMaxDistance] = useState(30);
  const [minRating, setMinRating] = useState(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const getUserLocation = useCallback(() => {
    setLocating(true);
    if (!navigator.geolocation) {
      toast({ title: "Geolocation not supported", variant: "destructive" });
      setLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLat(pos.coords.latitude);
        setUserLng(pos.coords.longitude);
        setLocating(false);
      },
      (err) => {
        toast({ title: "Location access denied", description: "Please allow location access to find nearby helpers.", variant: "destructive" });
        setLocating(false);
        // Default to a central location (New Delhi)
        setUserLat(28.6139);
        setUserLng(77.209);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [toast]);

  useEffect(() => { getUserLocation(); }, [getUserLocation]);

  useEffect(() => {
    if (userLat === null || userLng === null) return;
    fetchHelpers();
  }, [userLat, userLng]);

  const fetchHelpers = async () => {
    setLoading(true);
    // Fetch available helpers with location
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .eq("is_available", true)
      .eq("is_deleted", false)
      .not("location_lat", "is", null)
      .not("location_lng", "is", null);

    if (!profiles || profiles.length === 0) {
      setHelpers([]);
      setLoading(false);
      return;
    }

    // Get verification statuses
    const userIds = profiles.map(p => p.user_id);
    const verifiedMap = await fetchVerifiedStatuses(userIds);

    // Calculate distances and filter out self
    const withDistance: HelperWithDistance[] = profiles
      .filter(p => p.user_id !== user?.id && p.location_lat != null && p.location_lng != null)
      .map(p => ({
        ...p,
        location_lat: p.location_lat!,
        location_lng: p.location_lng!,
        distance: getDistanceKm(userLat!, userLng!, p.location_lat!, p.location_lng!),
        isVerified: !!verifiedMap[p.user_id],
      }));

    setHelpers(withDistance);
    setLoading(false);
  };

  // Priority sorting: distance → rating → verified → completed jobs
  const sortedHelpers = useMemo(() => {
    let filtered = helpers
      .filter(h => h.distance <= maxDistance)
      .filter(h => Number(h.rating) >= minRating)
      .filter(h => !verifiedOnly || h.isVerified);

    return filtered.sort((a, b) => {
      // Distance priority bands
      const bandA = a.distance <= 10 ? 0 : a.distance <= 30 ? 1 : 2;
      const bandB = b.distance <= 10 ? 0 : b.distance <= 30 ? 1 : 2;
      if (bandA !== bandB) return bandA - bandB;
      // Then by rating
      if (Number(b.rating) !== Number(a.rating)) return Number(b.rating) - Number(a.rating);
      // Then verified first
      if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
      // Then completed jobs
      return b.completed_jobs - a.completed_jobs;
    });
  }, [helpers, maxDistance, minRating, verifiedOnly]);

  const getPriority = (distance: number): "high" | "medium" | "low" => {
    if (distance <= 10) return "high";
    if (distance <= 30) return "medium";
    return "low";
  };

  return (
    <DashboardLayout>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        {/* Hero */}
        <div className="relative mb-6 overflow-hidden rounded-2xl shadow-md">
          <div className="h-36 w-full overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1524661135-423995f22d0b?w=1000&h=300&fit=crop&q=80"
              alt="Map"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-primary/80 via-primary/40 to-transparent" />
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-5 flex items-end justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">Find Helpers Near You</h1>
              <p className="text-sm text-white/80">Discover available helpers on the map</p>
            </div>
            <Button onClick={getUserLocation} disabled={locating} className="bg-white text-primary hover:bg-white/90 shadow-sm font-semibold">
              {locating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Navigation className="mr-2 h-4 w-4" />}
              My Location
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-4">
          <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} className="gap-1.5">
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </Button>
          {showFilters && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-3 glass-card rounded-xl p-4 flex flex-wrap gap-4 items-end">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Max Distance (km)</label>
                <Input type="number" min={1} max={100} value={maxDistance} onChange={e => setMaxDistance(Number(e.target.value))} className="w-24" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Min Rating</label>
                <Input type="number" min={0} max={5} step={0.5} value={minRating} onChange={e => setMinRating(Number(e.target.value))} className="w-24" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)} className="rounded border-input" />
                <span className="text-sm text-foreground flex items-center gap-1"><BadgeCheck className="h-3.5 w-3.5 text-primary" /> Verified only</span>
              </label>
            </motion.div>
          )}
        </div>

        {/* Map + List grid */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Map */}
          <div className="lg:col-span-2 overflow-hidden rounded-2xl border border-border shadow-md" style={{ height: 500 }}>
            {userLat !== null && userLng !== null ? (
              <MapContainer center={[userLat, userLng]} zoom={13} style={{ height: "100%", width: "100%" }} className="z-0">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <RecenterMap lat={userLat} lng={userLng} />

                {/* User marker */}
                <Marker position={[userLat, userLng]} icon={userIcon}>
                  <Popup>
                    <div className="text-center font-medium">📍 You are here</div>
                  </Popup>
                </Marker>

                {/* Radius circles */}
                <Circle center={[userLat, userLng]} radius={10000} pathOptions={{ color: "hsl(245, 80%, 62%)", fillOpacity: 0.05, weight: 1 }} />
                <Circle center={[userLat, userLng]} radius={30000} pathOptions={{ color: "hsl(42, 90%, 55%)", fillOpacity: 0.02, weight: 1, dashArray: "5,10" }} />

                {/* Helper markers */}
                {sortedHelpers.map(helper => (
                  <Marker
                    key={helper.id}
                    position={[helper.location_lat, helper.location_lng]}
                    icon={createHelperIcon(getPriority(helper.distance))}
                  >
                    <Popup>
                      <div className="min-w-[180px]">
                        <div className="flex items-center gap-2 mb-2">
                          {helper.avatar_url ? (
                            <img src={helper.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center text-sm font-bold text-gray-500">
                              {helper.full_name?.[0]?.toUpperCase() || "?"}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1 font-semibold text-sm">
                              {helper.full_name}
                              {helper.isVerified && <BadgeCheck className="h-3.5 w-3.5 text-blue-600 fill-blue-600" />}
                            </div>
                            <div className="text-xs text-gray-500">{getDistanceLabel(helper.distance)} away</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-gray-600 mb-2">
                          <span className="flex items-center gap-0.5"><Star className="h-3 w-3 text-yellow-500" /> {Number(helper.rating).toFixed(1)}</span>
                          <span className="flex items-center gap-0.5"><Briefcase className="h-3 w-3" /> {helper.completed_jobs} jobs</span>
                        </div>
                        {helper.skills && helper.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            {helper.skills.slice(0, 3).map(s => (
                              <span key={s} className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] text-blue-700">{s}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            ) : (
              <div className="flex h-full items-center justify-center bg-secondary">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            )}
          </div>

          {/* Helper list */}
          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            <p className="text-sm font-medium text-muted-foreground">{sortedHelpers.length} helper{sortedHelpers.length !== 1 ? "s" : ""} found</p>
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : sortedHelpers.length === 0 ? (
              <div className="glass-card rounded-xl p-6 text-center">
                <MapPin className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No available helpers found nearby. Try increasing the distance filter.</p>
              </div>
            ) : (
              sortedHelpers.map((helper, i) => {
                const priority = getPriority(helper.distance);
                return (
                  <motion.div
                    key={helper.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="glass-card card-hover rounded-xl p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative shrink-0">
                        <div className="h-12 w-12 overflow-hidden rounded-full bg-secondary">
                          {helper.avatar_url ? (
                            <img src={helper.avatar_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-lg font-bold text-muted-foreground">
                              {helper.full_name?.[0]?.toUpperCase() || "?"}
                            </div>
                          )}
                        </div>
                        {/* Priority dot */}
                        <div className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card ${
                          priority === "high" ? "bg-primary" : priority === "medium" ? "bg-accent" : "bg-muted-foreground"
                        }`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-foreground truncate">{helper.full_name}</p>
                          {helper.isVerified && <VerifiedBadge size="sm" />}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                          <span className="flex items-center gap-0.5"><MapPin className="h-3 w-3" /> {getDistanceLabel(helper.distance)}</span>
                          <span className="flex items-center gap-0.5"><Star className="h-3 w-3 text-accent" /> {Number(helper.rating).toFixed(1)}</span>
                          <span className="flex items-center gap-0.5"><Briefcase className="h-3 w-3" /> {helper.completed_jobs}</span>
                        </div>
                        {helper.skills && helper.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {helper.skills.slice(0, 3).map(s => (
                              <span key={s} className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground">{s}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>

        {/* Distance legend */}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-primary" /> 0–10 km (high priority)</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-accent" /> 10–30 km (medium)</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-muted-foreground" /> 30+ km (online only)</span>
        </div>
      </motion.div>
    </DashboardLayout>
  );
}
