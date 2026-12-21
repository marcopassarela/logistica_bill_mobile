"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents, CircleMarker } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

function makeNumberedIcon(n: number, color = "#2563eb", etaMin?: number | null) {
  const eta =
    etaMin != null && etaMin >= 0
      ? `<div style="position:absolute;left:50%;transform:translateX(-50%);top:-18px;background:#0f172a;color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.35)">${etaMin} min</div>`
      : "";
  return L.divIcon({
    className: "",
    html: `<div style="position:relative;width:28px;height:28px">${eta}<div style="background:${color};color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${n}</div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/** Ícone profissional de caminhãozinho + placa */
function makeTruckIcon(plate: string, online = true) {
  const ring = online ? "#22c55e" : "#94a3b8";
  const safe = (plate || "—").slice(0, 8).toUpperCase();
  return L.divIcon({
    className: "",
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 2px 6px rgba(0,0,0,.35))">
        <div style="width:44px;height:44px;border-radius:14px;background:#0f172a;border:3px solid ${ring};display:flex;align-items:center;justify-content:center">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M3 7h11v8H3V7z" fill="#f8fafc"/>
            <path d="M14 10h4l3 3v2h-7v-5z" fill="#cbd5e1"/>
            <circle cx="7" cy="17" r="2" fill="#38bdf8"/>
            <circle cx="17" cy="17" r="2" fill="#38bdf8"/>
            <path d="M5 17h4M15 17h4" stroke="#0f172a" stroke-width="1"/>
          </svg>
        </div>
        <div style="margin-top:2px;background:#111827;color:#fff;font-size:10px;font-weight:800;letter-spacing:.04em;padding:2px 6px;border-radius:6px;border:1px solid #fff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap">${safe}</div>
      </div>
    `,
    iconSize: [56, 64],
    iconAnchor: [28, 52],
  });
}

export type MapPoint = {
  key?: string;
  lat: number;
  lng: number;
  label?: string;
  ordem?: number;
  concluido?: boolean;
  status?: string;
  etaMin?: number | null;
};

export type MapVehicle = {
  key: string;
  lat: number;
  lng: number;
  label: string;
  subtitle?: string;
  online?: boolean;
  speedKmh?: number | null;
  street?: string | null;
  heading?: number | null;
};

/** Em modo navegação, centraliza no caminhão sem forçar bounds da rota inteira. */
function FollowVehicle({
  vehicle,
  enabled,
  zoom,
}: {
  vehicle: MapVehicle | null;
  enabled: boolean;
  zoom: number;
}) {
  const map = useMap();
  const last = useRef<string>("");
  useEffect(() => {
    if (!enabled || !vehicle) return;
    const sig = `${vehicle.lat.toFixed(5)},${vehicle.lng.toFixed(5)}`;
    // Só recentraliza se o caminhão se moveu de forma relevante
    if (sig === last.current) return;
    last.current = sig;
    const currentZoom = map.getZoom();
    const targetZoom = Math.max(currentZoom, zoom);
    map.panTo([vehicle.lat, vehicle.lng], { animate: true, duration: 0.6 });
    if (currentZoom < zoom - 0.5) {
      map.setZoom(targetZoom, { animate: true });
    }
  }, [map, enabled, vehicle?.lat, vehicle?.lng, zoom, vehicle]);
  return null;
}

