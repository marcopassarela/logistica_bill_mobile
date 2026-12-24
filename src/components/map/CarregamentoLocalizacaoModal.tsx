"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  MapPin,
  Navigation,
  Gauge,
  Loader2,
  WifiOff,
  Play,
  CheckCircle2,
  ExternalLink,
  Ban,
} from "lucide-react";
import type { MapPoint, MapVehicle } from "@/components/map/MapView";

const MapView = dynamic(() => import("@/components/map/MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-muted">
      <Loader2 className="h-7 w-7 animate-spin" />
    </div>
  ),
});

type OperationalPoint = {
  id: string;
  nome: string;
  lat: number | null;
  lng: number | null;
  endereco: string | null;
  status: string;
  rotaEtaMin: number | null;
  entregue: boolean;
};

type MonitoredRoute = {
  id: string;
  carregamentoId: string;
  status: string;
  caminhao: {
    id: string;
    placa: string;
    marca?: string | null;
    modelo?: string | null;
  };
  motorista: { id: string; nome: string } | null;
  currentLat: number | null;
  currentLng: number | null;
  currentSpeedKmh?: number | null;
  locationUpdatedAt: string | null;
  activeItemId: string | null;
  pontos: OperationalPoint[];
};

type Props = {
  open: boolean;
  onClose: () => void;
  carregamentoId: string | null;
  itemId: string | null;
  role: string;
  canConclude: boolean;
  onConclude: () => void;
};

type GpsPoint = {
  lat: number;
  lng: number;
  accuracy: number;
  speedKmh?: number;
  heading?: number;
  recordedAt: number;
};

function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
) {
  const rad = (v: number) => v * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) *
      Math.cos(rad(b.lat)) *
      Math.sin(dLng / 2) ** 2;

  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function filterSpeed(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value) || value < 0) return null;
  if (value < 10) return 0;
  return Math.round(value * 10) / 10;
}

