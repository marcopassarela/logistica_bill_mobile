"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Gauge,
  LocateFixed,
  MapPin,
  Navigation,
  Pencil,
  RefreshCw,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserAccess } from "@/components/layout/UserAccessContext";
import { fetchDrivingRoute, geocodeSearch, type LatLng } from "@/lib/routing";
import { parseCoordinatesFromLocation } from "@/lib/coords";
import type { MapPoint, MapVehicle } from "@/components/map/MapView";

const MapView = dynamic(() => import("@/components/map/MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[420px] items-center justify-center rounded-xl bg-muted">
      <Skeleton className="h-full w-full rounded-xl" />
    </div>
  ),
});

type Point = MapPoint & {
  id: string;
  nome: string;
  endereco: string | null;
  mapaUrl: string | null;
  mapaUrl2: string | null;
  status: string;
  rotaEtaMin: number | null;
  entregue: boolean;
};

type MonitoredRoute = {
  id: string;
  carregamentoId: string;
  nome: string;
  data: string;
  origem: string | null;
  destino: string | null;
  status: string;
  caminhao: { id: string; placa: string; marca: string | null; modelo: string | null };
  motorista: { id: string; nome: string } | null;
  currentLat: number | null;
  currentLng: number | null;
  currentSpeedKmh?: number | null;
  locationUpdatedAt: string | null;
  activeItemId: string | null;
  pontos: Point[];
};

function formatUpdated(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value))
    : "Ainda não compartilhada";
}

function formatSpeed(kmh: number | null | undefined) {
  if (kmh == null || Number.isNaN(kmh)) return "—";
  return `${Math.max(0, Math.round(kmh))} km/h`;
}

function haversineM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

async function reverseStreet(lat: number, lng: number): Promise<string | null> {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lng));
    url.searchParams.set("zoom", "18");
    url.searchParams.set("addressdetails", "1");
    const response = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      address?: { road?: string; pedestrian?: string; suburb?: string; neighbourhood?: string };
      name?: string;
      display_name?: string;
    };
    const road = data.address?.road || data.address?.pedestrian || data.name;
    const area = data.address?.suburb || data.address?.neighbourhood;
    if (road && area) return `${road} · ${area}`;
    if (road) return road;
    return data.display_name?.split(",").slice(0, 2).join(", ") ?? null;
  } catch {
    return null;
  }
}

