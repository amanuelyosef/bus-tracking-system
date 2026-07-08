"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useSocket } from "@/hooks/use-socket";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Wifi, WifiOff, Navigation, Maximize2, MapPin, ZoomIn, ZoomOut } from "lucide-react";

// Suppress default Leaflet marker icon issues inside Next.js/Webpack
if (typeof window !== "undefined") {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  });
}

// ────────────────────────────────────────────────────────────
// Types & Interfaces
// ────────────────────────────────────────────────────────────

export interface LiveMapProps {
  bookingId?: string | null;
  tripId?: string | null;
  className?: string;
  defaultCenter?: [number, number]; // Addis Ababa: [9.0192, 38.7525]
  defaultZoom?: number;
  showStations?: boolean;
  showUserLocation?: boolean;
  routePath?: [number, number][];
}

// Socket.IO event payloads
export interface BusLocationPayload {
  busId: string;
  bookingId?: string;
  tripId?: string;
  lat: number;
  lng: number;
  speed?: number;
  heading?: number;
  nextStop?: string;
  etaMinutes?: number;
}

export interface TripUpdatePayload {
  tripId: string;
  bookingId?: string;
  status: "Pending" | "InTransit" | "Completed" | "Cancelled";
  lat: number;
  lng: number;
  speed?: number;
  heading?: number;
  routePath?: [number, number][];
  eta?: string | number;
}

// ────────────────────────────────────────────────────────────
// Custom SVG Icon Factories (Premium Design)
// ────────────────────────────────────────────────────────────

