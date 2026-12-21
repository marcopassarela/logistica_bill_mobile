"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Route as RouteIcon,
  Truck,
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

/** Reverse geocode leve (Nominatim) — só quando a posição muda de forma relevante. */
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
      address?: { road?: string; pedestrian?: string; suburb?: string; neighbourhood?: string; city_district?: string };
      name?: string;
      display_name?: string;
    };
    const road = data.address?.road || data.address?.pedestrian || data.name;
    const area = data.address?.suburb || data.address?.neighbourhood || data.address?.city_district;
    if (road && area) return `${road} · ${area}`;
    if (road) return road;
    return data.display_name?.split(",").slice(0, 2).join(", ") ?? null;
  } catch {
    return null;
  }
}

export default function RotasPage() {
  const params = useSearchParams();
  const { role, funcionarioId } = useUserAccess();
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
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [navigationMode, setNavigationMode] = useState(false);
  const [liveSpeedKmh, setLiveSpeedKmh] = useState<number | null>(null);
  const [liveStreet, setLiveStreet] = useState<string | null>(null);
  const [selectedVehicleKey, setSelectedVehicleKey] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const lastSent = useRef(0);
  const lastStreetAt = useRef(0);
  const lastStreetPos = useRef<{ lat: number; lng: number } | null>(null);

  const isAdmin = role === "ADMIN";
  const isDriver = !isAdmin && Boolean(funcionarioId);

  const selected = routes.find((route) => route.id === selectedId) ?? routes[0] ?? null;
  const selectedPoint = selected?.pontos.find((point) => point.id === selectedPointId) ?? null;

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const carregamentoId = params.get("carregamentoId");
      const query = carregamentoId ? `&carregamentoId=${encodeURIComponent(carregamentoId)}` : "";
      const response = await fetch(`/api/rotas?monitoramento=true${query}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível carregar o monitoramento.");
      const data = (await response.json()) as MonitoredRoute[];
      setRoutes(data);
      setSelectedId((current) => (current && data.some((item) => item.id === current) ? current : data[0]?.id ?? null));
      if (!data.length) setSelectedPointId(null);
    } catch (error) {
      setMessage({ type: "err", text: error instanceof Error ? error.message : "Erro ao carregar as rotas." });
    } finally {
      setRefreshing(false);
    }
  }, [params]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const handler = (event: Event) => {
      const modules = (event as CustomEvent<{ modules?: string[] }>).detail?.modules ?? [];
      if (modules.includes("rotas") || modules.includes("carregamentos")) void load();
    };
    window.addEventListener("logistica:data-changed", handler);
    return () => window.removeEventListener("logistica:data-changed", handler);
  }, [load]);

  useEffect(() => {
    const itemId = params.get("itemId");
    if (itemId && selected?.pontos.some((point) => point.id === itemId)) setSelectedPointId(itemId);
  }, [params, selected]);

  // Resolve coordenadas faltantes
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
  }, [selected]);

  const points = useMemo(
    () =>
      selected?.pontos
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
    // Motorista só vê o próprio caminhão no mapa
    const list = isDriver ? routes.filter((r) => r.id === selected?.id) : routes;
    return list
      .filter((route) => route.currentLat != null && route.currentLng != null)
      .map((route) => ({
        key: route.id,
        lat: route.currentLat!,
        lng: route.currentLng!,
        label: route.caminhao.placa,
        subtitle: route.motorista?.nome ?? "Motorista não informado",
        online: route.locationUpdatedAt ? Date.now() - new Date(route.locationUpdatedAt).getTime() < 120000 : false,
        speedKmh: route.id === selected?.id ? liveSpeedKmh : null,
        street: route.id === selected?.id ? liveStreet : null,
      }));
  }, [routes, isDriver, selected?.id, liveSpeedKmh, liveStreet]);

  const origin =
    selected?.currentLat != null && selected.currentLng != null
      ? { lat: selected.currentLat, lng: selected.currentLng }
      : null;

  const target = points.find(
    (point) => point.key === (selectedPointId ?? selected?.pontos.find((p) => p.status === "EM_ANDAMENTO")?.id)
  );
  const legKey = origin && target ? `${origin.lat},${origin.lng};${target.lat},${target.lng}` : "";
  const previewKey = points
    .filter((p) => p.status !== "CONCLUIDA" && p.status !== "CANCELADA")
    .map((p) => `${p.lat},${p.lng}`)
    .join(";");

  // Trecho atual (caminhão → cliente em andamento)
  useEffect(() => {
    let cancelled = false;
    setRouteGeometry([]);
    if (!origin || !target) return;
    fetchDrivingRoute([origin, { lat: target.lat, lng: target.lng }]).then((result) => {
      if (!cancelled) setRouteGeometry(result?.geometry ?? []);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legKey]);

  // Preview da rota completa (só ADM / fora do modo navegação)
  useEffect(() => {
    let cancelled = false;
    setPreviewGeometry([]);
    if (navigationMode && isDriver) return;
    const stops = previewKey
      ? previewKey.split(";").map((pair) => {
          const [lat, lng] = pair.split(",").map(Number);
          return { lat, lng };
        })
      : [];
    if (stops.length < 2) return;
    fetchDrivingRoute(stops).then((result) => {
      if (!cancelled) setPreviewGeometry(result?.geometry ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [previewKey, navigationMode, isDriver]);

  useEffect(() => {
    setNewLocation(null);
  }, [selectedPointId, selectedId]);

  // Auto-ativa navegação se já houver parada em andamento
  useEffect(() => {
    if (!selected) return;
    const active = selected.pontos.some((p) => p.status === "EM_ANDAMENTO");
    if (active && isDriver) setNavigationMode(true);
  }, [selected, isDriver]);

  // Wake lock enquanto compartilha GPS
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
    const movedEnough =
      !prev || Math.hypot(lat - prev.lat, lng - prev.lng) > 0.00025; /* ~25–30 m */
    if (!movedEnough && now - lastStreetAt.current < 45000) return;
    lastStreetAt.current = now;
    lastStreetPos.current = { lat, lng };
    const street = await reverseStreet(lat, lng);
    if (street) setLiveStreet(street);
  }

  async function updateLocation(position: GeolocationPosition) {
    if (!selected) return;
    const { latitude, longitude, speed, accuracy } = position.coords;
    const kmh = speed != null && speed >= 0 ? speed * 3.6 : liveSpeedKmh;
    if (speed != null && speed >= 0) setLiveSpeedKmh(speed * 3.6);
    void maybeUpdateStreet(latitude, longitude);

    const now = Date.now();
    if (now - lastSent.current < 8000) {
      // Atualiza UI local mesmo sem enviar ao servidor
      setRoutes((old) =>
        old.map((route) =>
          route.id === selected.id
            ? { ...route, currentLat: latitude, currentLng: longitude, locationUpdatedAt: new Date().toISOString() }
            : route
        )
      );
      return;
    }
    lastSent.current = now;
    const response = await fetch(`/api/rotas/${selected.id}/localizacao`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lat: latitude,
        lng: longitude,
        accuracy,
        speedKmh: kmh != null ? Math.round(kmh * 10) / 10 : undefined,
      }),
    });
    if (!response.ok) return;
    setRoutes((old) =>
      old.map((route) =>
        route.id === selected.id
          ? { ...route, currentLat: latitude, currentLng: longitude, locationUpdatedAt: new Date().toISOString() }
          : route
      )
    );
  }

  useEffect(() => {
    if (!isDriver || !selected || watchId.current != null) return;
    if (!navigator.geolocation) {
      setMessage({ type: "err", text: "Este dispositivo não oferece geolocalização." });
      return;
    }
    watchId.current = navigator.geolocation.watchPosition(
      (position) => void updateLocation(position),
      () => {
        setSharing(false);
        setMessage({ type: "err", text: "Permita o acesso à localização para acompanhar o caminhão em tempo real." });
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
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

  async function patchPoint(pointId: string, body: Record<string, unknown>, success: string | null) {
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
        setMessage({ type: "err", text: data?.error || "Não foi possível atualizar a parada." });
        return false;
      }
      setResolved((old) => {
        const next = { ...old };
        delete next[pointId];
        return next;
      });
      if (success) setMessage({ type: "ok", text: success });
      else setMessage(null);
      await load();
      return true;
    } catch {
      setMessage({ type: "err", text: "Sem conexão. Tente novamente." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function actionPoint(action: "iniciar" | "cancelar" | "concluir") {
    if (!selected || !selectedPoint) return;
    let etaMin: number | null = null;
    const targetPoint = points.find((point) => point.key === selectedPoint.id);
    if (action === "iniciar" && origin && targetPoint) {
      const result = await fetchDrivingRoute([origin, { lat: targetPoint.lat, lng: targetPoint.lng }]);
      etaMin = result ? Math.round(result.durationMin) : null;
    }
    if (action === "iniciar") {
      setNavigationMode(true);
      setSelectedVehicleKey(selected.id);
      if (isDriver) {
        lastSent.current = 0;
        navigator.geolocation?.getCurrentPosition(
          (position) => void updateLocation(position),
          () => {},
          { enableHighAccuracy: true, timeout: 15000 }
        );
      }
    }
    if (action === "concluir" || action === "cancelar") {
      // Sai do modo navegação se não houver outra parada em andamento
      setNavigationMode(false);
    }

    // Mensagens discretas — sem o aviso antigo de "Parada cancelada. Toque nela para retomar."
    const successMsg =
      action === "iniciar"
        ? etaMin == null
          ? "Trajeto iniciado."
          : `Trajeto iniciado · ETA ${etaMin} min`
        : action === "concluir"
          ? "Entrega concluída."
          : null; // cancelar: sem toast barulhento

    await patchPoint(selectedPoint.id, { action, etaMin }, successMsg);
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
    if (isDriver) setNavigationMode(true);
  }

  const followKey = navigationMode ? selected?.id ?? selectedVehicleKey : selectedVehicleKey;

  return (
    <div className="w-full space-y-4 overflow-x-clip">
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
            <Button
              variant={navigationMode ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setNavigationMode((v) => !v);
                if (!navigationMode) setSelectedVehicleKey(selected.id);
              }}
            >
              <Navigation className="mr-2 h-4 w-4" />
              {navigationMode ? "Navegação ativa" : "Focar no caminhão"}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={refreshing}>
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {message && (
        <p
          className={`rounded-lg border px-3 py-2 text-sm ${
            message.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700"
              : "border-destructive/30 bg-destructive/5 text-destructive"
          }`}
        >
          {message.text}
        </p>
      )}

      {/* Barra de telemetria do caminhão selecionado */}
      {selected && (selected.currentLat != null || liveSpeedKmh != null || liveStreet) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-sm">
          <div className="flex items-center gap-2 font-mono font-bold">
            <Truck className="h-4 w-4 text-primary" />
            {selected.caminhao.placa}
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Gauge className="h-3.5 w-3.5" />
            <span className="font-semibold text-foreground">{formatSpeed(liveSpeedKmh)}</span>
          </div>
          {liveStreet && (
            <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{liveStreet}</span>
            </div>
          )}
          <Badge variant={sharing || (selected.locationUpdatedAt && Date.now() - new Date(selected.locationUpdatedAt).getTime() < 120000) ? "success" : "secondary"}>
            {sharing ? "GPS ativo" : selected.locationUpdatedAt && Date.now() - new Date(selected.locationUpdatedAt).getTime() < 120000 ? "Online" : "Aguardando GPS"}
          </Badge>
          {navigationMode && (
            <Badge variant="outline" className="gap-1">
              <RouteIcon className="h-3 w-3" />
              Modo navegação
            </Badge>
          )}
        </div>
      )}

      <div className={`isolate grid min-w-0 grid-cols-1 gap-4 ${isAdmin ? "lg:grid-cols-[minmax(0,1fr)_360px]" : "lg:grid-cols-[minmax(0,1fr)_340px]"}`}>
        <Card className="relative z-0 min-w-0 overflow-hidden">
          <CardHeader className="border-b py-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4" />
              {navigationMode ? "Navegação" : "Mapa operacional"}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[480px] p-0 sm:h-[640px]">
            <MapView
              points={points}
              vehicles={vehicles}
              routeGeometry={routeGeometry}
              previewGeometry={isDriver && navigationMode ? [] : previewGeometry}
              fitKey={selected?.id}
              navigationMode={navigationMode}
              followVehicleKey={followKey}
              followZoom={17}
              onPointClick={(point) => setSelectedPointId(point.key ?? null)}
              onVehicleClick={onVehicleClick}
            />
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-4">
          {/* Lista de caminhões: SOMENTE ADM */}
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
                        <Badge
                          variant={
                            route.locationUpdatedAt && Date.now() - new Date(route.locationUpdatedAt).getTime() < 120000
                              ? "success"
                              : "secondary"
                          }
                        >
                          {route.locationUpdatedAt && Date.now() - new Date(route.locationUpdatedAt).getTime() < 120000
                            ? "Online"
                            : "Aguardando GPS"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {route.pontos.length} clientes · última posição: {formatUpdated(route.locationUpdatedAt)}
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
                <CardTitle className="text-base">
                  {selected.caminhao.placa} · clientes da rota
                </CardTitle>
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
                      {sharing ? "GPS compartilhado automaticamente" : "Aguardando permissão do GPS"}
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
                        <Button type="button" size="sm" disabled={busy} onClick={() => void actionPoint("iniciar")}>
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
                            onClick={() => void patchPoint(selectedPoint.id, { action: "mover", direcao: -1 }, "Ordem atualizada.")}
                          >
                            <ArrowUp className="mr-1 h-3.5 w-3.5" />
                            Subir
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy || selected.pontos[selected.pontos.length - 1]?.id === selectedPoint.id}
                            onClick={() => void patchPoint(selectedPoint.id, { action: "mover", direcao: 1 }, "Ordem atualizada.")}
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
                                if (
                                  await patchPoint(
                                    selectedPoint.id,
                                    { action: "localizacao", mapaUrl: newLocation.trim() },
                                    "Localização atualizada."
                                  )
                                )
                                  setNewLocation(null);
                              }}
                            >
                              Salvar
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    {selectedPoint.status === "EM_ANDAMENTO" && (
                      <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock3 className="h-3.5 w-3.5" />
                        Tempo estimado: {selectedPoint.rotaEtaMin != null ? `${selectedPoint.rotaEtaMin} min` : "calculando…"}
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