/** FitBounds só na troca de rota / primeira carga — nunca a cada tick do GPS. */
function FitBoundsOnce({
  points,
  geometry,
  vehicles,
  fitKey,
  disabled,
}: {
  points: MapPoint[];
  geometry: [number, number][];
  vehicles: MapVehicle[];
  fitKey?: string;
  disabled?: boolean;
}) {
  const map = useMap();
  const applied = useRef<string>("");
  useEffect(() => {
    if (disabled) return;
    const focus = fitKey ? vehicles.filter((v) => v.key === fitKey) : vehicles;
    const base: [number, number][] = points.length ? points.map((p) => [p.lat, p.lng]) : geometry;
    const signature = [fitKey || "", String(focus.length), ...base.map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`)].join(";");
    if (!signature || signature === applied.current) return;
    applied.current = signature;
    const all: [number, number][] = [...base, ...focus.map((v) => [v.lat, v.lng] as [number, number])];
    if (!all.length) return;
    if (all.length === 1) {
      map.flyTo(all[0], 16, { duration: 0.7 });
      return;
    }
    map.flyToBounds(L.latLngBounds(all), { padding: [48, 48], maxZoom: 16, duration: 0.7 });
  }, [map, points, geometry, vehicles, fitKey, disabled]);
  return null;
}

function TruckMarker({
  vehicle,
  selected,
  onClick,
}: {
  vehicle: MapVehicle;
  selected?: boolean;
  onClick?: () => void;
}) {
  const marker = useRef<L.Marker>(null);
  const [initial] = useState<[number, number]>([vehicle.lat, vehicle.lng]);
  const icon = useMemo(() => makeTruckIcon(vehicle.label, vehicle.online !== false), [vehicle.label, vehicle.online]);

  useEffect(() => {
    const current = marker.current;
    if (!current) return;
    const from = current.getLatLng();
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 1800));
      // ease-out suave
      const e = 1 - Math.pow(1 - t, 3);
      current.setLatLng([from.lat + (vehicle.lat - from.lat) * e, from.lng + (vehicle.lng - from.lng) * e]);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [vehicle.lat, vehicle.lng]);

  return (
    <Marker
      ref={marker}
      position={initial}
      icon={icon}
      zIndexOffset={selected ? 2000 : 1000}
      eventHandlers={{ click: () => onClick?.() }}
    >
      <Popup>
        <div style={{ minWidth: 160 }}>
          <strong style={{ fontFamily: "ui-monospace, monospace" }}>{vehicle.label}</strong>
          {vehicle.subtitle ? <div style={{ fontSize: 12, marginTop: 2 }}>{vehicle.subtitle}</div> : null}
          {vehicle.speedKmh != null ? (
            <div style={{ fontSize: 12, marginTop: 4 }}>
              <strong>{Math.round(vehicle.speedKmh)} km/h</strong>
            </div>
          ) : null}
          {vehicle.street ? <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{vehicle.street}</div> : null}
          <div style={{ fontSize: 11, marginTop: 4, color: vehicle.online === false ? "#94a3b8" : "#16a34a" }}>
            {vehicle.online === false ? "Localização desatualizada" : "Ao vivo"}
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

function MapClickHandler({ enabled, onMapClick }: { enabled: boolean; onMapClick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      if (enabled && onMapClick) onMapClick(event.latlng.lat, event.latlng.lng);
    },
  });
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
  /** Quando true, não faz fitBounds da rota — centraliza só no caminhão (modo navegação). */
  navigationMode?: boolean;
  followVehicleKey?: string | null;
  followZoom?: number;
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
  height = "100%",
  editable = false,
  previewGeometry = [],
  fitKey,
  navigationMode = false,
  followVehicleKey = null,
  followZoom = 17,
  onPointDrag,
  onMapClick,
  onPointClick,
  onVehicleClick,
}: Props) {
  const center: [number, number] = useMemo(() => {
    if (followVehicleKey) {
      const v = vehicles.find((x) => x.key === followVehicleKey);
      if (v) return [v.lat, v.lng];
    }
    if (points.length) return [points[0].lat, points[0].lng];
    if (vehicles.length) return [vehicles[0].lat, vehicles[0].lng];
    return [-15.78, -47.93];
  }, [points, vehicles, followVehicleKey]);

  const followVehicle = useMemo(
    () => (followVehicleKey ? vehicles.find((v) => v.key === followVehicleKey) ?? null : null),
    [vehicles, followVehicleKey]
  );

  return (
    <MapContainer
      center={center}
      zoom={navigationMode ? followZoom : 5}
      scrollWheelZoom
      zoomControl
      style={{ height, width: "100%" }}
    >
      <MapClickHandler enabled={editable} onMapClick={onMapClick} />
      <TileLayer
        maxZoom={19}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Rota completa só como referência sutil; em navegação priorizamos o trecho atual */}
      {!navigationMode && previewGeometry.length > 1 && (
        <Polyline positions={previewGeometry} pathOptions={{ color: "#94a3b8", weight: 3, opacity: 0.45, dashArray: "6 8" }} />
      )}
      {routeGeometry.length > 1 && (
        <Polyline positions={routeGeometry} pathOptions={{ color: "#2563eb", weight: navigationMode ? 6 : 5, opacity: 0.9 }} />
      )}

      {vehicles.map((vehicle) => (
        <TruckMarker
          key={`vehicle-${vehicle.key}`}
          vehicle={vehicle}
          selected={vehicle.key === followVehicleKey}
          onClick={() => onVehicleClick?.(vehicle)}
        />
      ))}

      {followVehicle && navigationMode && (
        <CircleMarker
          center={[followVehicle.lat, followVehicle.lng]}
          radius={18}
          pathOptions={{ color: "#22c55e", fillColor: "#22c55e", fillOpacity: 0.12, weight: 1 }}
        />
      )}

      {points.map((p, i) => (
        <Marker
          key={p.key ?? `${p.lat}-${p.lng}-${i}`}
          position={[p.lat, p.lng]}
          draggable={editable && Boolean(p.key)}
          eventHandlers={{
            click: () => onPointClick?.(p),
            dragend: (event) => {
              if (!p.key || !onPointDrag) return;
              const position = event.target.getLatLng();
              onPointDrag(p.key, position.lat, position.lng);
            },
          }}
          icon={makeNumberedIcon(
            p.ordem ?? i + 1,
            p.status === "CONCLUIDA" || p.concluido ? "#16a34a" : p.status === "CANCELADA" ? "#6b7280" : p.status === "EM_ANDAMENTO" ? "#f59e0b" : "#2563eb",
            p.status === "EM_ANDAMENTO" || p.status === "PENDENTE" ? p.etaMin : null
          )}
        >
          <Popup>
            <strong>{p.label || `Parada ${i + 1}`}</strong>
            <div className="text-xs">{p.status || "Pendente"}</div>
            {p.etaMin != null && p.status !== "CONCLUIDA" ? <div className="text-xs">ETA: {p.etaMin} min</div> : null}
            <div className="text-xs opacity-70">
              {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
            </div>
            {onPointClick ? <div className="mt-1 text-xs">Toque para ações</div> : null}
          </Popup>
        </Marker>
      ))}

      {favoritePoints.map((favorito, i) => (
        <Marker
          key={`favorito-${favorito.key ?? `${favorito.lat}-${favorito.lng}-${i}`}`}
          position={[favorito.lat, favorito.lng]}
          icon={L.divIcon({
            className: "",
            html: '<div style="color:#f5b301;font-size:30px;line-height:30px;text-shadow:-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff,1px 1px 0 #fff;text-align:center">★</div>',
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          })}
        >
          <Popup>
            <strong>★ {favorito.label || "Endereço favorito"}</strong>
          </Popup>
        </Marker>
      ))}

      <FollowVehicle vehicle={followVehicle} enabled={Boolean(navigationMode && followVehicle)} zoom={followZoom} />
      <FitBoundsOnce
        points={points}
        geometry={routeGeometry}
        vehicles={vehicles}
        fitKey={fitKey}
        disabled={navigationMode}
      />
    </MapContainer>
  );
}
