"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, MapPin, Navigation, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MapPoint, MapVehicle } from "@/components/map/MapView";

import { fetchDrivingRoute } from "@/lib/routing";
const MapView = dynamic(() => import("@/components/map/MapView"), { ssr: false });

type Coordinate = { lat: number; lng: number } | null;

type Item = {
  id: string;
  clienteNome?: string | null;
  clienteCidade?: string | null;
  clienteBairro?: string | null;
  mapaUrl?: string | null;
  mapaUrl2?: string | null;
};

type Props = {
  open: boolean;
  item: Item | null;
  placa: string;
  motorista: string;
  customer: Coordinate;
  onStart: (position: Coordinate) => Promise<boolean>;
  onLocationChange: (position: { lat: number; lng: number }) => void;
  onCancel: () => Promise<boolean>;
  onFinish: () => void;
  onClose: () => void;
};

function parseCoordinates(value: string | null | undefined): Coordinate {
  if (!value) return null;

  const normalized = value.trim();
  const candidates = [normalized, decodeURIComponent(normalized.replace(/\+/g, "%20"))];

  for (const candidate of candidates) {
    const patterns = [
      /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
      /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
      /(?:[?&]|%3F|%26)(?:q|query|ll|center|destination|daddr)=(-?\d+(?:\.\d+)?)[,%+ ]+(-?\d+(?:\.\d+)?)/i,
      /^\s*\(?(-?\d+(?:[.,]\d+)?)\s*[,;]\s*(-?\d+(?:[.,]\d+)?)\)?\s*$/,
      /\/(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)(?:[/?&]|$)/,
    ];

    for (const pattern of patterns) {
      const match = candidate.match(pattern);
      if (!match) continue;
      const lat = Number(match[1].replace(",", "."));
      const lng = Number(match[2].replace(",", "."));
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return { lat, lng };
      }
    }

    try {
      const url = new URL(candidate);
      for (const key of ["q", "query", "ll", "center", "destination", "daddr"]) {
        const value = url.searchParams.get(key);
        if (!value) continue;
        const match = value.match(/(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/);
        if (!match) continue;
        const lat = Number(match[1]);
        const lng = Number(match[2]);
        if (
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          lat >= -90 &&
          lat <= 90 &&
          lng >= -180 &&
          lng <= 180
        ) {
          return { lat, lng };
        }
      }
    } catch {
      // ignore
    }
  }

  return null;
}

