/**
 * Leaflet map for public pages. Loaded lazily, so Leaflet is only downloaded
 * when someone opens a map.
 *
 * Every item is drawn as a soft ~1 km circle, never a pin: the coordinates are
 * already rounded by the database, and the map should not suggest a precise
 * address. Items in the same grid cell are grouped into one circle.
 */
import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { AttributionControl, Circle, CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Point } from "@/lib/api/public";

export interface MapItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  href: string;
}

interface PublicMapProps {
  items: MapItem[];
  userPoint?: Point | null;
  className?: string;
  /** Zoom used when there is a single point to show. */
  singleZoom?: number;
}

const PLUM = "#493568";
const DUSTY = "#8B78A8";
const INDIA_CENTER: [number, number] = [22.5, 79];

function FitView({ points, userPoint, singleZoom }: { points: [number, number][]; userPoint?: Point | null; singleZoom: number }) {
  const map = useMap();
  useEffect(() => {
    const all = [...points, ...(userPoint ? [[userPoint.lat, userPoint.lng] as [number, number]] : [])];
    if (all.length === 0) {
      map.setView(INDIA_CENTER, 4);
    } else if (all.length === 1) {
      map.setView(all[0], singleZoom);
    } else {
      map.fitBounds(L.latLngBounds(all), { padding: [36, 36], maxZoom: 14 });
    }
  }, [map, points, userPoint, singleZoom]);
  return null;
}

export default function PublicMap({ items, userPoint, className, singleZoom = 13 }: PublicMapProps) {
  const cells = useMemo(() => {
    const grouped = new Map<string, { lat: number; lng: number; items: MapItem[] }>();
    for (const item of items) {
      const key = `${item.lat.toFixed(2)},${item.lng.toFixed(2)}`;
      const cell = grouped.get(key) ?? { lat: item.lat, lng: item.lng, items: [] };
      cell.items.push(item);
      grouped.set(key, cell);
    }
    return [...grouped.values()];
  }, [items]);

  const points = useMemo(() => cells.map((c) => [c.lat, c.lng] as [number, number]), [cells]);

  return (
    <div className={className}>
      <MapContainer
        center={INDIA_CENTER}
        zoom={4}
        scrollWheelZoom={false}
        className="h-full w-full rounded-[20px]"
        attributionControl={false}
      >
        {/* Plain-text prefix: Leaflet's default adds a coloured flag that sits outside the palette. */}
        <AttributionControl position="bottomright" prefix='<a href="https://leafletjs.com" rel="noreferrer noopener">Leaflet</a>' />
        {/* Same OpenStreetMap tiles as before; index.css desaturates them to fit the palette. */}
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <FitView points={points} userPoint={userPoint} singleZoom={singleZoom} />

        {userPoint && (
          <CircleMarker
            center={[userPoint.lat, userPoint.lng]}
            radius={7}
            pathOptions={{ color: "#fff", weight: 3, fillColor: DUSTY, fillOpacity: 1 }}
          >
            <Popup>Your approximate area</Popup>
          </CircleMarker>
        )}

        {cells.map((cell) => (
          <Circle
            key={`${cell.lat},${cell.lng}`}
            center={[cell.lat, cell.lng]}
            radius={550}
            pathOptions={{ color: PLUM, weight: 1.5, fillColor: PLUM, fillOpacity: 0.16 }}
          >
            <Popup>
              <div className="max-h-56 min-w-[180px] space-y-2 overflow-y-auto">
                <p className="text-[11px] uppercase tracking-wide text-mist">Approximate area</p>
                {cell.items.map((item) => (
                  <Link key={item.id} to={item.href} className="block rounded-lg p-1 -m-1 hover:bg-lavender">
                    <span className="block text-sm font-semibold text-ink">{item.title}</span>
                    {item.subtitle && <span className="block text-xs text-mist">{item.subtitle}</span>}
                  </Link>
                ))}
              </div>
            </Popup>
          </Circle>
        ))}
      </MapContainer>
    </div>
  );
}
