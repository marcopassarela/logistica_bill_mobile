"use client";

import { useEffect, useMemo, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const DefaultIcon = L.icon({ iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png", iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png", shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png", iconSize: [25, 41], iconAnchor: [12, 41] });
L.Marker.prototype.options.icon = DefaultIcon;

function makeNumberedIcon(n: number, color = "#2563eb") {
  return L.divIcon({ className: "", html: `<div style="background:${color};color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${n}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
}

/** Ícone clássico de caminhão (emoji). */
function makeTruckIcon(heading?: number | null) {
  const rotation = Number.isFinite(heading) ? `transform:rotate(${heading}deg);` : "";
  return L.divIcon({ className: "", html: `<div style="${rotation}background:#111827;color:#fff;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);transition:transform .35s ease">🚚</div>`, iconSize: [38, 38], iconAnchor: [19, 19] });
}

/**
 * Seta estilo Waze: chevron azul com borda branca, rotaciona com o heading do GPS.
 * Usada apenas na aba Rotas.
 */
function makeWazeArrowIcon(heading?: number | null) {
  const rotation = Number.isFinite(heading as number) ? Number(heading) : 0;
  const svg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1" stdDeviation="1.5" flood-color="#000" flood-opacity="0.45"/></filter></defs><g transform="rotate(${rotation} 22 22)" filter="url(#s)"><path d="M22 4 L36 34 L22 28 L8 34 Z" fill="#33ccff" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/><circle cx="22" cy="24" r="3.2" fill="#0b3a4a"/></g></svg>`
  );
  return L.divIcon({
    className: "",
    html: `<div style="width:44px;height:44px;background:url('data:image/svg+xml,${svg}') center/contain no-repeat;transition:transform .25s ease"></div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

export type MapPoint = { key?: string; lat: number; lng: number; label?: string; ordem?: number; concluido?: boolean; status?: string };
export type MapVehicle = { key: string; lat: number; lng: number; label: string; subtitle?: string; online?: boolean; speedKmh?: number | null; heading?: number | null; street?: string | null };

function FitBounds({ points, geometry, vehicles }: { points: MapPoint[]; geometry: [number, number][]; vehicles: MapVehicle[] }) {
  const map = useMap();
  const signature = (geometry.length ? geometry : points.map((p) => [p.lat, p.lng] as [number, number])).concat(vehicles.map((v) => [v.lat, v.lng] as [number, number])).map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join(";");
  useEffect(() => {
    const coords: [number, number][] = geometry.length ? geometry : points.map((p) => [p.lat, p.lng] as [number, number]);
    const all = [...coords, ...vehicles.map((v) => [v.lat, v.lng] as [number, number])];
    if (!all.length) return;
    if (all.length === 1) { map.flyTo(all[0], 14, { animate: true, duration: 0.8 }); return; }
    map.flyToBounds(L.latLngBounds(all.map((c) => L.latLng(c[0], c[1]))), { padding: [40, 40], animate: true, duration: 0.8 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);
  return null;
}

function NavigationFollow({
  vehicles,
  followVehicleKey,
  followZoom,
  focusToken,
  invalidateToken,
}: {
  vehicles: MapVehicle[];
  followVehicleKey?: string;
  followZoom?: number;
  focusToken?: number;
  invalidateToken?: number;
}) {
  const map = useMap();
  const lastFocus = useRef<number | undefined>(undefined);
  const lastPosition = useRef<string | null>(null);

  const vehicle = vehicles.find((item) => item.key === followVehicleKey);

  useEffect(() => {
    map.invalidateSize({ pan: false });
  }, [map, invalidateToken]);

  useEffect(() => {
    if (!vehicle) return;

    const center: [number, number] = [vehicle.lat, vehicle.lng];
    const positionKey = `${vehicle.lat.toFixed(6)},${vehicle.lng.toFixed(6)}`;
    const shouldFocus = lastFocus.current !== focusToken;

    if (shouldFocus) {
      map.flyTo(center, followZoom ?? 16, {
        animate: true,
        duration: 0.7,
      });
      lastFocus.current = focusToken;
    } else if (lastPosition.current !== positionKey) {
      map.panTo(center, {
        animate: true,
        duration: 0.35,
      });
    }

    lastPosition.current = positionKey;
  }, [map, vehicle?.lat, vehicle?.lng, vehicle?.key, focusToken, followZoom]);

  return null;
}

function MapClickHandler({ enabled, onMapClick }: { enabled: boolean; onMapClick?: (lat: number, lng: number) => void }) {
  useMapEvents({ click(event) { if (enabled && onMapClick) onMapClick(event.latlng.lat, event.latlng.lng); } });
  return null;
}

type Props = {
  points?: MapPoint[];
  favoritePoints?: MapPoint[];
  vehicles?: MapVehicle[];
  routeGeometry?: [number, number][];
  navigationMode?: boolean;
  followVehicleKey?: string;
  followZoom?: number;
  focusToken?: number;
  invalidateToken?: number;
  fitKey?: string;
  height?: string;
  editable?: boolean;
  /** "waze" = seta azul estilo Waze (aba Rotas); "truck" = emoji caminhão (padrão). */
  vehicleIconStyle?: "truck" | "waze";
  onPointDrag?: (key: string, lat: number, lng: number) => void;
  onMapClick?: (lat: number, lng: number) => void;
  onPointClick?: (point: MapPoint) => void;
  onVehicleClick?: (vehicle: MapVehicle) => void;
};

export default function MapView({
  points = [],
  favoritePoints = [],
  vehicles = [],
  routeGeometry = [],
  navigationMode = false,
  followVehicleKey,
  followZoom,
  focusToken,
  invalidateToken,
  height = "100%",
  editable = false,
  vehicleIconStyle = "truck",
  onPointDrag,
  onMapClick,
  onPointClick,
  onVehicleClick,
}: Props) {
  const center: [number, number] = useMemo(() => points.length ? [points[0].lat, points[0].lng] : vehicles.length ? [vehicles[0].lat, vehicles[0].lng] : [-15.78, -47.93], [points, vehicles]);
  const vehicleIconFactory = vehicleIconStyle === "waze" ? makeWazeArrowIcon : makeTruckIcon;

  return <MapContainer center={center} zoom={navigationMode ? (followZoom ?? 16) : 8} scrollWheelZoom style={{ height, width: "100%" }}>
    <MapClickHandler enabled={editable} onMapClick={onMapClick} />
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    {routeGeometry.length > 1 && <Polyline positions={routeGeometry} pathOptions={{ color: "#2563eb", weight: 5, opacity: 0.85 }} />}
    {vehicles.map((vehicle) => <Marker key={`vehicle-${vehicle.key}`} position={[vehicle.lat, vehicle.lng]} icon={vehicleIconFactory(vehicle.heading)} eventHandlers={{ click: () => onVehicleClick?.(vehicle) }}><Popup><strong>{vehicle.label}</strong>{vehicle.subtitle ? <div>{vehicle.subtitle}</div> : null}<div className="text-xs">{vehicle.online === false ? "Localização desatualizada" : "Localização compartilhada"}</div>{vehicle.speedKmh != null ? <div className="text-xs">Velocidade: {vehicle.speedKmh} km/h</div> : null}</Popup></Marker>)}
    {points.map((p, i) => <Marker key={p.key ?? `${p.lat}-${p.lng}-${i}`} position={[p.lat, p.lng]} draggable={editable && Boolean(p.key)} eventHandlers={{ click: () => onPointClick?.(p), dragend: (event) => { if (!p.key || !onPointDrag) return; const position = event.target.getLatLng(); onPointDrag(p.key, position.lat, position.lng); } }} icon={makeNumberedIcon(p.ordem ?? i + 1, p.status === "CONCLUIDA" || p.concluido ? "#16a34a" : p.status === "CANCELADA" ? "#6b7280" : "#2563eb")}><Popup><strong>{p.label || `Parada ${i + 1}`}</strong><div className="text-xs">{p.status || "Pendente"}</div><div className="text-xs opacity-70">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</div>{onPointClick ? <div className="mt-1 text-xs">Clique para ver as ações</div> : null}</Popup></Marker>)}
    {favoritePoints.map((favorito, i) => <Marker key={`favorito-${favorito.key ?? `${favorito.lat}-${favorito.lng}-${i}`}`} position={[favorito.lat, favorito.lng]} icon={L.divIcon({ className: "", html: '<div style="color:#f5b301;font-size:30px;line-height:30px;text-shadow:-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff,1px 1px 0 #fff;text-align:center">★</div>', iconSize: [32, 32], iconAnchor: [16, 16] })}><Popup><strong>★ {favorito.label || "Endereço favorito"}</strong></Popup></Marker>)}
    {navigationMode ? (
      <NavigationFollow
        vehicles={vehicles}
        followVehicleKey={followVehicleKey}
        followZoom={followZoom}
        focusToken={focusToken}
        invalidateToken={invalidateToken}
      />
    ) : (
      <FitBounds points={points} geometry={routeGeometry} vehicles={vehicles} />
    )}
  </MapContainer>;
}