function haversineHeading(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLng = toRad(to.lng - from.lng);
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function WazeNavigationModal({
  open,
  item,
  placa,
  motorista,
  customer,
  onStart,
  onLocationChange,
  onCancel,
  onFinish,
  onClose,
}: Props) {
  const [position, setPosition] = useState<Coordinate>(null);
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [compassEnabled, setCompassEnabled] = useState(false);
  const [street, setStreet] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [routeGeometry, setRouteGeometry] = useState<[number, number][]>([]);
  const lastHeadingPosition = useRef<{ lat: number; lng: number; at: number } | null>(null);
  const lastRouteRequest = useRef<{
    lat: number;
    lng: number;
    at: number;
    destinationLat: number;
    destinationLng: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;

    const orientationApi = window as Window & {
      DeviceOrientationEvent?: {
        requestPermission?: () => Promise<string>;
      };
    };

    const requestPermission =
      orientationApi.DeviceOrientationEvent?.requestPermission;

    if (!requestPermission) {
      setCompassEnabled(true);
      return;
    }

    let requested = false;

    const requestFromGesture = () => {
      if (requested) return;
      requested = true;

      void requestPermission
        .call(orientationApi.DeviceOrientationEvent)
        .then((permission) => setCompassEnabled(permission === "granted"))
        .catch(() => setCompassEnabled(false));
    };

    window.addEventListener("pointerdown", requestFromGesture, {
      once: true,
      capture: true,
    });

    return () => {
      window.removeEventListener("pointerdown", requestFromGesture, true);
    };
  }, [open]);
  useEffect(() => {
    if (!open || !compassEnabled) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const sensor = event as DeviceOrientationEvent & {
        webkitCompassHeading?: number;
      };

      let nextHeading: number | null = null;

      // Safari / iPhone: rumo magnetico fornecido pelo proprio aparelho.
      if (
        typeof sensor.webkitCompassHeading === "number" &&
        Number.isFinite(sensor.webkitCompassHeading)
      ) {
        nextHeading = sensor.webkitCompassHeading;
      } else if (
        event.absolute &&
        event.alpha != null &&
        Number.isFinite(event.alpha)
      ) {
        // Outros navegadores: orientacao absoluta do dispositivo.
        nextHeading = (360 - event.alpha + 360) % 360;
      }

      if (nextHeading != null) {
        setCompassHeading((nextHeading + 360) % 360);
      }
    };

    window.addEventListener("deviceorientation", handleOrientation, true);

    // Alguns navegadores Android disponibilizam este evento absoluto.
    window.addEventListener(
      "deviceorientationabsolute",
      handleOrientation as EventListener,
      true,
    );

    return () => {
      window.removeEventListener("deviceorientation", handleOrientation, true);
      window.removeEventListener(
        "deviceorientationabsolute",
        handleOrientation as EventListener,
        true,
      );
    };
  }, [open, compassEnabled]);
  useEffect(() => {
    if (!open || !started) return;

    type WakeLockHandle = {
      release: () => Promise<void>;
      addEventListener: (type: "release", listener: () => void) => void;
    };

    type WakeLockNavigator = Navigator & {
      wakeLock?: {
        request: (type: "screen") => Promise<WakeLockHandle>;
      };
    };

    const wakeNavigator = navigator as WakeLockNavigator;
    let lock: WakeLockHandle | null = null;
    let disposed = false;

    const requestLock = async () => {
      if (disposed || document.visibilityState !== "visible" || lock) return;

      try {
        const nextLock = await wakeNavigator.wakeLock?.request("screen");
        if (!nextLock) return;

        if (disposed) {
          void nextLock.release().catch(() => undefined);
          return;
        }

        lock = nextLock;
        lock.addEventListener("release", () => {
          lock = null;
        });
      } catch {
        // Wake Lock indisponivel neste navegador ou dispositivo.
      }
    };

    void requestLock();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void requestLock();
      } else {
        lock = null;
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);

      if (lock) {
        const current = lock;
        lock = null;
        void current.release().catch(() => undefined);
      }
    };
  }, [open, started]);
  useEffect(() => {
    if (!open) {
      setStarted(false);
      setBusy(false);
      setStreet(null);
      setSpeedKmh(null);
      setHeading(null);
      setCompassHeading(null);
      setCompassEnabled(false);
      lastHeadingPosition.current = null;
      return;
    }
    if (!navigator.geolocation) return;

    let lastReverse = 0;
    let lastPos: { lat: number; lng: number } | null = null;

    const watch = navigator.geolocation.watchPosition(
      async ({ coords }) => {
        const next = { lat: coords.latitude, lng: coords.longitude };
        setPosition(next);

        if (coords.speed != null && coords.speed >= 0) {
          setSpeedKmh(Math.round(coords.speed * 3.6));
        } else {
          setSpeedKmh(null);
        }

        const accuracy = Number.isFinite(coords.accuracy) ? coords.accuracy : Infinity;
        const gpsSpeed = coords.speed ?? 0;
        const headingNow = Date.now();
        const previous = lastHeadingPosition.current;

        if (
          accuracy <= 50 &&
          coords.heading != null &&
          Number.isFinite(coords.heading) &&
          gpsSpeed > 0.7
        ) {
          // Prioriza o rumo real informado pelo GPS.
          setHeading((coords.heading + 360) % 360);

          lastHeadingPosition.current = {
            lat: next.lat,
            lng: next.lng,
            at: headingNow,
          };
        } else if (accuracy <= 50) {
          if (!previous) {
            lastHeadingPosition.current = {
              lat: next.lat,
              lng: next.lng,
              at: headingNow,
            };
          } else {
            const elapsed = headingNow - previous.at;
            const latScale = 111320;
            const lngScale = 111320 * Math.cos((next.lat * Math.PI) / 180);

            const movedMeters = Math.hypot(
              (next.lat - previous.lat) * latScale,
              (next.lng - previous.lng) * lngScale,
            );

            if (elapsed > 15000) {
              // Reinicia a referencia se a leitura ficou muito antiga.
              lastHeadingPosition.current = {
                lat: next.lat,
                lng: next.lng,
                at: headingNow,
              };
            } else if (movedMeters >= 8) {
              // Calcula o rumo pelo deslocamento acumulado.
              setHeading(haversineHeading(previous, next));

              // Atualiza a referencia somente depois do calculo.
              lastHeadingPosition.current = {
                lat: next.lat,
                lng: next.lng,
                at: headingNow,
              };
            }
          }
        }

        if (started) onLocationChange(next);

        const now = Date.now();
        const moved =
          !lastPos ||
          Math.abs(lastPos.lat - next.lat) > 0.0002 ||
          Math.abs(lastPos.lng - next.lng) > 0.0002;
        if (moved && now - lastReverse > 20000) {
          lastReverse = now;
          lastPos = next;
          try {
            const url = new URL("https://nominatim.openstreetmap.org/reverse");
            url.searchParams.set("format", "jsonv2");
            url.searchParams.set("lat", String(next.lat));
            url.searchParams.set("lon", String(next.lng));
            url.searchParams.set("zoom", "18");
            url.searchParams.set("addressdetails", "1");
            const res = await fetch(url.toString(), {
              headers: { Accept: "application/json" },
              signal: AbortSignal.timeout(6000),
            });
            if (!res.ok) return;
            const data = (await res.json()) as {
              address?: { road?: string; pedestrian?: string; suburb?: string; neighbourhood?: string };
              name?: string;
            };
            const road = data.address?.road || data.address?.pedestrian || data.name;
            const area = data.address?.suburb || data.address?.neighbourhood;
            setStreet(road && area ? `${road} · ${area}` : road || null);
          } catch {
            // ignore reverse geocode failures
          }
        }
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 },
    );

    return () => navigator.geolocation.clearWatch(watch);
  }, [open, started, onLocationChange]);

  const destination =
    customer ?? parseCoordinates(item?.mapaUrl) ?? parseCoordinates(item?.mapaUrl2);

  const computedHeading = useMemo(() => {
    // Durante a navegacao, a bussola tem prioridade sobre o rumo do GPS.
    return started && compassHeading != null ? compassHeading : heading;
  }, [started, compassHeading, heading]);

  const previewPoints: MapPoint[] = useMemo(
    () =>
      destination
        ? [
            {
              key: item?.id,
              lat: destination.lat,
              lng: destination.lng,
              label: item?.clienteNome || "Destino",
              ordem: 1,
            },
          ]
        : [],
    [destination?.lat, destination?.lng, item?.id, item?.clienteNome],
  );

  const previewVehicles: MapVehicle[] = useMemo(
    () =>
      position
        ? [
            {
              key: "preview",
              lat: position.lat,
              lng: position.lng,
              label: placa,
              subtitle: motorista,
              online: true,
              speedKmh,
              heading: computedHeading,
              street,
            },
          ]
        : [],
    [position?.lat, position?.lng, placa, motorista, speedKmh, computedHeading, street],
  );

  useEffect(() => {
    if (!open || !position || !destination) {
      if (!open) {
        setRouteGeometry([]);
        lastRouteRequest.current = null;
      }
      return;
    }

    const last = lastRouteRequest.current;
    const now = Date.now();

    const sameDestination =
      last?.destinationLat === destination.lat &&
      last?.destinationLng === destination.lng;

    const toRad = (value: number) => (value * Math.PI) / 180;
    const previousLat = last?.lat ?? position.lat;
    const previousLng = last?.lng ?? position.lng;
    const dLat = toRad(position.lat - previousLat);
    const dLng = toRad(position.lng - previousLng);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(position.lat)) *
        Math.cos(toRad(previousLat)) *
        Math.sin(dLng / 2) ** 2;

    const movedMeters =
      6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    if (sameDestination && last && movedMeters < 100 && now - last.at < 30000) {
      return;
    }

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      lastRouteRequest.current = {
        lat: position.lat,
        lng: position.lng,
        at: Date.now(),
        destinationLat: destination.lat,
        destinationLng: destination.lng,
      };

      const result = await fetchDrivingRoute([
        { lat: position.lat, lng: position.lng },
        { lat: destination.lat, lng: destination.lng },
      ]);

      if (cancelled) return;

      if (result?.geometry && result.geometry.length > 1) {
        setRouteGeometry(result.geometry);
      } else {
        setRouteGeometry([]);
      }
    }, 900);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, position?.lat, position?.lng, destination?.lat, destination?.lng]);

  if (!open || !item || typeof document === "undefined") return null;

  async function handleStart() {
    setBusy(true);
    try {
      const ok = await onStart(position);
      if (ok) setStarted(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    setBusy(true);
    try {
      if (await onCancel()) setStarted(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleClose() {
    if (started) {
      setBusy(true);
      try {
        await onCancel();
      } finally {
        setBusy(false);
        setStarted(false);
        onClose();
      }
      return;
    }
    onClose();
  }

  return createPortal(
    (
      <div className="fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col bg-slate-950">
        <div className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/95 px-3 py-2 text-white shadow-lg backdrop-blur sm:px-5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              Navegação · {item.clienteNome || "Cliente"}
            </p>
            <p className="truncate text-xs text-slate-300">
              {placa} · {motorista} ·{" "}
              {[item.clienteBairro, item.clienteCidade].filter(Boolean).join(" · ") ||
                "Destino informado"}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 text-white hover:bg-white/10 hover:text-white"
            onClick={() => void handleClose()}
            aria-label="Fechar navegação"
            disabled={busy}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="relative min-h-0 flex-1">
          <MapView
            points={previewPoints}
            vehicles={previewVehicles}
            routeGeometry={routeGeometry}
            vehicleIconStyle="arrow"
            showVehicleHud
            hudVehicleKey="preview"
            navigationMode={Boolean(position)}
            followVehicleKey={position ? "preview" : undefined}
            followZoom={started ? 18 : 16}
            height="100%"
          />

          {!destination && (
            <div className="pointer-events-none absolute left-1/2 top-14 z-[1000] max-w-sm -translate-x-1/2 rounded-lg border border-amber-400/50 bg-amber-50/95 px-3 py-2 text-center text-xs text-amber-900 shadow">
              Destino sem coordenadas. Cadastre um link de mapa com lat/lng no item.
            </div>
          )}

          <div className="absolute bottom-4 left-1/2 z-[1100] flex w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/20 bg-slate-950/95 p-2 shadow-2xl backdrop-blur">
            {!started ? (
              <Button
                type="button"
                className="h-11 flex-1 bg-blue-700 text-white hover:bg-blue-800"
                onClick={() => void handleStart()}
                disabled={busy || !destination}
              >
                <Navigation className="mr-2 h-4 w-4" />
                {busy ? "Iniciando..." : "Iniciar trajeto"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1 border-amber-500 text-amber-700 hover:bg-amber-50"
                onClick={() => void handleCancel()}
                disabled={busy}
              >
                <X className="mr-2 h-4 w-4" />
                {busy ? "Cancelando..." : "Cancelar trajeto"}
              </Button>
            )}
            <Button
              type="button"
              className="h-11 flex-1 bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={onFinish}
            >
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Finalizar entrega
            </Button>
          </div>
        </div>
      </div>
    ),
    document.body,
  );
}
