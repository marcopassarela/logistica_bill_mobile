"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Clock3, LocateFixed, MapPin, Navigation, RefreshCw, Truck, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserAccess } from "@/components/layout/UserAccessContext";
import { fetchDrivingRoute, geocodeSearch, type LatLng } from "@/lib/routing";
import type { MapPoint, MapVehicle } from "@/components/map/MapView";

const MapView = dynamic(() => import("@/components/map/MapView"), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-[420px] items-center justify-center rounded-xl bg-muted"><Skeleton className="h-full w-full rounded-xl" /></div>,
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

function parseUrlCoordinates(value: string | null) {
  if (!value) return null;
  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?)[,%20]+(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
  ];
  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return { lat, lng };
  }
  return null;
}

export default function RotasPage() {
  const params = useSearchParams();
  const { role, funcionarioId } = useUserAccess();
  const [routes, setRoutes] = useState<MonitoredRoute[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [resolved, setResolved] = useState<Record<string, LatLng>>({});
  const [routeGeometry, setRouteGeometry] = useState<[number, number][]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const watchId = useRef<number | null>(null);
  const lastSent = useRef(0);

  const selected = routes.find((route) => route.id === selectedId) ?? routes[0] ?? null;
  const selectedPoint = selected?.pontos.find((point) => point.id === selectedPointId) ?? null;
  const isDriver = role === "USER" && Boolean(funcionarioId);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const carregamentoId = params.get("carregamentoId");
      const query = carregamentoId ? `&carregamentoId=${encodeURIComponent(carregamentoId)}` : "";
      const response = await fetch(`/api/rotas?monitoramento=true${query}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível carregar o monitoramento.");
      const data = await response.json() as MonitoredRoute[];
      setRoutes(data);
      setSelectedId((current) => current && data.some((item) => item.id === current) ? current : data[0]?.id ?? null);
      if (!data.length) setSelectedPointId(null);
    } catch (error) {
      setMessage({ type: "err", text: error instanceof Error ? error.message : "Erro ao carregar as rotas." });
    } finally {
      setRefreshing(false);
    }
  }, [params]);

  useEffect(() => { void load(); }, [load]);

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

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    const missing = selected.pontos.filter((point) => point.lat == null || point.lng == null);
    (async () => {
      for (const point of missing) {
        const direct = parseUrlCoordinates(point.mapaUrl) ?? parseUrlCoordinates(point.mapaUrl2);
        if (direct) {
          setResolved((old) => ({ ...old, [point.id]: direct }));
          continue;
        }
        const results = await geocodeSearch(point.endereco || point.nome);
        if (!cancelled && results[0]) setResolved((old) => ({ ...old, [point.id]: { lat: results[0].lat, lng: results[0].lng } }));
      }
    })();
    return () => { cancelled = true; };
  }, [selected]);

  const points = useMemo(() => selected?.pontos
    .map((point, index) => {
      const coords = point.lat != null && point.lng != null ? { lat: point.lat, lng: point.lng } : resolved[point.id];
      return coords ? { ...point, ...coords, key: point.id, ordem: index + 1, label: `${point.nome}${point.endereco ? ` — ${point.endereco}` : ""}` } : null;
    })
    .filter((point): point is NonNullable<typeof point> => point !== null) ?? [], [selected, resolved]);

  const vehicles = useMemo<MapVehicle[]>(() => routes
    .filter((route) => route.currentLat != null && route.currentLng != null)
    .map((route) => ({
      key: route.id,
      lat: route.currentLat!,
      lng: route.currentLng!,
      label: route.caminhao.placa,
      subtitle: route.motorista?.nome ?? "Motorista não informado",
      online: route.locationUpdatedAt ? Date.now() - new Date(route.locationUpdatedAt).getTime() < 120000 : false,
    })), [routes]);

  useEffect(() => {
    let cancelled = false;
    if (!selected) { setRouteGeometry([]); return; }
    const target = selectedPointId ? selected.pontos.find((point) => point.id === selectedPointId) : null;
    const targetPoint = target ? points.find((point) => point.key === target.id) : null;
    const origin = selected.currentLat != null && selected.currentLng != null ? { lat: selected.currentLat, lng: selected.currentLng } : null;
    const routePoints = origin && targetPoint
      ? [origin, { lat: targetPoint.lat, lng: targetPoint.lng }]
      : points.map((point) => ({ lat: point.lat, lng: point.lng }));
    if (routePoints.length < 2) { setRouteGeometry([]); return; }
    fetchDrivingRoute(routePoints).then((result) => { if (!cancelled) setRouteGeometry(result?.geometry ?? []); });
    return () => { cancelled = true; };
  }, [selected?.id, selected?.currentLat, selected?.currentLng, selectedPointId, points]);

  async function updateLocation(position: GeolocationPosition) {
    if (!selected) return;
    const now = Date.now();
    if (now - lastSent.current < 8000) return;
    lastSent.current = now;
    const response = await fetch(`/api/rotas/${selected.id}/localizacao`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy }),
    });
    if (!response.ok) return;
    setRoutes((old) => old.map((route) => route.id === selected.id
      ? { ...route, currentLat: position.coords.latitude, currentLng: position.coords.longitude, locationUpdatedAt: new Date().toISOString() }
      : route));
  }

  useEffect(() => {
    if (!isDriver || !selected || watchId.current != null) return;
    if (!navigator.geolocation) {
      setMessage({ type: "err", text: "Este dispositivo não oferece geolocalização." });
      return;
    }
    watchId.current = navigator.geolocation.watchPosition(
      (position) => void updateLocation(position),
      () => { setSharing(false); setMessage({ type: "err", text: "Permita o acesso à localização para acompanhar o caminhão em tempo real." }); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    setSharing(true);
    return () => {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
      setSharing(false);
    };
  }, [isDriver, selected?.id]);

  useEffect(() => () => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
  }, []);

  async function actionPoint(action: "iniciar" | "cancelar" | "concluir") {
    if (!selected || !selectedPoint) return;
    let etaMin: number | null = null;
    const targetPoint = points.find((point) => point.key === selectedPoint.id);
    if (action === "iniciar" && selected.currentLat != null && selected.currentLng != null && targetPoint) {
      const result = await fetchDrivingRoute([{ lat: selected.currentLat, lng: selected.currentLng }, { lat: targetPoint.lat, lng: targetPoint.lng }]);
      etaMin = result ? Math.round(result.durationMin) : null;
    }
    const response = await fetch(`/api/rotas/${selected.id}/pontos/${selectedPoint.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, etaMin }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage({ type: "err", text: data?.error || "Não foi possível atualizar a parada." });
      return;
    }
    setMessage({ type: "ok", text: action === "iniciar" ? (etaMin == null ? "Trajeto iniciado. Aguardando localização do caminhão." : `Trajeto iniciado. ETA estimado: ${etaMin} min.`) : action === "cancelar" ? "Parada cancelada. Escolha outra parada para iniciar." : "Parada concluída." });
    await load();
  }

  return <div className="w-full space-y-4 overflow-x-clip">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div><h1 className="text-2xl font-bold tracking-tight">Rotas</h1><p className="text-muted-foreground">Acompanhe os caminhões em rota e conduza cada entrega até o cliente.</p></div>
      <Button variant="outline" size="sm" onClick={() => void load()} disabled={refreshing}><RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />Atualizar</Button>
    </div>
    {message && <p className={`rounded-lg border px-3 py-2 text-sm ${message.type === "ok" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700" : "border-destructive/30 bg-destructive/5 text-destructive"}`}>{message.text}</p>}
    <div className="isolate grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="relative z-0 min-w-0 overflow-hidden"><CardHeader className="border-b"><CardTitle className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4" />Mapa operacional</CardTitle></CardHeader><CardContent className="h-[460px] p-0 sm:h-[620px]"><MapView points={points} vehicles={vehicles} routeGeometry={routeGeometry} onPointClick={(point) => setSelectedPointId(point.key ?? null)} onVehicleClick={(vehicle) => setSelectedId(vehicle.key)} /></CardContent></Card>
      <div className="min-w-0 space-y-4">
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Truck className="h-4 w-4" />Caminhões em rota <Badge variant="secondary">{routes.length}</Badge></CardTitle></CardHeader><CardContent className="space-y-2">{routes.length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">Nenhum carregamento ativo foi encontrado.</p> : routes.map((route) => <button type="button" key={route.id} onClick={() => { setSelectedId(route.id); setSelectedPointId(null); }} className={`w-full rounded-lg border p-3 text-left transition ${selected?.id === route.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}><div className="flex items-start justify-between gap-2"><div><p className="font-mono font-bold">{route.caminhao.placa}</p><p className="text-sm">{route.motorista?.nome ?? "Motorista não informado"}</p></div><Badge variant={route.locationUpdatedAt && Date.now() - new Date(route.locationUpdatedAt).getTime() < 120000 ? "success" : "secondary"}>{route.locationUpdatedAt && Date.now() - new Date(route.locationUpdatedAt).getTime() < 120000 ? "Online" : "Aguardando GPS"}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{route.pontos.length} clientes · última posição: {formatUpdated(route.locationUpdatedAt)}</p></button>)}</CardContent></Card>
        {selected && <Card><CardHeader><CardTitle className="text-base">{selected.caminhao.placa} · clientes da rota</CardTitle></CardHeader><CardContent className="space-y-3"><div className="rounded-lg bg-muted/40 p-3 text-sm"><p><strong>Motorista:</strong> {selected.motorista?.nome ?? "Não informado"}</p><p><strong>Trajeto:</strong> {selected.origem || "Origem não informada"} → {selected.destino || "Destino não informado"}</p>{isDriver && <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700"><LocateFixed className="h-3.5 w-3.5" />{sharing ? "GPS compartilhado automaticamente" : "Aguardando permissão do GPS"}</p>}</div><div className="space-y-2">{selected.pontos.map((point, index) => <button type="button" key={point.id} onClick={() => setSelectedPointId(point.id)} className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left ${selectedPoint?.id === point.id ? "border-primary bg-primary/5" : ""}`}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{point.nome}</span><span className="block truncate text-xs text-muted-foreground">{point.endereco || "Localização sendo identificada"}</span></span><Badge variant={point.status === "CONCLUIDA" ? "success" : point.status === "CANCELADA" ? "secondary" : point.status === "EM_ANDAMENTO" ? "warning" : "outline"}>{point.status === "EM_ANDAMENTO" ? `${point.rotaEtaMin != null ? `${point.rotaEtaMin} min · ` : ""}Em trajeto` : point.status === "CONCLUIDA" ? "Concluída" : point.status === "CANCELADA" ? "Cancelada" : "Pendente"}</Badge></button>)}</div>{selectedPoint && <div className="relative z-30 pointer-events-auto rounded-xl border border-primary/30 bg-primary/5 p-3 shadow-lg"><p className="font-semibold">{selectedPoint.nome}</p><p className="mt-1 text-xs text-muted-foreground">{selectedPoint.endereco || "Localização do cliente"}</p><div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3"><Button type="button" size="sm" onClick={() => void actionPoint("iniciar")} disabled={selectedPoint.status === "EM_ANDAMENTO"}><Navigation className="mr-1 h-3.5 w-3.5" />Iniciar trajeto</Button>{selectedPoint.status === "EM_ANDAMENTO" && <Button type="button" size="sm" variant="outline" onClick={() => void actionPoint("cancelar")}><XCircle className="mr-1 h-3.5 w-3.5" />Cancelar</Button>}{selectedPoint.status === "EM_ANDAMENTO" && <Button type="button" size="sm" variant="outline" onClick={() => void actionPoint("concluir")}><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Concluir</Button>}</div>{selectedPoint.status === "EM_ANDAMENTO" && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />Tempo estimado: {selectedPoint.rotaEtaMin != null ? `${selectedPoint.rotaEtaMin} min` : "calculando"}</p>}</div>}</CardContent></Card>}
      </div>
    </div>
  </div>;
}
