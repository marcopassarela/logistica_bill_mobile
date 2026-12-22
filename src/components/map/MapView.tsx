"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents, CircleMarker } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "@tomickigrzegorz/leaflet-rotate";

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
    className: "lb-numbered-marker",
    html: `<div style="position:relative;width:28px;height:28px">${eta}<div style="background:${color};color:#fff;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${n}</div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/** Caminhão visto de cima (vetorial) + placa — className limpa fundo branco do Leaflet */
function makeTruckIcon(plate: string, online = true, headingDeg?: number | null, scale = 1) {
  const safe = (plate || "—").slice(0, 8).toUpperCase();
  const rotation = headingDeg != null && !Number.isNaN(headingDeg) ? headingDeg : 0;
  const opacity = online ? "1" : ".65";
  const grayscale = online ? "none" : "grayscale(1)";

  return L.divIcon({
    className: "lb-truck-marker",
    html: `
      <div style="
        width:64px;
        height:76px;
        display:flex;
        flex-direction:column;
        align-items:center;
        pointer-events:none;
        filter:drop-shadow(0 3px 5px rgba(0,0,0,.4));
        transform:scale(${scale});
        transform-origin:center center;
      ">
        <div style="
          width:54px;
          height:54px;
          display:flex;
          align-items:center;
          justify-content:center;
          transform:rotate(${rotation}deg);
        ">
          <img
            src="/images/seta-de-localizacao.png"
            alt=""
            draggable="false"
            style="
              width:52px;
              height:52px;
              object-fit:contain;
              opacity:${opacity};
              filter:${grayscale};
              display:block;
            "
          />
        </div>
        <div style="
          margin-top:-2px;
          background:#0f172a;
          color:#fff;
          font-size:10px;
          font-weight:800;
          letter-spacing:.04em;
          padding:3px 7px;
          border-radius:6px;
          border:2px solid #fff;
          font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
          white-space:nowrap;
          line-height:1.1;
        ">${safe}</div>
      </div>
    `,
    iconSize: [64, 76],
    iconAnchor: [32, 27],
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

type RotatableLeafletMap = L.Map & {
  setHeading?: (
    heading: number | null,
    options?: { ease?: number; deadzone?: number }
  ) => void;
  stopHeadingUp?: () => void;
};

function FollowVehicle({
  vehicle,
  enabled,
  zoom,
  focusToken,
}: {
  vehicle: MapVehicle | null;
  enabled: boolean;
  zoom: number;
  focusToken?: number;
}) {
  const map = useMap();
  const paused = useRef(false);
  const resumeTimer = useRef<number | null>(null);
  const latestVehicle = useRef(vehicle);
  const rotatable = map as RotatableLeafletMap;

  latestVehicle.current = vehicle;

  useEffect(() => {
    if (!enabled) {
      paused.current = false;
      if (resumeTimer.current !== null) {
        window.clearTimeout(resumeTimer.current);
        resumeTimer.current = null;
      }
      rotatable.stopHeadingUp?.();
      return;
    }

    const followLatestPosition = () => {
      const current = latestVehicle.current;
      if (!current) return;

      map.setView(
        [current.lat, current.lng],
        Math.max(map.getZoom(), zoom),
        { animate: true }
      );

      if (current.heading != null && current.heading >= 0) {
        rotatable.setHeading?.(current.heading, {
          ease: 0.18,
          deadzone: 1,
        });
      }
    };

    const activeInteractions = new Set<string>();

    const beginInteraction = (kind: string) => (
      event: L.LeafletEvent & { originalEvent?: Event }
    ) => {
      if (!event.originalEvent) return;

      activeInteractions.add(kind);
      paused.current = true;

      if (resumeTimer.current !== null) {
        window.clearTimeout(resumeTimer.current);
        resumeTimer.current = null;
      }
    };

    const finishInteraction = (kind: string) => () => {
      if (!activeInteractions.delete(kind)) return;
      if (activeInteractions.size > 0) return;

      if (resumeTimer.current !== null) {
        window.clearTimeout(resumeTimer.current);
      }

      resumeTimer.current = window.setTimeout(() => {
        paused.current = false;
        resumeTimer.current = null;
        followLatestPosition();
      }, 3000);
    };

    const onDragStart = beginInteraction("drag");
    const onZoomStart = beginInteraction("zoom");
    const onRotateStart = beginInteraction("rotate");

    const onDragEnd = finishInteraction("drag");
    const onZoomEnd = finishInteraction("zoom");
    const onRotateEnd = finishInteraction("rotate");

    map.on("dragstart", onDragStart);
    map.on("zoomstart", onZoomStart);
    map.on("rotatestart", onRotateStart);

    map.on("dragend", onDragEnd);
    map.on("zoomend", onZoomEnd);
    map.on("rotateend", onRotateEnd);

    return () => {
      map.off("dragstart", onDragStart);
      map.off("zoomstart", onZoomStart);
      map.off("rotatestart", onRotateStart);

      map.off("dragend", onDragEnd);
      map.off("zoomend", onZoomEnd);
      map.off("rotateend", onRotateEnd);

      if (resumeTimer.current !== null) {
        window.clearTimeout(resumeTimer.current);
        resumeTimer.current = null;
      }

      rotatable.stopHeadingUp?.();
    };
  }, [map, enabled, zoom]);

  useEffect(() => {
    if (!enabled || !vehicle || paused.current) return;

    map.setView(
      [vehicle.lat, vehicle.lng],
      Math.max(map.getZoom(), zoom),
      { animate: true }
    );

    if (vehicle.heading != null && vehicle.heading >= 0) {
      rotatable.setHeading?.(vehicle.heading, {
        ease: 0.18,
        deadzone: 1,
      });
    }
  }, [
    map,
    enabled,
    vehicle?.lat,
    vehicle?.lng,
    vehicle?.heading,
    zoom,
    focusToken,
  ]);

  return null;
}

function InvalidateSize({ trigger }: { trigger?: number | boolean }) {
  const map = useMap();
  useEffect(() => {
    const run = () => {
      map.invalidateSize({ animate: false });
    };
    run();
    const t1 = window.setTimeout(run, 50);
    const t2 = window.setTimeout(run, 250);
    const t3 = window.setTimeout(run, 600);
    window.addEventListener("resize", run);
    window.addEventListener("orientationchange", run);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener("resize", run);
      window.removeEventListener("orientationchange", run);
    };
  }, [map, trigger]);
  return null;
}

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
    const signature = [fitKey || "", String(base.length), ...base.slice(0, 8).map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`)].join(";");
    if (!signature || signature === applied.current) return;
    applied.current = signature;
    const all: [number, number][] = [...base, ...focus.map((v) => [v.lat, v.lng] as [number, number])];
    if (!all.length) return;
    if (all.length === 1) {
      map.flyTo(all[0], 16, { duration: 0.6 });
      return;
    }
    map.flyToBounds(L.latLngBounds(all), { padding: [48, 48], maxZoom: 16, duration: 0.6 });
  }, [map, points, geometry, vehicles, fitKey, disabled]);
  return null;
}

