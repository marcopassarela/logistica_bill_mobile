"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const DefaultIcon = L.icon({ iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png", iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png", shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png", iconSize: [25, 41], iconAnchor: [12, 41] });
L.Marker.prototype.options.icon = DefaultIcon;

function makeNumberedIcon(n: number, color = "#2563eb") {
  return L.divIcon({ className: "", html: `<div style="background:${color};color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${n}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
}

function makeTruckIcon() {
  return L.divIcon({ className: "", html: '<div style="background:#111827;color:#fff;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4)">🚚</div>', iconSize: [38, 38], iconAnchor: [19, 19] });
}

export type MapPoint = { key?: string; lat: number; lng: number; label?: string; ordem?: number; concluido?: boolean; status?: string };
export type MapVehicle = { key: string; lat: number; lng: number; label: string; subtitle?: string; online?: boolean };

// Reenquadra só quando as paradas mudam, não a cada movimento do caminhão.
function FitBounds({ points, geometry, vehicles, fitKey }: { points: MapPoint[]; geometry: [number, number][]; vehicles: MapVehicle[]; fitKey?: string }) {
  const map = useMap();
  const focus = fitKey ? vehicles.filter((v) => v.key === fitKey) : vehicles;
  const base: [number, number][] = points.length ? points.map((p) => [p.lat, p.lng]) : geometry;
  const signature = [fitKey, focus.length, ...base.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`)].join(";");
  useEffect(() => {
    const all: [number, number][] = [...base, ...focus.map((v) => [v.lat, v.lng] as [number, number])];
    if (!all.length) return;
    if (all.length === 1) { map.flyTo(all[0], 17, { duration: 0.8 }); return; }
    map.flyToBounds(L.latLngBounds(all), { padding: [40, 40], maxZoom: 17, duration: 0.8 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);
  return null;
}

// Desliza o caminhão da posição anterior até a nova.
function TruckMarker({ vehicle, onClick }: { vehicle: MapVehicle; onClick?: () => void }) {
  const marker = useRef<L.Marker>(null);
  const [initial] = useState<[number, number]>([vehicle.lat, vehicle.lng]);
  const icon = useMemo(() => makeTruckIcon(), []);
  useEffect(() => {
    const current = marker.current;
    if (!current) return;
    const from = current.getLatLng();
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 2000));
      current.setLatLng([from.lat + (vehicle.lat - from.lat) * t, from.lng + (vehicle.lng - from.lng) * t]);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [vehicle.lat, vehicle.lng]);
  return <Marker ref={marker} position={initial} icon={icon} zIndexOffset={1000} eventHandlers={{ click: () => onClick?.() }}><Popup><strong>{vehicle.label}</strong>{vehicle.subtitle ? <div>{vehicle.subtitle}</div> : null}<div className="text-xs">{vehicle.online === false ? "Localização desatualizada" : "Localização compartilhada"}</div></Popup></Marker>;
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
  height?: string;
  editable?: boolean;
  previewGeometry?: [number, number][];
  fitKey?: string;
  onPointDrag?: (key: string, lat: number, lng: number) => void;
  onMapClick?: (lat: number, lng: number) => void;
  onPointClick?: (point: MapPoint) => void;
  onVehicleClick?: (vehicle: MapVehicle) => void;
};

export default function MapView({ points = [], favoritePoints = [], vehicles = [], routeGeometry = [], height = "100%", editable = false, previewGeometry = [], fitKey, onPointDrag, onMapClick, onPointClick, onVehicleClick }: Props) {
  const center: [number, number] = useMemo(() => points.length ? [points[0].lat, points[0].lng] : vehicles.length ? [vehicles[0].lat, vehicles[0].lng] : [-15.78, -47.93], [points, vehicles]);
  return <MapContainer center={center} zoom={5} scrollWheelZoom style={{ height, width: "100%" }}>
    <MapClickHandler enabled={editable} onMapClick={onMapClick} />
    <TileLayer maxZoom={19} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    {previewGeometry.length > 1 && <Polyline positions={previewGeometry} pathOptions={{ color: "#64748b", weight: 4, opacity: 0.7, dashArray: "8 8" }} />}
    {routeGeometry.length > 1 && <Polyline positions={routeGeometry} pathOptions={{ color: "#2563eb", weight: 5, opacity: 0.85 }} />}
    {vehicles.map((vehicle) => <TruckMarker key={`vehicle-${vehicle.key}`} vehicle={vehicle} onClick={() => onVehicleClick?.(vehicle)} />)}
    {points.map((p, i) => <Marker key={p.key ?? `${p.lat}-${p.lng}-${i}`} position={[p.lat, p.lng]} draggable={editable && Boolean(p.key)} eventHandlers={{ click: () => onPointClick?.(p), dragend: (event) => { if (!p.key || !onPointDrag) return; const position = event.target.getLatLng(); onPointDrag(p.key, position.lat, position.lng); } }} icon={makeNumberedIcon(p.ordem ?? i + 1, p.status === "CONCLUIDA" || p.concluido ? "#16a34a" : p.status === "CANCELADA" ? "#6b7280" : "#2563eb")}><Popup><strong>{p.label || `Parada ${i + 1}`}</strong><div className="text-xs">{p.status || "Pendente"}</div><div className="text-xs opacity-70">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</div>{onPointClick ? <div className="mt-1 text-xs">Clique para ver as ações</div> : null}</Popup></Marker>)}
    {favoritePoints.map((favorito, i) => <Marker key={`favorito-${favorito.key ?? `${favorito.lat}-${favorito.lng}-${i}`}`} position={[favorito.lat, favorito.lng]} icon={L.divIcon({ className: "", html: '<div style="color:#f5b301;font-size:30px;line-height:30px;text-shadow:-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff,1px 1px 0 #fff;text-align:center">★</div>', iconSize: [32, 32], iconAnchor: [16, 16] })}><Popup><strong>★ {favorito.label || "Endereço favorito"}</strong></Popup></Marker>)}
    <FitBounds points={points} geometry={routeGeometry} vehicles={vehicles} fitKey={fitKey} />
  </MapContainer>;
}