export default function RotasPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { role, funcionarioId, can } = useUserAccess();
  const [routes, setRoutes] = useState<MonitoredRoute[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [resolved, setResolved] = useState<Record<string, LatLng>>({});
  const [routeGeometry, setRouteGeometry] = useState<[number, number][]>([]);
  const [previewGeometry, setPreviewGeometry] = useState<[number, number][]>([]);
  const [newLocation, setNewLocation] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [navigationMode, setNavigationMode] = useState(false);
  const autoOpenedRouteRef = useRef<string | null>(null);
  const [liveSpeedKmh, setLiveSpeedKmh] = useState<number | null>(null);
  const [liveStreet, setLiveStreet] = useState<string | null>(null);
  const [liveHeading, setLiveHeading] = useState<number | null>(null);
  const [livePosition, setLivePosition] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedVehicleKey, setSelectedVehicleKey] = useState<string | null>(null);
  const [focusToken, setFocusToken] = useState(0);
  const [portalReady, setPortalReady] = useState(false);
  const [viewportH, setViewportH] = useState(0);
  const [viewportW, setViewportW] = useState(0);
  const watchId = useRef<number | null>(null);
  const lastSent = useRef(0);
  const lastSentPos = useRef<{ lat: number; lng: number } | null>(null);
  const lastStreetAt = useRef(0);
  const lastStreetPos = useRef<{ lat: number; lng: number } | null>(null);

  // Motorista = qualquer usuário que não seja ADMIN (não depende de funcionarioId)
  const isAdmin = role === "ADMIN";
  const isDriver = role !== "ADMIN";

  const selected = routes.find((route) => route.id === selectedId) ?? routes[0] ?? null;
  const selectedPoint = selected?.pontos.find((point) => point.id === selectedPointId) ?? null;

  useEffect(() => {
    setPortalReady(true);
    const measure = () => {
      const h = window.visualViewport?.height ?? window.innerHeight;
      const w = window.visualViewport?.width ?? window.innerWidth;
      setViewportH(h);
      setViewportW(w);
    };
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
    };
  }, []);

  // Trava scroll do body no modo navegação (estilo Waze / Google Maps)
  useEffect(() => {
    if (!navigationMode) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouch = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouch;
      document.documentElement.style.overflow = "";
    };
  }, [navigationMode]);

  const mergeLocation = useCallback((rotaId: string, lat: number, lng: number, speedKmh?: number | null, at?: string) => {
    setRoutes((old) =>
      old.map((route) =>
        route.id === rotaId
          ? {
              ...route,
              currentLat: lat,
              currentLng: lng,
              currentSpeedKmh: speedKmh ?? route.currentSpeedKmh ?? null,
              locationUpdatedAt: at ?? new Date().toISOString(),
            }
          : route
      )
    );
  }, []);

  const load = useCallback(async (soft = false) => {
    if (!soft) setRefreshing(true);
    try {
      const carregamentoId = params.get("carregamentoId");
      const query = carregamentoId ? `&carregamentoId=${encodeURIComponent(carregamentoId)}` : "";
      const response = await fetch(`/api/rotas?monitoramento=true${query}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível carregar o monitoramento.");
      const data = (await response.json()) as MonitoredRoute[];

      if (soft) {
        setRoutes((prev) => {
          if (!prev.length) return data;
          const byId = new Map(data.map((r) => [r.id, r]));
          const merged = prev.map((r) => {
            const next = byId.get(r.id);
            if (!next) return r;
            return {
              ...r,
              currentLat: next.currentLat,
              currentLng: next.currentLng,
              currentSpeedKmh: next.currentSpeedKmh ?? r.currentSpeedKmh,
              locationUpdatedAt: next.locationUpdatedAt,
              pontos: next.pontos?.length ? next.pontos : r.pontos,
              status: next.status,
              activeItemId: next.activeItemId,
            };
          });
          // inclui rotas novas (ex.: ainda com GPS após finalizar)
          for (const item of data) {
            if (!merged.some((m) => m.id === item.id)) merged.push(item);
          }
          return merged;
        });
      } else {
        setRoutes(data);
        setSelectedId((current) => (current && data.some((item) => item.id === current) ? current : data[0]?.id ?? null));
        if (!data.length) setSelectedPointId(null);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar as rotas.");
    } finally {
      setRefreshing(false);
    }
  }, [params]);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const handler = (event: Event) => {
      const modules = (event as CustomEvent<{ modules?: string[] }>).detail?.modules ?? [];
      if (modules.includes("rotas") || modules.includes("carregamentos")) void load(true);
    };
    window.addEventListener("logistica:data-changed", handler);
    return () => window.removeEventListener("logistica:data-changed", handler);
  }, [load]);

  // ADM: poll leve a cada 10s (sem Ably)
  useEffect(() => {
    if (!isAdmin) return;
    const id = window.setInterval(() => void load(true), 10000);
    return () => window.clearInterval(id);
  }, [isAdmin, load]);

  useEffect(() => {
    const itemId = params.get("itemId");
    if (itemId && selected?.pontos.some((point) => point.id === itemId)) setSelectedPointId(itemId);
  }, [params, selected]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    const missing = selected.pontos.filter((point) => point.lat == null || point.lng == null);
    (async () => {
      for (const point of missing) {
        const direct = parseCoordinatesFromLocation(point.mapaUrl) ?? parseCoordinatesFromLocation(point.mapaUrl2);
        if (direct) {
          setResolved((old) => ({ ...old, [point.id]: direct }));
          continue;
        }
        const results = await geocodeSearch(point.endereco || point.nome);
        if (!cancelled && results[0]) setResolved((old) => ({ ...old, [point.id]: { lat: results[0].lat, lng: results[0].lng } }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const points = useMemo(
    () =>
      selected?.pontos
        .filter((point) => point.status !== "CANCELADA" && point.status !== "CONCLUIDA")
        .map((point, index) => {
          const coords = point.lat != null && point.lng != null ? { lat: point.lat, lng: point.lng } : resolved[point.id];
          const approximate = point.lat == null || point.lng == null;
          return coords
            ? {
                ...point,
                ...coords,
                approximate,
                key: point.id,
                ordem: index + 1,
                etaMin: point.rotaEtaMin,
                label: `${index + 1}. ${point.nome}${point.endereco ? ` — ${point.endereco}` : ""}`,
              }
            : null;
        })
        .filter((point): point is NonNullable<typeof point> => point !== null) ?? [],
    [selected, resolved]
  );

  const vehicles = useMemo<MapVehicle[]>(() => {
    const list = isDriver ? routes.filter((r) => r.id === selected?.id) : routes;

    const routeVehicles: MapVehicle[] = list
      .filter((route) =>
        (route.currentLat != null && route.currentLng != null) ||
        (isDriver && route.id === selected?.id && livePosition != null)
      )
      .map((route) => {
        const isSelected = route.id === selected?.id || route.id === selectedVehicleKey;
        return {
          key: route.id,
          lat: isSelected && isDriver && livePosition ? livePosition.lat : route.currentLat!,
          lng: isSelected && isDriver && livePosition ? livePosition.lng : route.currentLng!,
          label: route.caminhao.placa,
          subtitle: route.motorista?.nome ?? "Motorista não informado",
          online: route.locationUpdatedAt ? Date.now() - new Date(route.locationUpdatedAt).getTime() < 180000 : false,
          speedKmh: isSelected ? liveSpeedKmh ?? route.currentSpeedKmh ?? null : route.currentSpeedKmh ?? null,
          street: isSelected ? liveStreet : null,
          heading: isSelected ? liveHeading : null,
        };
      });

    if (isDriver && !selected && livePosition) {
      routeVehicles.push({
        key: "motorista-local",
        lat: livePosition.lat,
        lng: livePosition.lng,
        label: "SUA LOCALIZAÇÃO",
        subtitle: "Localização deste dispositivo",
        online: true,
        speedKmh: liveSpeedKmh,
        street: liveStreet,
        heading: liveHeading,
      });
    }

    return routeVehicles;
  }, [
    routes,
    isDriver,
    selected?.id,
    selectedVehicleKey,
    liveSpeedKmh,
    liveStreet,
    liveHeading,
    livePosition,
  ]);
  const origin =
    selected?.currentLat != null && selected.currentLng != null
      ? { lat: selected.currentLat, lng: selected.currentLng }
      : null;

  const target =
    points.find((point) => point.key === selectedPointId) ??
    points.find((point) => point.status === "EM_ANDAMENTO") ??
    null;const legKey = origin && target ? `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)};${target.lat.toFixed(4)},${target.lng.toFixed(4)}` : "";
  const previewStopsKey = points
    .filter((p) => p.status !== "CONCLUIDA" && p.status !== "CANCELADA")
    .map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`)
    .join(";");

  useEffect(() => {
    let cancelled = false;
    if (!origin || !target) {
      setRouteGeometry([]);
      return;
    }
    fetchDrivingRoute([origin, { lat: target.lat, lng: target.lng }]).then((result) => {
      if (!cancelled) setRouteGeometry(result?.geometry ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [legKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    if (navigationMode && isDriver) {
      setPreviewGeometry([]);
      return;
    }
    const stops = previewStopsKey
      ? previewStopsKey.split(";").map((pair) => {
          const [lat, lng] = pair.split(",").map(Number);
          return { lat, lng };
        })
      : [];
    if (stops.length < 2) {
      setPreviewGeometry([]);
      return;
    }
    fetchDrivingRoute(stops).then((result) => {
      if (!cancelled) setPreviewGeometry(result?.geometry ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [previewStopsKey, navigationMode, isDriver]);

  useEffect(() => {
    setNewLocation(null);
  }, [selectedPointId, selectedId]);

  useEffect(() => {
  if (!selected || !isDriver) return;

  const active = selected.pontos.some(
    (p) => p.status === "EM_ANDAMENTO"
  );

  if (active && autoOpenedRouteRef.current !== selected.id) {
    autoOpenedRouteRef.current = selected.id;
    setNavigationMode(true);
  }
}, [selected, isDriver]);

  useEffect(() => {
    if (!sharing || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const request = () => {
      if (document.visibilityState === "visible") {
        navigator.wakeLock
          .request("screen")
          .then((value) => {
            lock = value;
          })
          .catch(() => {});
      }
    };
    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [sharing]);

  async function maybeUpdateStreet(lat: number, lng: number) {
    const now = Date.now();
    const prev = lastStreetPos.current;
    const movedEnough = !prev || haversineM(prev, { lat, lng }) > 40;
    if (!movedEnough && now - lastStreetAt.current < 60000) return;
    lastStreetAt.current = now;
    lastStreetPos.current = { lat, lng };
    const street = await reverseStreet(lat, lng);
    if (street) setLiveStreet(street);
  }

  async function updateLocation(position: GeolocationPosition) {
    const { latitude, longitude, speed, heading, accuracy } = position.coords;
    const kmh = speed != null && speed >= 0 ? speed * 3.6 : null;

    if (kmh != null) setLiveSpeedKmh(kmh);
    if (heading != null && heading >= 0) setLiveHeading(heading);

    setLivePosition({ lat: latitude, lng: longitude });
    void maybeUpdateStreet(latitude, longitude);

    if (!selected) return;

    mergeLocation(selected.id, latitude, longitude, kmh);

    const now = Date.now();
    const prev = lastSentPos.current;
    const moved = !prev || haversineM(prev, { lat: latitude, lng: longitude }) >= 15;
    const timedOut = now - lastSent.current >= 15000;
    if (!moved && !timedOut) return;

    lastSent.current = now;
    lastSentPos.current = { lat: latitude, lng: longitude };

    try {
      const payload = {
        lat: latitude,
        lng: longitude,
        accuracy,
        speedKmh: kmh != null ? Math.round(kmh * 10) / 10 : undefined,
        heading: heading != null && heading >= 0 ? heading : undefined,
      };

      const response = await fetch(`/api/rotas/${selected.id}/localizacao`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) throw new Error("Falha ao enviar GPS.");
    } catch {
      try {
        const key = `lb-gps-queue-${selected.id}`;
        const queue = JSON.parse(localStorage.getItem(key) || "[]") as Array<{
          lat: number;
          lng: number;
          accuracy: number;
          speedKmh?: number;
          heading?: number;
          recordedAt: number;
        }>;

        queue.push({
          lat: latitude,
          lng: longitude,
          accuracy,
          speedKmh: kmh != null ? Math.round(kmh * 10) / 10 : undefined,
          heading: heading != null && heading >= 0 ? heading : undefined,
          recordedAt: Date.now(),
        });

        localStorage.setItem(key, JSON.stringify(queue.slice(-1000)));
      } catch {
        /* armazenamento local indisponível */
      }
    }
  }
  // GPS do motorista: continua enquanto a página estiver aberta, mesmo após concluir/cancelar todas
  useEffect(() => {
    if (!isDriver) return;
    if (!navigator.geolocation) {
      setError("Este dispositivo não oferece geolocalização.");
      return;
    }
    if (watchId.current != null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    watchId.current = navigator.geolocation.watchPosition(
      (position) => void updateLocation(position),
      () => {
        setSharing(false);
        setError("Permita o acesso à localização para acompanhar o caminhão em tempo real.");
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
    setSharing(true);
    return () => {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
      setSharing(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDriver, selected?.id]);

  useEffect(
    () => () => {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    },
    []
  );

  useEffect(() => {
    if (!isDriver || !selected?.id) return;

    let syncing = false;
    const key = `lb-gps-queue-${selected.id}`;

    const syncQueue = async () => {
      if (syncing || !navigator.onLine) return;
      syncing = true;

      try {
        while (navigator.onLine) {
          const queue = JSON.parse(localStorage.getItem(key) || "[]") as Array<{
            lat: number;
            lng: number;
            accuracy: number;
            speedKmh?: number;
            heading?: number;
            recordedAt?: number;
          }>;

          if (!queue.length) break;

          const point = queue[0];
          const response = await fetch(`/api/rotas/${selected.id}/localizacao`, {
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

          if (!response.ok) break;

          const current = JSON.parse(localStorage.getItem(key) || "[]");
          current.shift();
          localStorage.setItem(key, JSON.stringify(current));
        }
      } catch {
        /* mantém a fila para nova tentativa */
      } finally {
        syncing = false;
      }
    };

    window.addEventListener("online", syncQueue);
    void syncQueue();
    const interval = window.setInterval(syncQueue, 30000);

    return () => {
      window.removeEventListener("online", syncQueue);
      window.clearInterval(interval);
    };
  }, [isDriver, selected?.id]);

  async function patchPoint(pointId: string, body: Record<string, unknown>) {
    if (!selected) return false;
    setBusy(true);
    try {
      const response = await fetch(`/api/rotas/${selected.id}/pontos/${pointId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error || "Não foi possível atualizar a parada.");
        return false;
      }
      setResolved((old) => {
        const next = { ...old };
        delete next[pointId];
        return next;
      });
      setError(null);
      await load(false);
      return true;
    } catch {
      setError("Sem conexão. Tente novamente.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function actionPoint(action: "iniciar" | "cancelar" | "concluir") {
    if (!selected || !selectedPoint) return;

    // Navegação em rota dedicada /navegacao (tela 100% real, fora do layout do dashboard)
    if (action === "iniciar") {
      let etaMin: number | null = null;
      try {
        const targetPoint = points.find((point) => point.key === selectedPoint.id);
        if (origin && targetPoint) {
          const result = await fetchDrivingRoute([origin, { lat: targetPoint.lat, lng: targetPoint.lng }]);
          etaMin = result ? Math.round(result.durationMin) : null;
        }
      } catch {
        etaMin = null;
      }
      // marca parada e já abre a tela cheia nativa
      void patchPoint(selectedPoint.id, { action, etaMin });
      router.push(`/navegacao?rotaId=${encodeURIComponent(selected.id)}&itemId=${encodeURIComponent(selectedPoint.id)}`);
      return;
    }

    if (action === "concluir" || action === "cancelar") {
      setNavigationMode(false);
    }

    // Sem avisos de "Trajeto iniciado / ETA / Parada cancelada"
    await patchPoint(selectedPoint.id, { action, etaMin: null });
  }

  function navigationUrl(point: Point) {
    const link = [point.mapaUrl, point.mapaUrl2].find((value) => value && /^https?:\/\//i.test(value));
    if (link) return link;
    const coords = points.find((p) => p.key === point.id);
    return coords && !(coords as { approximate?: boolean }).approximate
      ? `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`
      : null;
  }

  function onVehicleClick(vehicle: MapVehicle) {
    setSelectedId(vehicle.key);
    setSelectedVehicleKey(vehicle.key);
    setFocusToken((n) => n + 1);
    const route = routes.find((r) => r.id === vehicle.key);
    if (route?.currentSpeedKmh != null) setLiveSpeedKmh(route.currentSpeedKmh);
  }

  function focusTruck() {
    if (!selected) return;
    // Motorista: abre navegação real em tela cheia
    if (isDriver) {
      const active = selected.pontos.find((p) => p.status === "EM_ANDAMENTO") ?? selected.pontos[0];
      const q = active ? `&itemId=${encodeURIComponent(active.id)}` : "";
      router.push(`/navegacao?rotaId=${encodeURIComponent(selected.id)}${q}`);
      return;
    }
    setSelectedVehicleKey(selected.id);
    setNavigationMode(true);
    setFocusToken((n) => n + 1);
  }

  const followKey =
    navigationMode || focusToken > 0
      ? selected?.id ?? selectedVehicleKey ?? (isDriver && !selected ? "motorista-local" : null)
      : selectedVehicleKey ?? (isDriver && !selected ? "motorista-local" : null);
  const displaySpeed =
    selectedVehicleKey && selectedVehicleKey !== selected?.id
      ? routes.find((r) => r.id === selectedVehicleKey)?.currentSpeedKmh ?? null
      : liveSpeedKmh ?? selected?.currentSpeedKmh ?? null;
  const displayPlate =
    selectedVehicleKey && selectedVehicleKey !== selected?.id
      ? routes.find((r) => r.id === selectedVehicleKey)?.caminhao.placa
      : selected?.caminhao.placa;
  const displayStreet = selectedVehicleKey === selected?.id || !selectedVehicleKey ? liveStreet : null;

  const mapProps = {
    points,
    vehicles,
    routeGeometry,
    previewGeometry: isDriver && navigationMode ? ([] as [number, number][]) : previewGeometry,
    fitKey: selected?.id,
    navigationMode,
    followVehicleKey: followKey,
    followZoom: 18,
    focusToken,
    invalidateToken: focusToken + (navigationMode ? 1000 : 0),
    onPointClick: (point: MapPoint) => setSelectedPointId(point.key ?? null),
    onVehicleClick,
  };

  // Overlay nativo: 100vw x 100dvh, portal no body — estilo Google Maps / Waze
  const fullscreenOverlay =
    portalReady && navigationMode
      ? createPortal(
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: viewportW ? `${viewportW}px` : "100vw",
              height: viewportH ? `${viewportH}px` : "100dvh",
              zIndex: 2147483000,
              display: "flex",
              flexDirection: "column",
              background: "#0f172a",
              margin: 0,
              padding: 0,
              overflow: "hidden",
            }}
          >
            {/* HUD topo */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                zIndex: 10,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 8,
                padding: "max(12px, env(safe-area-inset-top)) 12px 0 12px",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  pointerEvents: "auto",
                  maxWidth: "78%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                  borderRadius: 16,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "rgba(15,23,42,0.92)",
                  color: "#fff",
                  padding: "10px 14px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "ui-monospace, monospace", fontWeight: 800, fontSize: 14 }}>
                  <Truck className="h-4 w-4" style={{ color: "#38bdf8" }} />
                  {selected?.caminhao.placa ?? "—"}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, fontSize: 12, color: "#cbd5e1" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700, color: "#fff", fontSize: 15 }}>
                    <Gauge className="h-3.5 w-3.5" />
                    {formatSpeed(displaySpeed)}
                  </span>
                  {liveStreet && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 0 }}>
                      <MapPin className="h-3.5 w-3.5" style={{ flexShrink: 0 }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{liveStreet}</span>
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNavigationMode(false)}
                aria-label="Fechar navegação"
                style={{
                  pointerEvents: "auto",
                  width: 44,
                  height: 44,
                  borderRadius: 999,
                  border: "none",
                  background: "rgba(15,23,42,0.92)",
                  color: "#fff",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* MAPA — ocupa 100% da tela */}
            <div style={{ flex: 1, minHeight: 0, width: "100%", height: "100%", position: "relative" }}>
              <div style={{ position: "absolute", inset: 0 }}>
                <MapView key={`nav-${focusToken}`} {...mapProps} height="100%" />
              </div>
            </div>

            {/* Barra inferior (cliente atual) */}
            {selectedPoint && (
              <div
                style={{
                  zIndex: 10,
                  borderTop: "1px solid rgba(255,255,255,0.1)",
                  background: "rgba(15,23,42,0.96)",
                  color: "#fff",
                  padding: "12px 14px max(12px, env(safe-area-inset-bottom)) 14px",
                  boxShadow: "0 -8px 28px rgba(0,0,0,0.35)",
                }}
              >
                <p style={{ margin: 0, fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedPoint.nome}
                </p>
                {selectedPoint.endereco && (
                  <p style={{ margin: "2px 0 0", fontSize: 12, color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {selectedPoint.endereco}
                  </p>
                )}
                <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {selectedPoint.status === "EM_ANDAMENTO" && (
                    <Button type="button" size="sm" disabled={busy} onClick={() => void actionPoint("concluir")}>
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      Concluir
                    </Button>
                  )}
                  {selectedPoint.status === "EM_ANDAMENTO" && (
                    <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void actionPoint("cancelar")}>
                      <XCircle className="mr-1 h-3.5 w-3.5" />
                      Cancelar
                    </Button>
                  )}
                  {navigationUrl(selectedPoint) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="border-white/20 bg-transparent text-white hover:bg-white/10"
                      onClick={() => window.open(navigationUrl(selectedPoint)!, "_blank", "noopener")}
                    >
                      <ExternalLink className="mr-1 h-3.5 w-3.5" />
                      Maps
                    </Button>
                  )}
                  {selectedPoint.rotaEtaMin != null && selectedPoint.status === "EM_ANDAMENTO" && (
                    <span style={{ marginLeft: "auto", alignSelf: "center", fontSize: 12, color: "#94a3b8", display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Clock3 className="h-3.5 w-3.5" />
                      {selectedPoint.rotaEtaMin} min
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  if (!can("rotas.visualizar")) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6">
        <div className="max-w-md rounded-xl border bg-card p-6 text-center">
          <h2 className="text-lg font-semibold">Acesso não autorizado</h2>
          <p className="mt-2 text-sm text-muted-foreground">Você não possui permissão para visualizar a aba Rotas.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="w-full space-y-4 overflow-x-clip">
      {fullscreenOverlay}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rotas</h1>
          <p className="text-muted-foreground">
            {isDriver
              ? "Conduza as entregas com foco no seu caminhão e no próximo cliente."
              : "Monitore a frota em tempo real e acompanhe cada entrega."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selected && (
            <Button type="button" variant={navigationMode ? "default" : "outline"} size="sm" onClick={focusTruck}>
              <Navigation className="mr-2 h-4 w-4" />
              Focar no caminhão
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => void load(false)} disabled={refreshing}>
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      {/* Painel de telemetria — visível no desktop ao clicar no caminhão */}
      {(selected || selectedVehicleKey) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-sm">
          <div className="flex items-center gap-2 font-mono font-bold">
            <Truck className="h-4 w-4 text-primary" />
            {displayPlate ?? "—"}
          </div>
          <div className="flex items-center gap-1.5">
            <Gauge className="h-3.5 w-3.5 text-muted-foreground" />
            <span className={`text-base font-bold tabular-nums ${displaySpeed != null && displaySpeed > 100 ? "text-red-500" : ""}`}>{formatSpeed(displaySpeed)}</span>
          </div>
          {displayStreet && (
            <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{displayStreet}</span>
            </div>
          )}
          <Badge
            variant={
              sharing ||
              (selected?.locationUpdatedAt && Date.now() - new Date(selected.locationUpdatedAt).getTime() < 180000)
                ? "success"
                : "secondary"
            }
          >
            {sharing
              ? "GPS ativo"
              : selected?.locationUpdatedAt && Date.now() - new Date(selected.locationUpdatedAt).getTime() < 180000
                ? "Online"
                : "Aguardando GPS"}
          </Badge>
          {selected?.locationUpdatedAt && (
            <span className="text-xs text-muted-foreground">Atualizado: {formatUpdated(selected.locationUpdatedAt)}</span>
          )}
        </div>
      )}

      <div className={`isolate grid min-w-0 grid-cols-1 gap-4 ${isAdmin ? "lg:grid-cols-[minmax(0,1fr)_360px]" : "lg:grid-cols-[minmax(0,1fr)_340px]"}`}>
        <Card className="relative z-0 min-w-0 overflow-hidden">
          <CardHeader className="border-b py-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4" />
              Mapa operacional
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[480px] p-0 sm:h-[640px]">
            {navigationMode ? (
              <div className="flex h-full items-center justify-center bg-slate-900 text-sm text-slate-300">
                Navegação em tela cheia…
              </div>
            ) : (
              <MapView {...mapProps} height="100%" />
            )}
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-4">
          {isAdmin && (
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Truck className="h-4 w-4" />
                  Caminhões em rota
                  <Badge variant="secondary">{routes.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {routes.length === 0 ? (
                  <p className="py-5 text-center text-sm text-muted-foreground">Nenhum carregamento ativo foi encontrado.</p>
                ) : (
                  routes.map((route) => (
                    <button
                      type="button"
                      key={route.id}
                      onClick={() => {
                        setNewLocation(null);
                        setSelectedId(route.id);
                        setSelectedPointId(null);
                        setSelectedVehicleKey(route.id);
                        setLiveSpeedKmh(route.currentSpeedKmh ?? null);
                        setFocusToken((n) => n + 1);
                      }}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        selected?.id === route.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono font-bold">{route.caminhao.placa}</p>
                          <p className="text-sm">{route.motorista?.nome ?? "Motorista não informado"}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <Badge
                            variant={
                              route.locationUpdatedAt && Date.now() - new Date(route.locationUpdatedAt).getTime() < 180000
                                ? "success"
                                : "secondary"
                            }
                          >
                            {route.locationUpdatedAt && Date.now() - new Date(route.locationUpdatedAt).getTime() < 180000
                              ? "Online"
                              : "Aguardando GPS"}
                          </Badge>
                          <span className="text-sm font-bold tabular-nums text-foreground">
                            {formatSpeed(route.currentSpeedKmh)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {route.pontos.length} clientes · {formatUpdated(route.locationUpdatedAt)}
                      </p>
                      <p className="mt-1 truncate text-xs font-medium text-foreground">
                        <strong>Em atendimento:</strong>{" "}
                        {route.pontos.find((point) => point.id === route.activeItemId)?.nome ??
                          route.pontos.find((point) => point.status === "EM_ANDAMENTO")?.nome ??
                          "Nenhum cliente em andamento"}
                      </p>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {selected && (
            <Card>
              <CardHeader className="py-3">
                <CardTitle className="text-base">{selected.caminhao.placa} · clientes da rota</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-lg bg-muted/40 p-3 text-sm">
                  <p>
                    <strong>Motorista:</strong> {selected.motorista?.nome ?? "Não informado"}
                  </p>
                  <p>
                    <strong>Trajeto:</strong> {selected.origem || "Origem não informada"} → {selected.destino || "Destino não informado"}
                  </p>
                  {isDriver && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700">
                      <LocateFixed className="h-3.5 w-3.5" />
                      {sharing ? "GPS compartilhado (continua após concluir)" : "Aguardando permissão do GPS"}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  {selected.pontos.map((point, index) => {
                    const isActive = selectedPointId === point.id;
                    const eta = point.rotaEtaMin;
                    return (
                      <button
                        type="button"
                        key={point.id}
                        onClick={() => setSelectedPointId(point.id)}
                        className={`w-full rounded-lg border p-3 text-left transition ${
                          isActive ? "border-primary bg-primary/5" : "hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {index + 1}. {point.nome}
                            </p>
                            {point.endereco && <p className="truncate text-xs text-muted-foreground">{point.endereco}</p>}
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <Badge
                              variant={
                                point.status === "CONCLUIDA"
                                  ? "success"
                                  : point.status === "EM_ANDAMENTO"
                                    ? "default"
                                    : point.status === "CANCELADA"
                                      ? "secondary"
                                      : "outline"
                              }
                            >
                              {point.status === "EM_ANDAMENTO"
                                ? "Em trajeto"
                                : point.status === "CONCLUIDA"
                                  ? "Concluída"
                                  : point.status === "CANCELADA"
                                    ? "Cancelada"
                                    : "Pendente"}
                            </Badge>
                            {eta != null && point.status !== "CONCLUIDA" && (
                              <span className="flex items-center gap-0.5 text-[11px] font-semibold text-muted-foreground">
                                <Clock3 className="h-3 w-3" />
                                {eta} min
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedPoint && (
                  <div className="rounded-lg border bg-background p-3">
                    <p className="font-medium">{selectedPoint.nome}</p>
                    {selectedPoint.endereco && <p className="text-xs text-muted-foreground">{selectedPoint.endereco}</p>}

                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedPoint.status !== "CONCLUIDA" && selectedPoint.status !== "EM_ANDAMENTO" && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            if (!selected || !selectedPoint) return;
                            // Vai direto para a página de navegação em tela cheia
                            void actionPoint("iniciar");
                          }}
                        >
                          <Navigation className="mr-1 h-3.5 w-3.5" />
                          Iniciar trajeto
                        </Button>
                      )}
                      {selectedPoint.status === "EM_ANDAMENTO" && (
                        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void actionPoint("concluir")}>
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Concluir
                        </Button>
                      )}
                      {selectedPoint.status !== "CONCLUIDA" &&
                        selectedPoint.status !== "CANCELADA" &&
                        (selectedPoint.status === "EM_ANDAMENTO" || isAdmin) && (
                          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void actionPoint("cancelar")}>
                            <XCircle className="mr-1 h-3.5 w-3.5" />
                            Cancelar
                          </Button>
                        )}
                      {navigationUrl(selectedPoint) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(navigationUrl(selectedPoint)!, "_blank", "noopener")}
                        >
                          <ExternalLink className="mr-1 h-3.5 w-3.5" />
                          Google Maps
                        </Button>
                      )}
                    </div>

                    {isAdmin && (
                      <div className="mt-3 space-y-2 border-t pt-3">
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy || selected.pontos[0]?.id === selectedPoint.id}
                            onClick={() => void patchPoint(selectedPoint.id, { action: "mover", direcao: -1 })}
                          >
                            <ArrowUp className="mr-1 h-3.5 w-3.5" />
                            Subir
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy || selected.pontos[selected.pontos.length - 1]?.id === selectedPoint.id}
                            onClick={() => void patchPoint(selectedPoint.id, { action: "mover", direcao: 1 })}
                          >
                            <ArrowDown className="mr-1 h-3.5 w-3.5" />
                            Descer
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setNewLocation(newLocation === null ? selectedPoint.mapaUrl ?? "" : null)}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            Editar local
                          </Button>
                        </div>
                        {newLocation !== null && (
                          <div className="flex gap-2">
                            <input
                              value={newLocation}
                              onChange={(event) => setNewLocation(event.target.value)}
                              placeholder="Link do Google Maps ou lat, lng"
                              className="min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy || newLocation.trim().length < 5}
                              onClick={async () => {
                                if (await patchPoint(selectedPoint.id, { action: "localizacao", mapaUrl: newLocation.trim() }))
                                  setNewLocation(null);
                              }}
                            >
                              Salvar
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    {selectedPoint.status === "EM_ANDAMENTO" && selectedPoint.rotaEtaMin != null && (
                      <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock3 className="h-3.5 w-3.5" />
                        {selectedPoint.rotaEtaMin} min
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