function TruckMarker({
  vehicle,
  selected,
  onClick,
  navigationMode,
}: {
  vehicle: MapVehicle;
  selected?: boolean;
  onClick?: () => void;
  navigationMode: boolean;
}) {
  const marker = useRef<L.Marker>(null);
  const map = useMap();
  const [mapZoom, setMapZoom] = useState(map.getZoom());
  const [initial] = useState<[number, number]>([vehicle.lat, vehicle.lng]);

  useEffect(() => {
    const updateZoom = () => setMapZoom(map.getZoom());
    map.on("zoomend", updateZoom);
    updateZoom();
    return () => {
      map.off("zoomend", updateZoom);
    };
  }, [map]);

  const markerScale = Math.max(
    0.42,
    Math.min(1, Math.pow(2, (mapZoom - 18) * 0.5))
  );

  const icon = useMemo(
    () => makeTruckIcon(
      vehicle.label,
      vehicle.online !== false,
      navigationMode ? null : vehicle.heading,
      markerScale
    ),
    [vehicle.label, vehicle.online, vehicle.heading, navigationMode, markerScale]
  );

  useEffect(() => {
    const current = marker.current;
    if (!current) return;
    current.setIcon(icon);
  }, [icon]);

  useEffect(() => {
    const current = marker.current;
    if (!current) return;
    const from = current.getLatLng();
    if (Math.hypot(from.lat - vehicle.lat, from.lng - vehicle.lng) < 0.00001) {
      current.setLatLng([vehicle.lat, vehicle.lng]);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 1600));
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
          <strong style={{ fontFamily: "ui-monospace, monospace", fontSize: 14 }}>{vehicle.label}</strong>
          {vehicle.subtitle ? <div style={{ fontSize: 12, marginTop: 2 }}>{vehicle.subtitle}</div> : null}
          <div style={{ fontSize: 13, marginTop: 6, fontWeight: 700 }}>
            {vehicle.speedKmh != null ? `${Math.round(vehicle.speedKmh)} km/h` : "Velocidade: —"}
          </div>
          {vehicle.street ? <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{vehicle.street}</div> : null}
        </div>
      </Popup>
    </Marker>
  );
}

