"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Clock3, ExternalLink, LocateFixed, Pencil, RotateCcw, MapPin, Navigation, RefreshCw, Truck, XCircle } from "lucide-react";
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
  const watchId = useRef<number | null>(null);
  const lastSent = useRef(0);

  const selected = routes.find((route) => route.id === selectedId) ?? routes[0] ?? null;
  const selectedPoint = selected?.pontos.find((point) => point.id === selectedPointId) ?? null;
  const isAdmin = role === "ADMIN";
  const isDriver = !isAdmin && Boolean(funcionarioId);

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
        const direct = parseCoordinatesFromLocation(point.mapaUrl) ?? parseCoordinatesFromLocation(point.mapaUrl2);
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
      const approximate = point.lat == null || point.lng == null;
      return coords ? { ...point, ...coords, approximate, key: point.id, ordem: index + 1, label: `${index + 1}. ${point.nome}${point.endereco ? ` — ${point.endereco}` : ""}` } : null;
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

  const origin = selected?.currentLat != null && selected.currentLng != null ? { lat: selected.currentLat, lng: selected.currentLng } : null;
  // Trecho atual (azul): caminhão -> cliente em trajeto ou selecionado.
  const target = points.find((point) => point.key === (selectedPointId ?? selected?.pontos.find((p) => p.status === "EM_ANDAMENTO")?.id));
  const legKey = origin && target ? `${origin.lat},${origin.lng};${target.lat},${target.lng}` : "";
  // Rota completa (tracejada): paradas em aberto, na ordem de carregamento.
  const previewKey = points.filter((p) => p.status !== "CONCLUIDA" && p.status !== "CANCELADA").map((p) => `${p.lat},${p.lng}`).join(";");

  useEffect(() => {
    let cancelled = false;
    setRouteGeometry([]);
    if (!origin || !target) return;
    fetchDrivingRoute([origin, { lat: target.lat, lng: target.lng }]).then((result) => { if (!cancelled) setRouteGeometry(result?.geometry ?? []); });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legKey]);

  useEffect(() => {
    let cancelled = false;
    setPreviewGeometry([]);
    const stops = previewKey ? previewKey.split(";").map((pair) => { const [lat, lng] = pair.split(",").map(Number); return { lat, lng }; }) : [];
    if (stops.length < 2) return;
    fetchDrivingRoute(stops).then((result) => { if (!cancelled) setPreviewGeometry(result?.geometry ?? []); });
    return () => { cancelled = true; };
  }, [previewKey]);

  // Trocar de parada fecha a edição, para não salvar o link no cliente errado.
  useEffect(() => { setNewLocation(null); }, [selectedPointId, selectedId]);

  // Mantém a tela do motorista ligada para o GPS não parar.
  useEffect(() => {
    if (!sharing || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const request = () => { if (document.visibilityState === "visible") navigator.wakeLock.request("screen").then((value) => { lock = value; }).catch(() => {}); };
    request();
    document.addEventListener("visibilitychange", request);
    return () => { document.removeEventListener("visibilitychange", request); void lock?.release(); };
  }, [sharing]);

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

  async function patchPoint(pointId: string, body: Record<string, unknown>, success: string) {
    if (!selected) return false;
    setBusy(true);
    try {
      const response = await fetch(`/api/rotas/${selected.id}/pontos/${pointId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => null);
      if (!response.ok) { setMessage({ type: "err", text: data?.error || "Não foi possível atualizar a parada." }); return false; }
      setResolved((old) => { const next = { ...old }; delete next[pointId]; return next; });
      setMessage({ type: "ok", text: success });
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
    if (action === "iniciar" && isDriver) {
      lastSent.current = 0;
      navigator.geolocation?.getCurrentPosition((position) => void updateLocation(position), () => {}, { enableHighAccuracy: true, timeout: 15000 });
    }
    await patchPoint(selectedPoint.id, { action, etaMin }, action === "iniciar" ? (etaMin == null ? "Trajeto iniciado." : `Trajeto iniciado. ETA estimado: ${etaMin} min.`) : action === "cancelar" ? "Parada cancelada. Toque nela para retomar." : "Parada concluída.");
  }

  function navigationUrl(point: Point) {
    const link = [point.mapaUrl, point.mapaUrl2].find((value) => value && /^https?:\/\//i.test(value));
    if (link) return link;
    const coords = points.find((p) => p.key === point.id);
    return coords && !coords.approximate ? `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}` : null;
  }

  return <div className="w-full space-y-4 overflow-x-clip">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div><h1 className="text-2xl font-bold tracking-tight">Rotas</h1><p className="text-muted-foreground">Acompanhe os caminhões em rota e conduza cada entrega até o cliente.</p></div>
      <Button variant="outline" size="sm" onClick={() => void load()} disabled={refreshing}><RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />Atualizar</Button>
    </div>
    {message && <p className={`rounded-lg border px-3 py-2 text-sm ${message.type === "ok" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700" : "border-destructive/30 bg-destructive/5 text-destructive"}`}>{message.text}</p>}
    <div className="isolate grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="relative z-0 min-w-0 overflow-hidden"><CardHeader className="border-b"><CardTitle className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4" />Mapa operacional</CardTitle></CardHeader><CardContent className="h-[460px] p-0 sm:h-[620px]"><MapView points={points} vehicles={vehicles} routeGeometry={routeGeometry} previewGeometry={previewGeometry} fitKey={selected?.id} onPointClick={(point) => setSelectedPointId(point.key ?? null)} onVehicleClick={(vehicle) => setSelectedId(vehicle.key)} /></CardContent></Card>
      <div className="min-w-0 space-y-4">
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Truck className="h-4 w-4" />Caminhões em rota <Badge variant="secondary">{routes.length}</Badge></CardTitle></CardHeader><CardContent className="space-y-2">{routes.length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">Nenhum carregamento ativo foi encontrado.</p> : routes.map((route) => <button type="button" key={route.id} onClick={() => { setNewLocation(null); setSelectedId(route.id); setSelectedPointId(null); }} className={`w-full rounded-lg border p-3 text-left transition ${selected?.id === route.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}><div className="flex items-start justify-between gap-2"><div><p className="font-mono font-bold">{route.caminhao.placa}</p><p className="text-sm">{route.motorista?.nome ?? "Motorista não informado"}</p></div><Badge variant={route.locationUpdatedAt && Date.now() - new Date(route.locationUpdatedAt).getTime() < 120000 ? "success" : "secondary"}>{route.locationUpdatedAt && Date.now() - new Date(route.locationUpdatedAt).getTime() < 120000 ? "Online" : "Aguardando GPS"}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{route.pontos.length} clientes · última posição: {formatUpdated(route.locationUpdatedAt)}</p></button>)}</CardContent></Card>
        {selected && <Card><CardHeader><CardTitle className="text-base">{selected.caminhao.placa} · clientes da rota</CardTitle></CardHeader><CardContent className="space-y-3"><div className="rounded-lg bg-muted/40 p-3 text-sm"><p><strong>Motorista:</strong> {selected.motorista?.nome ?? "Não informado"}</p><p><strong>Trajeto:</strong> {selected.origem || "Origem não informada"} → {selected.destino || "Destino não informado"}</p>{isDriver && <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700"><LocateFixed className="h-3.5 w-3.5" />{sharing ? "GPS compartilhado automaticamente" : "Aguardando permissão do GPS"}</p>}</div><div className="space-y-2">{selected.pontos.map((point, index) => <button type="button" key={point.id} onClick={() => { setSelectedPointId(point.id); setNewLocation(null); }} className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left ${selectedPoint?.id === point.id ? "border-primary bg-primary/5" : ""}`}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{point.nome}</span><span className="block truncate text-xs text-muted-foreground">{point.endereco || "Localização sendo identificada"}</span>{points.find((p) => p.key === point.id)?.approximate !== false && <span className="block text-xs text-amber-600">{points.some((p) => p.key === point.id) ? "Localização aproximada: confira o link" : "Sem localização no mapa"}</span>}</span><Badge variant={point.status === "CONCLUIDA" ? "success" : point.status === "CANCELADA" ? "secondary" : point.status === "EM_ANDAMENTO" ? "warning" : "outline"}>{point.status === "EM_ANDAMENTO" ? `${point.rotaEtaMin != null ? `${point.rotaEtaMin} min · ` : ""}Em trajeto` : point.status === "CONCLUIDA" ? "Concluída" : point.status === "CANCELADA" ? "Cancelada" : "Pendente"}</Badge></button>)}</div>{selectedPoint && <div className="relative z-30 pointer-events-auto rounded-xl border border-primary/30 bg-primary/5 p-3 shadow-lg"><p className="font-semibold">{selectedPoint.nome}</p><p className="mt-1 text-xs text-muted-foreground">{selectedPoint.endereco || "Localização do cliente"}</p><div className="mt-3 flex flex-wrap gap-2">{selectedPoint.status !== "CONCLUIDA" && selectedPoint.status !== "EM_ANDAMENTO" && <Button type="button" size="sm" disabled={busy} onClick={() => void actionPoint("iniciar")}>{selectedPoint.status === "CANCELADA" ? <><RotateCcw className="mr-1 h-3.5 w-3.5" />Retomar rota</> : <><Navigation className="mr-1 h-3.5 w-3.5" />Iniciar trajeto</>}</Button>}{selectedPoint.status !== "CONCLUIDA" && selectedPoint.status !== "CANCELADA" && (selectedPoint.status === "EM_ANDAMENTO" || isAdmin) && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void actionPoint("cancelar")}><XCircle className="mr-1 h-3.5 w-3.5" />Cancelar</Button>}{selectedPoint.status === "EM_ANDAMENTO" && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void actionPoint("concluir")}><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Concluir</Button>}{navigationUrl(selectedPoint) && <Button type="button" size="sm" variant="outline" onClick={() => window.open(navigationUrl(selectedPoint)!, "_blank", "noopener")}><ExternalLink className="mr-1 h-3.5 w-3.5" />Abrir no Google Maps</Button>}</div>{isAdmin && <div className="mt-3 space-y-2 border-t pt-3"><div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" disabled={busy || selected.pontos[0]?.id === selectedPoint.id} onClick={() => void patchPoint(selectedPoint.id, { action: "mover", direcao: -1 }, "Ordem atualizada.")}><ArrowUp className="mr-1 h-3.5 w-3.5" />Subir</Button><Button type="button" size="sm" variant="outline" disabled={busy || selected.pontos[selected.pontos.length - 1]?.id === selectedPoint.id} onClick={() => void patchPoint(selectedPoint.id, { action: "mover", direcao: 1 }, "Ordem atualizada.")}><ArrowDown className="mr-1 h-3.5 w-3.5" />Descer</Button><Button type="button" size="sm" variant="outline" onClick={() => setNewLocation(newLocation === null ? selectedPoint.mapaUrl ?? "" : null)}><Pencil className="mr-1 h-3.5 w-3.5" />Editar local</Button></div>{newLocation !== null && <div className="flex gap-2"><input value={newLocation} onChange={(event) => setNewLocation(event.target.value)} placeholder="Link do Google Maps ou lat, lng" className="min-w-0 flex-1 rounded-md border bg-background px-3 text-sm" /><Button type="button" size="sm" disabled={busy || newLocation.trim().length < 5} onClick={async () => { if (await patchPoint(selectedPoint.id, { action: "localizacao", mapaUrl: newLocation.trim() }, "Localização atualizada.")) setNewLocation(null); }}>Salvar</Button></div>}</div>}{selectedPoint.status === "EM_ANDAMENTO" && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />Tempo estimado: {selectedPoint.rotaEtaMin != null ? `${selectedPoint.rotaEtaMin} min` : "calculando"}</p>}</div>}</CardContent></Card>}
      </div>
    </div>
  </div>;
}
