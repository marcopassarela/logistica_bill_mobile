"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "@tomickigrzegorz/leaflet-rotate";
import { Crosshair, Layers, Satellite } from "lucide-react";

const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

function makeNumberedIcon(n: number, color = "#2563eb") {
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function makeTruckIcon(heading?: number | null) {
  const rotation = Number.isFinite(heading) ? `transform:rotate(${heading}deg);` : "";
  return L.divIcon({
    className: "",
    html: `<div style="${rotation}background:#111827;color:#fff;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);transition:transform .35s ease">­ƒÜÜ</div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
}

/** Seta de navega├º├úo limpa (sem ponto preto no meio), rotaciona com o heading. */
function makeArrowIcon(_heading?: number | null) {

  const svg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
      <defs>
        <filter id="sh" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.8" flood-color="#000" flood-opacity="0.4"/>
        </filter>
      </defs>
      <g filter="url(#sh)">
        <path d="M24 5 L40 40 L24 32 L8 40 Z" fill="#33ccff" stroke="#ffffff" stroke-width="2.8" stroke-linejoin="round"/>
      </g>
    </svg>`
  );
  return L.divIcon({
    className: "",
    html: `<div style="width:48px;height:48px;background:url('data:image/svg+xml,${svg}') center/contain no-repeat"></div>`,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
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
};

export type MapVehicle = {
  key: string;
  lat: number;
  lng: number;
  label: string;
  subtitle?: string;
  online?: boolean;
  speedKmh?: number | null;
  heading?: number | null;
  street?: string | null;
};

function FitBounds({
  points,
  geometry,
  vehicles,
}: {
  points: MapPoint[];
  geometry: [number, number][];
  vehicles: MapVehicle[];
}) {
  const map = useMap();
  const signature = (geometry.length ? geometry : points.map((p) => [p.lat, p.lng] as [number, number]))
    .concat(vehicles.map((v) => [v.lat, v.lng] as [number, number]))
    .map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`)
    .join(";");
  useEffect(() => {
    const coords: [number, number][] = geometry.length
      ? geometry
      : points.map((p) => [p.lat, p.lng] as [number, number]);
    const all = [...coords, ...vehicles.map((v) => [v.lat, v.lng] as [number, number])];
    if (!all.length) return;
    if (all.length === 1) {
      map.flyTo(all[0], 14, { animate: true, duration: 0.8 });
      return;
    }
    map.flyToBounds(L.latLngBounds(all.map((c) => L.latLng(c[0], c[1]))), {
      padding: [40, 40],
      animate: true,
      duration: 0.8,
    });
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
  const manualInteractionUntil = useRef(0);

  const vehicle = vehicles.find((item) => item.key === followVehicleKey);

  useEffect(() => {
    const container = map.getContainer();

    const beginManualInteraction = () => {
      manualInteractionUntil.current = Date.now() + 6000;

      // Interrompe movimentos automaticos para liberar o toque.
      map.stop();

      try {
        map.setHeading(null);
      } catch {
        // Mantem a navegacao disponivel mesmo sem suporte a rotacao.
      }
    };

    const endManualInteraction = () => {
      manualInteractionUntil.current = Date.now() + 5000;
    };

    container.addEventListener("pointerdown", beginManualInteraction, { passive: true });
    container.addEventListener("touchstart", beginManualInteraction, { passive: true });
    container.addEventListener("wheel", beginManualInteraction, { passive: true });

    window.addEventListener("pointerup", endManualInteraction, { passive: true });
    window.addEventListener("pointercancel", endManualInteraction, { passive: true });
    window.addEventListener("touchend", endManualInteraction, { passive: true });
    window.addEventListener("touchcancel", endManualInteraction, { passive: true });

    return () => {
      container.removeEventListener("pointerdown", beginManualInteraction);
      container.removeEventListener("touchstart", beginManualInteraction);
      container.removeEventListener("wheel", beginManualInteraction);

      window.removeEventListener("pointerup", endManualInteraction);
      window.removeEventListener("pointercancel", endManualInteraction);
      window.removeEventListener("touchend", endManualInteraction);
      window.removeEventListener("touchcancel", endManualInteraction);
    };
  }, [map]);

  useEffect(() => {
    map.invalidateSize({ pan: false });
  }, [map, invalidateToken]);

  useEffect(() => {
    if (!vehicle) return;

    const center: [number, number] = [vehicle.lat, vehicle.lng];
    const positionKey = `${vehicle.lat.toFixed(6)},${vehicle.lng.toFixed(6)}`;
    const shouldFocus = lastFocus.current !== focusToken;

    // O botao de alvo continua tendo prioridade para recentralizar.
    if (shouldFocus) {
      map.flyTo(center, followZoom ?? 16, {
        animate: true,
        duration: 0.7,
      });
      lastFocus.current = focusToken;
    } else if (lastPosition.current !== positionKey) {
      const previousPosition = lastPosition.current?.split(",").map(Number);
      const movedMeters =
        previousPosition?.length === 2
          ? map.distance(
              [previousPosition[0], previousPosition[1]],
              center,
            )
          : Infinity;

      // Nao disputa o controle do mapa enquanto o usuario interage.
      if (Date.now() >= manualInteractionUntil.current && movedMeters >= 4) {
        map.panTo(center, { animate: true, duration: 0.8 });
      }
    }

    lastPosition.current = positionKey;
  }, [map, vehicle?.lat, vehicle?.lng, vehicle?.key, focusToken, followZoom]);

  useEffect(() => {
    if (!vehicle || vehicle.heading == null || !Number.isFinite(vehicle.heading)) {
      map.setHeading(null);
      return;
    }

    // Suspende a bussola durante gestos, zoom e arrasto manual.
    if (Date.now() < manualInteractionUntil.current) return;

    map.setHeading(vehicle.heading, { ease: 0.18, deadzone: 1 });
  }, [map, vehicle?.key, vehicle?.heading]);

  useEffect(() => {
    return () => {
      try {
        map.setHeading(null);
      } catch {
        // O mapa pode ja estar em processo de desmontagem.
      }

      try {
        map.setBearing(0);
      } catch {
        // Evita interromper o fechamento da navegacao.
      }
    };
  }, [map]);

  return null;
}
function MapClickHandler({
  enabled,
  onMapClick,
}: {
  enabled: boolean;
  onMapClick?: (lat: number, lng: number) => void;
}) {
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
  navigationMode?: boolean;
  followVehicleKey?: string;
  followZoom?: number;
  focusToken?: number;
  invalidateToken?: number;
  fitKey?: string;
  height?: string;
  editable?: boolean;
  /** "arrow" = seta de navega├º├úo (aba Rotas); "truck" = emoji caminh├úo. */
  vehicleIconStyle?: "truck" | "arrow" | "waze";
  /** Exibe chip compacto com placa, velocidade e rua (n├úo bloqueia intera├º├úo). */
  showVehicleHud?: boolean;
  /** Qual ve├¡culo destacar no HUD (padr├úo: primeiro online ou o followed). */
  hudVehicleKey?: string;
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
  showVehicleHud = false,
  hudVehicleKey,
  onPointDrag,
  onMapClick,
  onPointClick,
  onVehicleClick,
}: Props) {
  const [satellite, setSatellite] = useState(false);
  const [recenterToken, setRecenterToken] = useState(0);

  const center: [number, number] = useMemo(
    () =>
      points.length
        ? [points[0].lat, points[0].lng]
        : vehicles.length
          ? [vehicles[0].lat, vehicles[0].lng]
          : [-15.78, -47.93],
    [points, vehicles],
  );

  const useArrow = vehicleIconStyle === "arrow" || vehicleIconStyle === "waze";
  const vehicleIconFactory = useArrow ? makeArrowIcon : makeTruckIcon;

  const hudVehicle = useMemo(() => {
    if (!showVehicleHud || !vehicles.length) return null;
    if (hudVehicleKey) {
      return vehicles.find((v) => v.key === hudVehicleKey) ?? vehicles[0];
    }
    if (followVehicleKey) {
      return vehicles.find((v) => v.key === followVehicleKey) ?? vehicles[0];
    }
    return vehicles.find((v) => v.online) ?? vehicles[0];
  }, [showVehicleHud, vehicles, hudVehicleKey, followVehicleKey]);

  return (
    <div className="relative h-full w-full" style={{ height }}>
      <MapContainer
        center={center}
        zoom={navigationMode ? (followZoom ?? 16) : 8}
        scrollWheelZoom
        rotate={navigationMode}
        bearing={0}
        touchRotate={false}
        dragRotate={false}
        shiftKeyRotate={false}
        style={{ height: "100%", width: "100%" }}
      >
        <MapClickHandler enabled={editable} onMapClick={onMapClick} />

        {satellite ? (
          <>
            <TileLayer
              attribution='Tiles &copy; Esri'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
          </>
        ) : (
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
        )}

        {routeGeometry.length > 1 && (
          <Polyline
            positions={routeGeometry}
            pathOptions={{ color: satellite ? "#33ccff" : "#2563eb", weight: 5, opacity: 0.9 }}
          />
        )}

        {vehicles.map((vehicle) => (
          <Marker
            key={`vehicle-${vehicle.key}`}
            position={[vehicle.lat, vehicle.lng]}
            icon={vehicleIconFactory(vehicle.heading)}
            rotateWithView={false}
            eventHandlers={{ click: () => onVehicleClick?.(vehicle) }}
          >
            {!navigationMode ? (
              <Popup>
                <strong>{vehicle.label}</strong>
                {vehicle.subtitle ? <div>{vehicle.subtitle}</div> : null}
                <div className="text-xs">
                  {vehicle.online === false
                    ? "Localização desatualizada"
                    : "Localização compartilhada"}
                </div>
                {vehicle.speedKmh != null ? (
                  <div className="text-xs">
                    {"Velocidade"}: {vehicle.speedKmh} {"km/h"}
                  </div>
                ) : null}
                {vehicle.street ? <div className="text-xs">{vehicle.street}</div> : null}
              </Popup>
            ) : null}
          </Marker>
        ))}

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
              p.status === "CONCLUIDA" || p.concluido
                ? "#16a34a"
                : p.status === "CANCELADA"
                  ? "#6b7280"
                  : "#2563eb",
            )}
          >
            <Popup>
              <strong>{p.label || `Parada ${i + 1}`}</strong>
              <div className="text-xs">{p.status || "Pendente"}</div>
              <div className="text-xs opacity-70">
                {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
              </div>
              {onPointClick ? <div className="mt-1 text-xs">Clique para ver as a├º├Áes</div> : null}
            </Popup>
          </Marker>
        ))}

        {favoritePoints.map((favorito, i) => (
          <Marker
            key={`favorito-${favorito.key ?? `${favorito.lat}-${favorito.lng}-${i}`}`}
            position={[favorito.lat, favorito.lng]}
            icon={L.divIcon({
              className: "",
              html: '<div style="color:#f5b301;font-size:30px;line-height:30px;text-shadow:-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff,1px 1px 0 #fff;text-align:center">Ôÿà</div>',
              iconSize: [32, 32],
              iconAnchor: [16, 16],
            })}
          >
            <Popup>
              <strong>Ôÿà {favorito.label || "Endere├ºo favorito"}</strong>
            </Popup>
          </Marker>
        ))}

        {navigationMode ? (
          <NavigationFollow
            vehicles={vehicles}
            followVehicleKey={followVehicleKey}
            followZoom={followZoom}
            focusToken={(focusToken ?? 0) + recenterToken}
            invalidateToken={invalidateToken}
          />
        ) : (
          <FitBounds points={points} geometry={routeGeometry} vehicles={vehicles} />
        )}
      </MapContainer>

      {/* Toggle mapa / sat├®lite ÔÇö canto superior direito, compacto */}
            {navigationMode && (
        <button
          type="button"
          onClick={() => setRecenterToken((value) => value + 1)}
          className="absolute left-3 bottom-44 z-[1200] flex h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-white text-slate-800 shadow-lg hover:bg-slate-100"
          title="Recentralizar e acompanhar veículo"
          aria-label="Recentralizar veículo"
        >
          <Crosshair className="h-5 w-5" />
        </button>
      )}
<button
        type="button"
        onClick={() => setSatellite((value) => !value)}
        className="absolute right-3 top-3 z-[1000] inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/70 bg-white/95 px-3 py-2 text-xs font-semibold leading-none text-slate-800 shadow-md backdrop-blur hover:bg-white"
        title={satellite ? "Ver mapa" : "Ver satélite"}
        aria-label={satellite ? "Mostrar mapa" : "Mostrar satélite"}
      >
        {satellite ? (
          <>
            <Layers className="h-4 w-4 shrink-0" />
            <span>Mapa</span>
          </>
        ) : (
          <>
            <Satellite className="h-4 w-4 shrink-0" />
            <span>Satélite</span>
          </>
        )}
      </button>

      {/* HUD compacto do ve├¡culo ÔÇö n├úo bloqueia o mapa (pointer-events s├│ no card) */}
      {hudVehicle && (
        <div className="pointer-events-none absolute right-3 top-16 z-[1000] w-[min(16rem,calc(100%-1.5rem))]">
          <div className="pointer-events-auto rounded-xl border border-white/60 bg-slate-950/85 px-3 py-2.5 text-white shadow-lg backdrop-blur-md">
            <p className="truncate font-mono text-sm font-bold tracking-wide">
              {hudVehicle.label}
            </p>

            <p className="mt-1 text-base font-bold leading-tight text-white">
              {hudVehicle.speedKmh != null && Number.isFinite(hudVehicle.speedKmh)
                ? `${Math.max(0, Math.round(hudVehicle.speedKmh))} km/h`
                : "— km/h"}
            </p>

            <p className="mt-1 truncate text-xs leading-snug text-slate-200">
              {hudVehicle.street?.trim() || "Rua não identificada"}
            </p>

            {hudVehicle.online === false && (
              <p className="mt-1 text-[10px] text-amber-300">
                GPS desatualizado
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}