function MapSizeHandler() {
  const map = useMap();

  useEffect(() => {
    const fix = () => map.invalidateSize({ animate: false });
    fix();

    const frame = requestAnimationFrame(fix);
    const timers = [100, 400, 1000].map((delay) =>
      window.setTimeout(fix, delay)
    );

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [map]);

  return null;
}
function VehicleAccuracyCircle({ center }: { center: [number, number] }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());

  useEffect(() => {
    const update = () => setZoom(map.getZoom());
    map.on("zoomend", update);
    update();

    return () => {
      map.off("zoomend", update);
    };
  }, [map]);

  const scale = Math.max(
    0.12,
    Math.min(1, Math.pow(2, (zoom - 18) * 0.55))
  );

  return (
    <CircleMarker
      center={center}
      radius={16 * scale}
      pathOptions={{
        color: "#22c55e",
        fillColor: "#22c55e",
        fillOpacity: 0.1,
        weight: Math.max(0.5, scale),
      }}
    />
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
  navigationMode?: boolean;
  followVehicleKey?: string | null;
  followZoom?: number;
  focusToken?: number;
  invalidateToken?: number;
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
  focusToken = 0,
  invalidateToken = 0,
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

  const routeKey = useMemo(() => {
    if (routeGeometry.length < 2) return "empty";
    const a = routeGeometry[0];
    const b = routeGeometry[routeGeometry.length - 1];
    return `${routeGeometry.length}:${a[0].toFixed(4)},${a[1].toFixed(4)}:${b[0].toFixed(4)},${b[1].toFixed(4)}`;
  }, [routeGeometry]);

  const previewKeyMemo = useMemo(() => {
    if (previewGeometry.length < 2) return "empty";
    const a = previewGeometry[0];
    const b = previewGeometry[previewGeometry.length - 1];
    return `p${previewGeometry.length}:${a[0].toFixed(4)},${a[1].toFixed(4)}:${b[0].toFixed(4)},${b[1].toFixed(4)}`;
  }, [previewGeometry]);

  return (
    <>
      <style>{`
        .lb-truck-marker, .lb-numbered-marker {
          background: transparent !important;
          border: none !important;
        }
        .leaflet-div-icon.lb-truck-marker,
        .leaflet-div-icon.lb-numbered-marker {
          background: transparent !important;
          border: none !important;
        }
      `}</style>
      <MapContainer
        key={navigationMode ? "navigation-map" : "free-map"}
        {...({
          rotate: navigationMode,
          touchRotate: navigationMode,
          dragRotate: navigationMode,
          shiftKeyRotate: navigationMode,
          rotateControl: false,
        } as any)}
        center={center}
        zoom={navigationMode ? followZoom : 5}
        scrollWheelZoom
        zoomControl
        style={{ height: height || "100%", width: "100%", background: "#e2e8f0" }}
      >
        <MapSizeHandler />
        <MapClickHandler enabled={editable} onMapClick={onMapClick} />
        <TileLayer
          maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {!navigationMode && previewGeometry.length > 1 && (
          <Polyline key={previewKeyMemo} positions={previewGeometry} pathOptions={{ color: "#94a3b8", weight: 3, opacity: 0.4, dashArray: "6 8" }} />
        )}
        {routeGeometry.length > 1 && (
          <Polyline key={routeKey} positions={routeGeometry} pathOptions={{ color: "#2563eb", weight: navigationMode ? 6 : 5, opacity: 0.9 }} />
        )}

        {vehicles.map((vehicle) => (
          <TruckMarker
            key={`vehicle-${vehicle.key}`}
            vehicle={vehicle}
            selected={vehicle.key === followVehicleKey}
            navigationMode={navigationMode}
            onClick={() => onVehicleClick?.(vehicle)}
          />
        ))}

        {followVehicle && navigationMode && (
          <VehicleAccuracyCircle
            center={[followVehicle.lat, followVehicle.lng]}
          />
        )}

        {points.map((p, i) => (
          <Marker
            key={p.key ?? `pt-${i}`}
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
            </Popup>
          </Marker>
        ))}

        {favoritePoints.map((favorito, i) => (
          <Marker
            key={`favorito-${favorito.key ?? i}`}
            position={[favorito.lat, favorito.lng]}
            icon={L.divIcon({
              className: "lb-numbered-marker",
              html: '<div style="color:#f5b301;font-size:30px;line-height:30px;text-shadow:-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff,1px 1px 0 #fff;text-align:center">â˜…</div>',
              iconSize: [32, 32],
              iconAnchor: [16, 16],
            })}
          >
            <Popup>
              <strong>â˜… {favorito.label || "Endereço favorito"}</strong>
            </Popup>
          </Marker>
        ))}

        <InvalidateSize trigger={invalidateToken} />
        <FollowVehicle
          vehicle={followVehicle}
          enabled={Boolean((navigationMode || focusToken > 0) && followVehicle)}
          zoom={followZoom}
          focusToken={focusToken}
        />
        <FitBoundsOnce points={points} geometry={routeGeometry} vehicles={vehicles} fitKey={fitKey} disabled={navigationMode || focusToken > 0} />
      </MapContainer>
    </>
  );
}
