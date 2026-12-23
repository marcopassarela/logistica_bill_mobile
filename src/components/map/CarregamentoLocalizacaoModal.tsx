"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, MapPin, Navigation, Gauge, Clock, Loader2, WifiOff } from "lucide-react";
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
  caminhao: { id: string; placa: string; marca?: string | null; modelo?: string | null };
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
};

type GpsPoint = {
  lat: number;
  lng: number;
  accuracy: number;
  speedKmh?: number;
  heading?: number;
  recordedAt: number;
};

function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (v: number) => v * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function CarregamentoLocalizacaoModal({
  open, onClose, carregamentoId, itemId, role,
}: Props) {
  const isAdmin = role === "ADMIN";
  const [routes, setRoutes] = useState<MonitoredRoute[]>([]);
  const [livePosition, setLivePosition] = useState<{ lat: number; lng: number } | null>(null);
  const [liveSpeed, setLiveSpeed] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState("");
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(true);
  const [focusToken, setFocusToken] = useState(0);
  const watchRef = useRef<number | null>(null);
  const lastSentRef = useRef<{ at: number; position: { lat: number; lng: number } } | null>(null);
  const syncingRef = useRef(false);

  const loadRoutes = useCallback(async () => {
    try {
      const response = await fetch("/api/rotas?monitoramento=true", { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível consultar as rotas.");
      const data = await response.json() as MonitoredRoute[];
      setRoutes(Array.isArray(data) ? data : []);
      setOnline(navigator.onLine);
      setGpsError("");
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
      routes.find((route) => route.carregamentoId && route.status !== "CANCELADA") ??
      null,
    [routes]
  );

  const selectedRoute = useMemo(
    () => routes.find((route) => route.carregamentoId === carregamentoId) ?? null,
    [routes, carregamentoId]
  );

  const trackingRoute = isAdmin ? null : driverRoute;
  const routeForMap = selectedRoute;

  const sendPoint = useCallback(async (routeId: string, point: GpsPoint) => {
    const response = await fetch(`/api/rotas/${encodeURIComponent(routeId)}/localizacao`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lat: point.lat,
        lng: point.lng,
        accuracy: point.accuracy,
        speedKmh: point.speedKmh,
        heading: point.heading,
      }),
    });
    if (!response.ok) throw new Error("Falha ao sincronizar GPS.");
  }, []);

  const syncQueue = useCallback(async (routeId: string) => {
    if (syncingRef.current || !navigator.onLine) return;
    syncingRef.current = true;
    const key = `lb-gps-queue-${routeId}`;
    try {
      while (navigator.onLine) {
        const queue = JSON.parse(localStorage.getItem(key) || "[]") as GpsPoint[];
        if (!queue.length) break;
        try {
          await sendPoint(routeId, queue[0]);
        } catch {
          break;
        }
        const current = JSON.parse(localStorage.getItem(key) || "[]") as GpsPoint[];
        current.shift();
        localStorage.setItem(key, JSON.stringify(current));
      }
    } catch {
      // A fila permanece armazenada para nova tentativa.
    } finally {
      syncingRef.current = false;
    }
  }, [sendPoint]);

  const recordPosition = useCallback(async (
    routeId: string,
    position: GeolocationPosition
  ) => {
    const { latitude, longitude, accuracy, speed, heading } = position.coords;
    const kmh = speed != null && speed >= 0 ? Math.round(speed * 36) / 10 : undefined;
    const point: GpsPoint = {
      lat: latitude,
      lng: longitude,
      accuracy: Math.max(0, accuracy || 0),
      speedKmh: kmh,
      heading: heading != null && heading >= 0 ? heading : undefined,
      recordedAt: Date.now(),
    };

    setLivePosition({ lat: latitude, lng: longitude });
    if (kmh != null) setLiveSpeed(kmh);

    const previous = lastSentRef.current;
    const shouldSend = !previous ||
      Date.now() - previous.at >= 15000 ||
      distanceMeters(previous.position, { lat: latitude, lng: longitude }) >= 15;

    if (!shouldSend) return;

    lastSentRef.current = {
      at: Date.now(),
      position: { lat: latitude, lng: longitude },
    };

    try {
      if (!navigator.onLine) throw new Error("Offline");
      await sendPoint(routeId, point);
    } catch {
      try {
        const key = `lb-gps-queue-${routeId}`;
        const queue = JSON.parse(localStorage.getItem(key) || "[]") as GpsPoint[];
        queue.push(point);
        localStorage.setItem(key, JSON.stringify(queue.slice(-1000)));
      } catch {
        setGpsError("Não foi possível armazenar a localização neste dispositivo.");
      }
    }
  }, [sendPoint]);

  // Rastreamento automático enquanto a página de Carregamentos estiver aberta.
  useEffect(() => {
    if (isAdmin || !trackingRoute?.id || !navigator.geolocation) return;

    const routeId = trackingRoute.id;
    void syncQueue(routeId);

    const watch = navigator.geolocation.watchPosition(
      (position) => void recordPosition(routeId, position),
      () => setGpsError("Permita o acesso à localização no navegador para compartilhar o GPS."),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
    watchRef.current = watch;

    const onlineHandler = () => {
      setOnline(true);
      void syncQueue(routeId);
    };
    const offlineHandler = () => setOnline(false);
    window.addEventListener("online", onlineHandler);
    window.addEventListener("offline", offlineHandler);
    const interval = window.setInterval(() => void syncQueue(routeId), 30000);

    return () => {
      navigator.geolocation.clearWatch(watch);
      watchRef.current = null;
      window.removeEventListener("online", onlineHandler);
      window.removeEventListener("offline", offlineHandler);
      window.clearInterval(interval);
    };
  }, [isAdmin, trackingRoute?.id, recordPosition, syncQueue]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousTouch = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.touchAction = previousTouch;
      window.removeEventListener("keydown", escape);
    };
  }, [open, onClose]);

  const selectedPoint = routeForMap?.pontos.find((point) => point.id === itemId) ??
    routeForMap?.pontos.find((point) => point.id === routeForMap.activeItemId) ??
    routeForMap?.pontos.find((point) => point.status === "EM_ANDAMENTO") ??
    routeForMap?.pontos.find((point) => !point.entregue);

  const vehiclePosition = !isAdmin && trackingRoute?.carregamentoId === carregamentoId && livePosition
    ? livePosition
    : routeForMap?.currentLat != null && routeForMap.currentLng != null
      ? { lat: routeForMap.currentLat, lng: routeForMap.currentLng }
      : null;

  const points: MapPoint[] = (routeForMap?.pontos ?? [])
    .filter((point) => point.lat != null && point.lng != null && !point.entregue)
    .map((point, index) => ({
      key: point.id,
      lat: point.lat as number,
      lng: point.lng as number,
      label: `${index + 1}. ${point.nome}`,
      ordem: index + 1,
      status: point.status,
      etaMin: point.rotaEtaMin,
    }));

  const vehicles: MapVehicle[] = vehiclePosition && routeForMap ? [{
    key: routeForMap.id,
    lat: vehiclePosition.lat,
    lng: vehiclePosition.lng,
    label: routeForMap.caminhao.placa,
    subtitle: routeForMap.motorista?.nome ?? "Motorista",
    online: Boolean(routeForMap.locationUpdatedAt &&
      Date.now() - new Date(routeForMap.locationUpdatedAt).getTime() < 180000) || Boolean(livePosition),
    speedKmh: liveSpeed ?? routeForMap.currentSpeedKmh ?? null,
  }] : [];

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
            {routeForMap?.caminhao.placa ?? "Aguardando informações do caminhão"}
            {selectedPoint?.rotaEtaMin != null ? ` · ETA ${selectedPoint.rotaEtaMin} min` : ""}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar mapa"
          className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-muted">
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
            <p className="font-medium">Localização ainda não disponível</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Não foi possível localizar este carregamento no monitoramento. Verifique se ele está ativo e atribuído ao motorista.
            </p>
            <button onClick={() => { setLoading(true); void loadRoutes().finally(() => setLoading(false)); }}
              className="rounded-lg border px-4 py-2 text-sm font-medium">
              {loading ? "Atualizando..." : "Tentar novamente"}
            </button>
          </div>
        )}

        <div className="absolute bottom-4 left-3 right-3 z-[500] flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border bg-background/95 px-3 py-2 text-xs shadow-lg">
            <Gauge className="h-4 w-4 text-blue-600" />
            {liveSpeed ?? routeForMap?.currentSpeedKmh != null ? `${Math.round(liveSpeed ?? routeForMap?.currentSpeedKmh ?? 0)} km/h` : "Velocidade indisponível"}
          </div>
          <div className="flex items-center gap-2 rounded-xl border bg-background/95 px-3 py-2 text-xs shadow-lg">
            {online ? <Navigation className="h-4 w-4 text-green-600" /> : <WifiOff className="h-4 w-4 text-amber-600" />}
            {online ? "Conectado" : "Sem internet · GPS salvo"}
          </div>
          <button onClick={() => setFocusToken((value) => value + 1)}
            className="ml-auto rounded-xl border bg-background/95 px-3 py-2 text-xs font-medium shadow-lg">
            Centralizar caminhão
          </button>
        </div>
      </div>

      {gpsError && !isAdmin && (
        <div className="shrink-0 border-t bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-300">
          {gpsError}
        </div>
      )}
      {selectedPoint?.endereco && (
        <div className="shrink-0 border-t bg-background px-4 py-2 text-xs text-muted-foreground">
          <MapPin className="mr-1 inline h-3.5 w-3.5" />
          {selectedPoint.endereco}
        </div>
      )}
    </div>,
    document.body
  );
}