function createBusIcon(heading = 0, isSelected = false): L.DivIcon {
  const color = "#10b981"; // emerald emerald-500
  const size = isSelected ? 48 : 40;
  
  // Rotating white arrow to indicate direction of travel
  const arrowTransform = `rotate(${heading}, ${size / 2}, ${size / 2})`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <!-- Glowing background pulse -->
    <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 2}" fill="none" stroke="${color}" stroke-width="2" opacity="0.3">
      <animate attributeName="r" from="${size / 4}" to="${size / 2 - 2}" dur="2s" repeatCount="indefinite"/>
      <animate attributeName="opacity" from="0.6" to="0" dur="2s" repeatCount="indefinite"/>
    </circle>
    
    <!-- Outer solid circle -->
    <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.35}" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2"/>
    
    <!-- Inner solid core -->
    <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.22}" fill="${color}"/>
    
    <!-- Bus Icon inside center -->
    <g transform="translate(${size / 2 - 5}, ${size / 2 - 5})">
      <rect x="1" y="1.5" width="8" height="6" rx="1.5" fill="white"/>
      <rect x="2" y="2.5" width="2" height="1.5" fill="${color}"/>
      <rect x="6" y="2.5" width="2" height="1.5" fill="${color}"/>
      <circle cx="3" cy="8.5" r="1" fill="white"/>
      <circle cx="7" cy="8.5" r="1" fill="white"/>
    </g>
    
    <!-- Direction heading arrow overlay -->
    <polygon points="${size / 2 - 4},${size / 2 - 12} ${size / 2 + 4},${size / 2 - 12} ${size / 2},${size / 2 - 18}" 
      fill="white" stroke="${color}" stroke-width="1" transform="${arrowTransform}" />
  </svg>`;

  return L.divIcon({
    html: `<div class="bus-marker-wrapper" style="transition: transform 0.2s cubic-bezier(0.25, 1, 0.5, 1);">${svg}</div>`,
    className: "custom-bus-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function createStationIcon(label: string): L.DivIcon {
  const color = "#8b5cf6"; // violet-500
  const size = 12;
  return L.divIcon({
    html: `<div class="group relative flex items-center justify-center">
      <div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 0 10px ${color}cc;"></div>
      <span class="absolute bottom-4 hidden group-hover:block bg-slate-950 text-white text-[10px] px-2 py-0.5 rounded shadow-md whitespace-nowrap z-50">${label}</span>
    </div>`,
    className: "custom-station-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createUserIcon(): L.DivIcon {
  return L.divIcon({
    html: `<div class="relative flex items-center justify-center">
      <!-- Pulsing radar ring -->
      <div class="absolute w-8 h-8 rounded-full bg-blue-500/30 animate-ping opacity-75"></div>
      <!-- Center blue dot -->
      <div class="w-4 h-4 rounded-full bg-blue-500 border-2 border-white shadow-[0_0_10px_rgba(59,130,246,0.8)]"></div>
    </div>`,
    className: "custom-user-marker",
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

// ────────────────────────────────────────────────────────────
// Component Implementation
// ────────────────────────────────────────────────────────────

export default function LiveMapInner({
  bookingId,
  tripId,
  className = "h-[500px] w-full",
  defaultCenter = [9.0192, 38.7525], // Addis Ababa Center
  defaultZoom = 13,
  showStations = true,
  showUserLocation = true,
  routePath = [],
}: LiveMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  
  // Store bus markers by busId or tripId to update coordinates directly
  const busMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);

  // Component states
  const socket = useSocket();
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [activeBuses, setActiveBuses] = useState<Map<string, BusLocationPayload>>(new Map());
  const [currentCenter, setCurrentCenter] = useState<[number, number]>(defaultCenter);

  // ── Initialize Map Instance ───────────────────────────────────────────────
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Create the Leaflet map instance
    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: defaultZoom,
      zoomControl: false, // Disabling default zoom control to render custom UI buttons
      attributionControl: false,
    });

    // Premium Dark Mode Map Tiles (CartoDB Dark Matter)
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      maxZoom: 20,
    }).addTo(map);

    // Attribution on the bottom right in a custom visual format
    L.control.attribution({
      position: "bottomright",
      prefix: "TransitFlow · Leaflet",
    }).addTo(map);

    mapInstanceRef.current = map;

    // Set up route polyline if initially provided
    if (routePath && routePath.length > 0) {
      const polyline = L.polyline(routePath, {
        color: "#3b82f6", // blue-500
        weight: 4,
        opacity: 0.8,
        dashArray: "8, 6", // dashed route indicator
      }).addTo(map);
      routePolylineRef.current = polyline;
      map.fitBounds(polyline.getBounds(), { padding: [40, 40] });
    }

    // Geolocation for User Location
    if (showUserLocation) {
      map.locate({ setView: false, maxZoom: 16 });
      
      map.on("locationfound", (e) => {
        if (userMarkerRef.current) {
          userMarkerRef.current.setLatLng(e.latlng);
        } else {
          const userMarker = L.marker([e.latlng.lat, e.latlng.lng], {
            icon: createUserIcon(),
          })
            .addTo(map)
            .bindPopup("Your Location");
          userMarkerRef.current = userMarker;
        }
      });
    }

    return () => {
      // Clean up map instance on unmount
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // ── Sync Route Path updates ──────────────────────────────────────────────
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (routePath && routePath.length > 0) {
      // Clear existing polyline
      if (routePolylineRef.current) {
        map.removeLayer(routePolylineRef.current);
      }

      const polyline = L.polyline(routePath, {
        color: "#6366f1", // Indigo route line
        weight: 4,
        opacity: 0.8,
        lineCap: "round",
      }).addTo(map);

      routePolylineRef.current = polyline;
    }
  }, [routePath]);

  // ── Socket.IO Event Listener Setup ─────────────────────────────────────────
  useEffect(() => {
    setIsConnected(socket.connected);

    // Join room if bookingId or tripId is available
    if (bookingId) {
      socket.emit("tracking:join", { bookingId });
    } else if (tripId) {
      socket.emit("tracking:join", { tripId });
    }

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    // Event listener 1: bus:location
    const handleBusLocation = (data: BusLocationPayload) => {
      // Filter updates to specific booking/trip if prop is supplied
      if (bookingId && data.bookingId && data.bookingId !== bookingId) return;
      if (tripId && data.tripId && data.tripId !== tripId) return;

      const map = mapInstanceRef.current;
      if (!map) return;

      const key = data.busId || data.tripId || "default-bus";

      // Update state
      setActiveBuses((prev) => {
        const next = new Map(prev);
        next.set(key, data);
        return next;
      });

      // Update or create marker
      const existingMarker = busMarkersRef.current.get(key);
      if (existingMarker) {
        existingMarker.setLatLng([data.lat, data.lng]);
        existingMarker.setIcon(createBusIcon(data.heading || 0, true));
        existingMarker.setPopupContent(`
          <div class="text-xs p-1 font-sans text-slate-200">
            <p class="font-bold text-emerald-400 mb-0.5">Bus: ${data.busId}</p>
            ${data.speed ? `<p>Speed: ${data.speed} km/h</p>` : ""}
            ${data.nextStop ? `<p>Next: ${data.nextStop}</p>` : ""}
            ${data.etaMinutes ? `<p>ETA: ${data.etaMinutes} mins</p>` : ""}
          </div>
        `);
      } else {
        const newMarker = L.marker([data.lat, data.lng], {
          icon: createBusIcon(data.heading || 0, true),
        })
          .addTo(map)
          .bindPopup(`
            <div class="text-xs p-1 font-sans text-slate-200">
              <p class="font-bold text-emerald-400 mb-0.5">Bus: ${data.busId}</p>
              ${data.speed ? `<p>Speed: ${data.speed} km/h</p>` : ""}
            </div>
          `);
        busMarkersRef.current.set(key, newMarker);
      }
    };

    // Event listener 2: trip:update
    const handleTripUpdate = (data: TripUpdatePayload) => {
      if (bookingId && data.bookingId && data.bookingId !== bookingId) return;
      if (tripId && data.tripId !== tripId) return;

      const map = mapInstanceRef.current;
      if (!map) return;

      const key = data.tripId;

      // Update state of the bus
      setActiveBuses((prev) => {
        const next = new Map(prev);
        const currentData = next.get(key) || { busId: `Bus-${key}`, lat: data.lat, lng: data.lng };
        next.set(key, {
          ...currentData,
          lat: data.lat,
          lng: data.lng,
          speed: data.speed ?? currentData.speed,
          heading: data.heading ?? currentData.heading,
        });
        return next;
      });

      // Update polyline if dynamic route path changes are received
      if (data.routePath && data.routePath.length > 0) {
        if (routePolylineRef.current) {
          map.removeLayer(routePolylineRef.current);
        }
        const polyline = L.polyline(data.routePath, {
          color: "#10b981", // Switch route to emerald when in transit
          weight: 4,
          opacity: 0.8,
        }).addTo(map);
        routePolylineRef.current = polyline;
      }

      // Update or create marker
      const existingMarker = busMarkersRef.current.get(key);
      if (existingMarker) {
        existingMarker.setLatLng([data.lat, data.lng]);
        existingMarker.setIcon(createBusIcon(data.heading || 0, true));
        existingMarker.setPopupContent(`
          <div class="text-xs p-1 font-sans text-slate-200">
            <p class="font-bold text-emerald-400 mb-0.5">Trip status: ${data.status}</p>
            ${data.speed ? `<p>Speed: ${data.speed} km/h</p>` : ""}
            ${data.eta ? `<p>ETA: ${data.eta}</p>` : ""}
          </div>
        `);
      } else {
        const newMarker = L.marker([data.lat, data.lng], {
          icon: createBusIcon(data.heading || 0, true),
        })
          .addTo(map)
          .bindPopup(`
            <div class="text-xs p-1 font-sans text-slate-200">
              <p class="font-bold text-emerald-400 mb-0.5">Trip Status: ${data.status}</p>
            </div>
          `);
        busMarkersRef.current.set(key, newMarker);
      }
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("bus:location", handleBusLocation);
    socket.on("trip:update", handleTripUpdate);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("bus:location", handleBusLocation);
      socket.off("trip:update", handleTripUpdate);
      
      // Leave rooms on cleanup
      if (bookingId) {
        socket.emit("tracking:leave", { bookingId });
      } else if (tripId) {
        socket.emit("tracking:leave", { tripId });
      }

      // Remove markers from map
      busMarkersRef.current.forEach((marker) => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.removeLayer(marker);
        }
      });
      busMarkersRef.current.clear();
    };
  }, [bookingId, tripId, socket]);

  // ── Action: Center view on bus ────────────────────────────────────────────
  const handleRecenter = () => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (busMarkersRef.current.size > 0) {
      // Get the first active bus marker and center map on it
      const firstMarker = Array.from(busMarkersRef.current.values())[0];
      map.setView(firstMarker.getLatLng(), 15, { animate: true });
    } else if (routePolylineRef.current) {
      // Fit to route if no buses are active yet
      map.fitBounds(routePolylineRef.current.getBounds(), { padding: [50, 50], animate: true });
    } else {
      map.setView(defaultCenter, defaultZoom, { animate: true });
    }
  };

  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/80 ${className}`}>
      {/* Leaflet Map Div */}
      <div ref={mapContainerRef} className="h-full w-full" style={{ zIndex: 1 }} />

      {/* Floating Status & Control Overlay */}
      <div className="absolute top-4 left-4 z-[1000] flex flex-col gap-2 max-w-[280px]">
        <Card className="border-slate-800 bg-slate-900/90 backdrop-blur-md p-3 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                isConnected ? "animate-ping bg-emerald-400" : "bg-rose-400"
              }`} />
              <span className={`relative inline-flex rounded-full h-2 w-2 ${
                isConnected ? "bg-emerald-500" : "bg-rose-500"
              }`} />
            </span>
            <span className="text-xs font-semibold text-slate-200">
              {isConnected ? "Live Tracking Connected" : "Connection Lost"}
            </span>
          </div>
          {isConnected ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-rose-400 animate-pulse" />
          )}
        </Card>

        {activeBuses.size > 0 && (
          <Card className="border-slate-800 bg-slate-900/90 backdrop-blur-md p-3 flex flex-col gap-1.5 shadow-lg">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Active Fleet</span>
            <div className="flex flex-col gap-1">
              {Array.from(activeBuses.values()).map((bus) => (
                <div key={bus.busId} className="flex items-center justify-between text-xs py-0.5 border-b border-slate-800/40 last:border-0">
                  <div className="flex items-center gap-1.5">
                    <Navigation className="h-3 w-3 text-emerald-400" style={{ transform: `rotate(${bus.heading || 0}deg)` }} />
                    <span className="font-medium text-slate-200">{bus.busId}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{bus.speed ? `${bus.speed} km/h` : "Stopped"}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      {/* Floating Controls Overlay (Radix-like Button Layout) */}
      <div className="absolute bottom-4 right-4 z-[1000] flex flex-col gap-1.5">
        <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/95 backdrop-blur-md shadow-lg overflow-hidden">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleZoomIn}
            className="h-9 w-9 rounded-none border-b border-slate-800 hover:bg-slate-800/60 text-slate-300 hover:text-white"
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleZoomOut}
            className="h-9 w-9 rounded-none hover:bg-slate-800/60 text-slate-300 hover:text-white"
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleRecenter}
          className="h-9 w-9 rounded-xl border-slate-800 bg-slate-900/95 hover:bg-slate-800/60 backdrop-blur-md text-slate-300 hover:text-white shadow-lg"
          title="Center on active vehicle"
        >
          <MapPin className="h-4 w-4 text-emerald-400" />
        </Button>
      </div>

      {/* Style overrides for Leaflet popups inside our dark UI theme */}
      <style jsx global>{`
        .leaflet-popup-content-wrapper {
          background: rgba(15, 23, 42, 0.95) !important;
          border: 1px solid rgba(51, 65, 85, 0.5) !important;
          backdrop-filter: blur(8px) !important;
          border-radius: 12px !important;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5) !important;
        }
        .leaflet-popup-tip {
          background: rgba(15, 23, 42, 0.95) !important;
          border: 1px solid rgba(51, 65, 85, 0.5) !important;
        }
        .leaflet-popup-close-button {
          color: rgb(148, 163, 184) !important;
        }
        .leaflet-popup-close-button:hover {
          color: rgb(255, 255, 255) !important;
        }
      `}</style>
    </div>
  );
}