export function CarregamentoLocalizacaoModal({
  open,
  onClose,
  carregamentoId,
  itemId,
  role,
  canConclude,
  onConclude,
}: Props) {
  const isAdmin = role === "ADMIN";

  const [routes, setRoutes] = useState<MonitoredRoute[]>([]);
  const [livePosition, setLivePosition] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [liveSpeed, setLiveSpeed] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [online, setOnline] = useState(true);
  const [focusToken, setFocusToken] = useState(0);
  const [routeVisible, setRouteVisible] = useState(true);
  const [streetName, setStreetName] = useState("");

  const lastGeocodeRef = useRef<{
    lat: number;
    lng: number;
    at: number;
  } | null>(null);

  const watchRef = useRef<number | null>(null);
  const lastSentRef = useRef<{
    at: number;
    position: { lat: number; lng: number };
  } | null>(null);
  const syncingRef = useRef(false);

  const closeMap = useCallback(() => {
    setRouteVisible(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (open) {
      setRouteVisible(true);
      setStreetName("");
      lastGeocodeRef.current = null;
      setGpsError("");
    }
  }, [open]);

  const loadRoutes = useCallback(async () => {
    try {
      const response = await fetch("/api/rotas?monitoramento=true", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Não foi possível consultar as rotas.");
      }

      const data = await response.json() as MonitoredRoute[];

      setRoutes(Array.isArray(data) ? data : []);
      setOnline(navigator.onLine);
    } catch {
      setOnline(navigator.onLine);
    }
  }, []);

  useEffect(() => {
    void loadRoutes();

    const interval = window.setInterval(() => void loadRoutes(), 15000);
    const changed = () => void loadRoutes();

    window.addEventListener("logistica:data-changed", changed);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("logistica:data-changed", changed);
    };
  }, [loadRoutes]);

  const driverRoute = useMemo(
    () =>
      routes.find(
        (route) =>
          route.carregamentoId &&
          route.status !== "CANCELADA" &&
          (Boolean(route.activeItemId) ||
            route.pontos.some((point) => point.status === "EM_ANDAMENTO"))
      ) ??
      routes.find(
        (route) =>
          route.carregamentoId && route.status !== "CANCELADA"
      ) ??
      null,
    [routes]
  );

  const selectedRoute = useMemo(
    () =>
      routes.find(
        (route) => route.carregamentoId === carregamentoId
      ) ?? null,
    [routes, carregamentoId]
  );

  const trackingRoute = isAdmin ? null : driverRoute;
  const routeForMap = selectedRoute;

  const sendPoint = useCallback(
    async (routeId: string, point: GpsPoint) => {
      const response = await fetch(
        `/api/rotas/${encodeURIComponent(routeId)}/localizacao`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat: point.lat,
            lng: point.lng,
            accuracy: point.accuracy,
            speedKmh: point.speedKmh,
            heading: point.heading,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Falha ao sincronizar GPS.");
      }
    },
    []
  );

  const syncQueue = useCallback(
    async (routeId: string) => {
      if (syncingRef.current || !navigator.onLine) return;

      syncingRef.current = true;
      const key = `lb-gps-queue-${routeId}`;

      try {
        while (navigator.onLine) {
          const queue = JSON.parse(
            localStorage.getItem(key) || "[]"
          ) as GpsPoint[];

          if (!queue.length) break;

          try {
            await sendPoint(routeId, queue[0]);
          } catch {
            break;
          }

          const current = JSON.parse(
            localStorage.getItem(key) || "[]"
          ) as GpsPoint[];

          current.shift();
          localStorage.setItem(key, JSON.stringify(current));
        }
      } catch {
        // A fila permanece armazenada para nova tentativa.
      } finally {
        syncingRef.current = false;
      }
    },
    [sendPoint]
  );

  const recordPosition = useCallback(
    async (routeId: string, position: GeolocationPosition) => {
      const {
        latitude,
        longitude,
        accuracy,
        speed,
        heading,
      } = position.coords;

      const rawKmh =
        speed != null && speed >= 0 ? speed * 3.6 : undefined;

      const kmh =
        rawKmh == null
          ? undefined
          : rawKmh < 10
            ? 0
            : Math.round(rawKmh * 10) / 10;

      const point: GpsPoint = {
        lat: latitude,
        lng: longitude,
        accuracy: Math.max(0, accuracy || 0),
        speedKmh: kmh,
        heading:
          heading != null && heading >= 0 ? heading : undefined,
        recordedAt: Date.now(),
      };

      setLivePosition({ lat: latitude, lng: longitude });

      if (kmh != null) {
        setLiveSpeed(kmh);
      }

      const previous = lastSentRef.current;

      const shouldSend =
        !previous ||
        Date.now() - previous.at >= 15000 ||
        distanceMeters(previous.position, {
          lat: latitude,
          lng: longitude,
        }) >= 15;

      if (!shouldSend) return;

      lastSentRef.current = {
        at: Date.now(),
        position: { lat: latitude, lng: longitude },
      };

      try {
        if (!navigator.onLine) {
          throw new Error("Offline");
        }

        await sendPoint(routeId, point);
      } catch {
        try {
          const key = `lb-gps-queue-${routeId}`;
          const queue = JSON.parse(
            localStorage.getItem(key) || "[]"
          ) as GpsPoint[];

          queue.push(point);
          localStorage.setItem(
            key,
            JSON.stringify(queue.slice(-1000))
          );
        } catch {
          setGpsError(
            "Não foi possível armazenar a localização neste dispositivo."
          );
        }
      }
    },
    [sendPoint]
  );

  // Rastreamento automático enquanto a página estiver aberta.
  useEffect(() => {
    if (isAdmin || !trackingRoute?.id || !navigator.geolocation) {
      return;
    }

    const routeId = trackingRoute.id;

    void syncQueue(routeId);

    const watch = navigator.geolocation.watchPosition(
      (position) => void recordPosition(routeId, position),
      () =>
        setGpsError(
          "Permita o acesso à localização no navegador para compartilhar o GPS."
        ),
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      }
    );

    watchRef.current = watch;

    const onlineHandler = () => {
      setOnline(true);
      void syncQueue(routeId);
    };

    const offlineHandler = () => setOnline(false);

    window.addEventListener("online", onlineHandler);
    window.addEventListener("offline", offlineHandler);

    const interval = window.setInterval(
      () => void syncQueue(routeId),
      30000
    );

    return () => {
      navigator.geolocation.clearWatch(watch);
      watchRef.current = null;
      window.removeEventListener("online", onlineHandler);
      window.removeEventListener("offline", offlineHandler);
      window.clearInterval(interval);
    };
  }, [
    isAdmin,
    trackingRoute?.id,
    recordPosition,
    syncQueue,
  ]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    const previousTouch = document.body.style.touchAction;

    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";

    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMap();
    };

    window.addEventListener("keydown", escape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.touchAction = previousTouch;
      window.removeEventListener("keydown", escape);
    };
  }, [open, closeMap]);

  const selectedPoint =
    routeForMap?.pontos.find((point) => point.id === itemId) ??
    routeForMap?.pontos.find(
      (point) => point.id === routeForMap.activeItemId
    ) ??
    routeForMap?.pontos.find(
      (point) => point.status === "EM_ANDAMENTO"
    ) ??
    routeForMap?.pontos.find((point) => !point.entregue);

  const vehiclePosition =
    !isAdmin &&
    trackingRoute?.carregamentoId === carregamentoId &&
    livePosition
      ? livePosition
      : routeForMap?.currentLat != null &&
          routeForMap.currentLng != null
        ? {
            lat: routeForMap.currentLat,
            lng: routeForMap.currentLng,
          }
        : null;

  const apiSpeed = filterSpeed(
    routeForMap?.currentSpeedKmh
  );

  const displayedSpeed = liveSpeed ?? apiSpeed;

  // Consulta o nome da rua sem fazer requisições a cada atualização GPS.
  useEffect(() => {
    if (!open || !vehiclePosition) return;

    const previous = lastGeocodeRef.current;
    const now = Date.now();

    if (
      previous &&
      now - previous.at < 30000 &&
      distanceMeters(previous, vehiclePosition) < 150
    ) {
      return;
    }

    lastGeocodeRef.current = {
      ...vehiclePosition,
      at: now,
    };

    const controller = new AbortController();

    const timeout = window.setTimeout(async () => {
      try {
        const url = new URL(
          "https://nominatim.openstreetmap.org/reverse"
        );

        url.searchParams.set("format", "jsonv2");
        url.searchParams.set("lat", String(vehiclePosition.lat));
        url.searchParams.set("lon", String(vehiclePosition.lng));
        url.searchParams.set("zoom", "18");

        const response = await fetch(url.toString(), {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });

        if (!response.ok) return;

        const result = await response.json();
        const address = result.address ?? {};

        const street =
          address.road ||
          address.pedestrian ||
          address.residential ||
          address.footway ||
          address.neighbourhood ||
          address.suburb ||
          "";

        if (!controller.signal.aborted) {
          setStreetName(street);
        }
      } catch {
        // O mapa permanece funcional se a consulta falhar.
      }
    }, 1000);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [open, vehiclePosition?.lat, vehiclePosition?.lng]);

  const points: MapPoint[] = (
    routeVisible ? routeForMap?.pontos ?? [] : []
  )
    .filter(
      (point) =>
        point.lat != null &&
        point.lng != null &&
        !point.entregue
    )
    .map((point, index) => ({
      key: point.id,
      lat: point.lat as number,
      lng: point.lng as number,
      label: `${index + 1}. ${point.nome}`,
      ordem: index + 1,
      status: point.status,
      etaMin: point.rotaEtaMin,
    }));

  const vehicles: MapVehicle[] =
    vehiclePosition && routeForMap
      ? [
          {
            key: routeForMap.id,
            lat: vehiclePosition.lat,
            lng: vehiclePosition.lng,
            label: routeForMap.caminhao.placa,
            subtitle: routeForMap.motorista?.nome ?? "Motorista",
            online:
              Boolean(
                routeForMap.locationUpdatedAt &&
                  Date.now() -
                    new Date(routeForMap.locationUpdatedAt).getTime() <
                    180000
              ) || Boolean(livePosition),
            speedKmh: displayedSpeed,
            street: streetName || null,
          },
        ]
      : [];

  async function startNavigation() {
    if (!routeForMap || !selectedPoint || actionLoading) return;

    setActionLoading(true);
    setGpsError("");

    try {
      const response = await fetch(
        `/api/rotas/${encodeURIComponent(routeForMap.id)}/pontos/${encodeURIComponent(selectedPoint.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "iniciar" }),
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error || "Não foi possível iniciar o trajeto."
        );
      }

      setRouteVisible(true);
      setFocusToken((value) => value + 1);

      await loadRoutes();
    } catch (error) {
      setGpsError(
        error instanceof Error
          ? error.message
          : "Falha ao iniciar o trajeto."
      );
    } finally {
      setActionLoading(false);
    }
  }

  function cancelNavigation() {
    // Apenas esconde a rota no mapa. Não cancela a parada no servidor.
    setRouteVisible(false);
  }

  function openGoogleMaps() {
    if (
      !selectedPoint ||
      selectedPoint.lat == null ||
      selectedPoint.lng == null
    ) {
      return;
    }

    const destination = `${selectedPoint.lat},${selectedPoint.lng}`;
    const url =
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`;

    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[2147483000] flex flex-col bg-background">
      <header className="z-10 flex shrink-0 items-center gap-3 border-b bg-background/95 px-4 py-3 shadow-sm">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
          <Navigation className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">
            {selectedPoint?.nome ?? "Localização do carregamento"}
          </div>

          <div className="truncate text-xs text-muted-foreground">
            Caminhão: {routeForMap?.caminhao.placa ?? "Aguardando"}
            {selectedPoint?.rotaEtaMin != null
              ? ` · ETA ${selectedPoint.rotaEtaMin} min`
              : ""}
          </div>

          {routeForMap?.motorista?.nome && (
            <div className="truncate text-xs text-muted-foreground">
              Motorista: {routeForMap.motorista.nome}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={closeMap}
          aria-label="Fechar mapa"
          className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-muted"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="relative min-h-0 flex-1">
        {routeForMap ? (
          <MapView
            points={points}
            vehicles={vehicles}
            height="100%"
            navigationMode
            followVehicleKey={vehicles[0]?.key ?? null}
            followZoom={18}
            focusToken={focusToken}
            invalidateToken={focusToken}
            fitKey={routeForMap.id}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <MapPin className="h-10 w-10 text-muted-foreground" />

            <p className="font-medium">
              Localização ainda não disponível
            </p>

            <p className="max-w-sm text-sm text-muted-foreground">
              Não foi possível localizar este carregamento no monitoramento.
              Verifique se ele está ativo e atribuído ao motorista.
            </p>

            <button
              onClick={() => {
                setLoading(true);
                void loadRoutes().finally(() => setLoading(false));
              }}
              className="rounded-lg border px-4 py-2 text-sm font-medium"
            >
              {loading ? "Atualizando..." : "Tentar novamente"}
            </button>
          </div>
        )}

        {routeForMap && (
          <div className="absolute right-3 top-3 z-[500] flex flex-col items-end gap-2">
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-background/95 p-3 shadow-xl backdrop-blur-md">
              <div className="flex justify-center">
                <div className="rounded-md border-2 border-foreground/70 bg-background px-3 py-1 shadow-sm">
                  <span className="text-base font-black tracking-[0.16em] text-foreground">
                    {routeForMap.caminhao.placa || "---"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 64 44" className="h-12 w-12 overflow-visible" aria-label="Velocímetro">
                    <path
                      d="M8 36 A24 24 0 0 1 56 36"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                      opacity="0.2"
                    />
                    <path
                      d="M8 36 A24 24 0 0 1 56 36"
                      fill="none"
                      stroke={displayedSpeed != null && displayedSpeed > 100 ? "#dc2626" : "#2563eb"}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={`${Math.min(1, Math.max(0, (displayedSpeed ?? 0) / 160)) * 75.4} 100`}
                    />
                    <line
                      x1="32"
                      y1="36"
                      x2="32"
                      y2="13"
                      stroke={displayedSpeed != null && displayedSpeed > 100 ? "#dc2626" : "currentColor"}
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      transform={`rotate(${-90 + Math.min(160, Math.max(0, displayedSpeed ?? 0)) / 160 * 180} 32 36)`}
                    />
                    <circle cx="32" cy="36" r="3.5" fill="currentColor" />
                  </svg>
                </div>

                <div className="min-w-[70px]">
                  <div className={`text-2xl font-black leading-none tabular-nums ${
                    displayedSpeed != null && displayedSpeed > 100
                      ? "text-red-600"
                      : "text-foreground"
                  }`}>
                    {displayedSpeed != null ? Math.round(displayedSpeed) : "--"}
                  </div>
                  <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    km/h
                  </div>
                </div>
              </div>

              <div className="flex max-w-[210px] items-center gap-2 border-t border-border pt-2">
                <MapPin className="h-4 w-4 shrink-0 text-blue-600" />
                <span className="text-xs font-medium leading-tight text-foreground">
                  {streetName || "Localizando rua..."}
                </span>
              </div>

              <div className="flex items-center gap-2 border-t border-border pt-2 text-xs text-muted-foreground">
                {online ? (
                  <Navigation className="h-4 w-4 text-green-600" />
                ) : (
                  <WifiOff className="h-4 w-4 text-amber-600" />
                )}
                {online ? "Conectado" : "Sem internet · GPS salvo"}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFocusToken((value) => value + 1)}
              className="rounded-xl border border-border bg-background/95 px-3 py-2 text-xs font-medium text-foreground shadow-lg backdrop-blur"
            >
              Centralizar caminhão
            </button>
          </div>
        )}
      </div>

      {routeForMap && (
        <div className="z-10 flex shrink-0 flex-wrap items-center justify-center gap-2 border-t bg-background px-3 py-3">
          <button
            type="button"
            disabled={!selectedPoint || actionLoading}
            onClick={() => void startNavigation()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow disabled:opacity-50"
          >
            {actionLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Iniciar
          </button>

          <button
            type="button"
            disabled={!selectedPoint || selectedPoint.entregue || !canConclude}
            onClick={onConclude}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow disabled:opacity-50"
            title={
              !canConclude
                ? "Você não possui permissão para concluir entregas."
                : "Concluir entrega com foto e assinatura"
            }
          >
            <CheckCircle2 className="h-4 w-4" />
            Concluir
          </button>

          <button
            type="button"
            disabled={
              !selectedPoint ||
              selectedPoint.lat == null ||
              selectedPoint.lng == null
            }
            onClick={openGoogleMaps}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow disabled:opacity-50"
          >
            <ExternalLink className="h-4 w-4" />
            Maps
          </button>

          <button
            type="button"
            onClick={cancelNavigation}
            disabled={!routeVisible}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-red-500/40 px-4 text-sm font-semibold text-red-600 shadow disabled:opacity-50"
          >
            <Ban className="h-4 w-4" />
            Cancelar
          </button>
        </div>
      )}

      {gpsError && !isAdmin && (
        <div className="shrink-0 border-t bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-300">
          {gpsError}
        </div>
      )}

      {routeForMap && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t bg-background px-4 py-2 text-xs text-muted-foreground">
          <span>
            <MapPin className="mr-1 inline h-3.5 w-3.5" />
            {streetName || "Rua não identificada"}
          </span>

          {selectedPoint?.endereco && (
            <span>{selectedPoint.endereco}</span>
          )}
        </div>
      )}
    </div>,
    document.body
  );
}
