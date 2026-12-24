"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Clock3, ExternalLink, Gauge, LocateFixed, MapPin, Truck, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchDrivingRoute } from "@/lib/routing";
import type { MapPoint, MapVehicle } from "@/components/map/MapView";

const MapView = dynamic(() => import("@/components/map/MapView"), { ssr: false });

type Point = {
  id: string;
  nome: string;
  endereco: string | null;
  mapaUrl: string | null;
  mapaUrl2: string | null;
  status: string;
  rotaEtaMin: number | null;
  lat?: number | null;
  lng?: number | null;
};

type RouteData = {
  id: string;
  caminhao: { placa: string };
  motorista: { nome: string } | null;
  currentLat: number | null;
  currentLng: number | null;
  currentSpeedKmh?: number | null;
  locationUpdatedAt: string | null;
  pontos: Point[];
};

function formatSpeed(kmh: number | null | undefined) {
  if (kmh == null || Number.isNaN(kmh)) return "—";
  return `${Math.max(0, Math.round(kmh))} km/h`;
}

function haversineM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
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

function NavegacaoInner() {
  const router = useRouter();
  const params = useSearchParams();
  const rotaId = params.get("rotaId");
  const itemId = params.get("itemId");

  const [route, setRoute] = useState<RouteData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [routeGeometry, setRouteGeometry] = useState<[number, number][]>([]);
  const [liveSpeedKmh, setLiveSpeedKmh] = useState<number | null>(null);
  const [liveStreet, setLiveStreet] = useState<string | null>(null);
  const [liveHeading, setLiveHeading] = useState<number | null>(null);
  const [viewportH, setViewportH] = useState(0);
  const [viewportW, setViewportW] = useState(0);
  const [focusToken, setFocusToken] = useState(1);

  const watchId = useRef<number | null>(null);
  const lastSent = useRef(0);
  const lastSentPos = useRef<{ lat: number; lng: number } | null>(null);
  const lastStreetAt = useRef(0);
  const lastStreetPos = useRef<{ lat: number; lng: number } | null>(null);

  // Tamanho real da tela (mobile)
  useEffect(() => {
    const measure = () => {
      setViewportH(window.visualViewport?.height ?? window.innerHeight);
      setViewportW(window.visualViewport?.width ?? window.innerWidth);
    };
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, []);

  const load = useCallback(async () => {
    if (!rotaId) {
      setError("Rota não informada.");
      return;
    }
    try {
      const response = await fetch(`/api/rotas?monitoramento=true`, { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok) throw new Error("Não foi possível carregar a rota.");
      const data = (await response.json()) as RouteData[];
      const found = data.find((r) => r.id === rotaId) ?? data[0] ?? null;
      if (!found) {
        setError("Rota não encontrada ou sem permissão.");
        return;
      }
      setRoute(found);
      try {
        localStorage.setItem(`lb-route-cache-${found.id}`, JSON.stringify(found));
        const cachedGeometry = localStorage.getItem(`lb-route-geometry-${found.id}`);
        if (cachedGeometry) {
          const parsedGeometry = JSON.parse(cachedGeometry);
          if (Array.isArray(parsedGeometry)) setRouteGeometry(parsedGeometry);
        }
      } catch {}
      setError(null);
    } catch (e) {
      let restored = false;
      try {
        const cached = localStorage.getItem(`lb-route-cache-${rotaId}`);
        if (cached) {
          const savedRoute = JSON.parse(cached) as RouteData;
          if (savedRoute.id === rotaId) {
            setRoute(savedRoute);
            const cachedGeometry = localStorage.getItem(`lb-route-geometry-${rotaId}`);
            if (cachedGeometry) {
              const parsedGeometry = JSON.parse(cachedGeometry);
              if (Array.isArray(parsedGeometry)) setRouteGeometry(parsedGeometry);
            }
            setError("Sem conexão. Exibindo a última rota salva neste dispositivo.");
            restored = true;
          }
        }
      } catch {}
      if (!restored) setError(e instanceof Error ? e.message : "Erro ao carregar.");
    }
  }, [rotaId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedPoint = useMemo(() => {
    if (!route) return null;
    if (itemId) return route.pontos.find((p) => p.id === itemId && p.status !== "CANCELADA" && p.status !== "CONCLUIDA") ?? null;
    return route.pontos.find((p) => p.status === "EM_ANDAMENTO") ?? route.pontos.find((p) => p.status !== "CONCLUIDA" && p.status !== "CANCELADA") ?? null;
  }, [route, itemId]);
  // Mantém a tela ligada enquanto existir um destino de navegação ativo.
  useEffect(() => {
    if (!route || !selectedPoint) return;

    let active = true;
    let requesting = false;
    let sentinel: { release: () => Promise<void> } | null = null;

    const acquireWakeLock = async () => {
      if (
        !active ||
        requesting ||
        sentinel ||
        document.visibilityState !== "visible"
      ) return;

      const nav = navigator as Navigator & {
        wakeLock?: {
          request: (type: "screen") => Promise<{
            release: () => Promise<void>;
          }>;
        };
      };

      if (!nav.wakeLock) return;

      requesting = true;

      try {
        const lock = await nav.wakeLock.request("screen");

        if (!active || document.visibilityState !== "visible") {
          await lock.release();
          return;
        }

        sentinel = lock;
      } catch {
        // Navegador sem suporte ou permissão indisponível.
      } finally {
        requesting = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void acquireWakeLock();
      } else if (sentinel) {
        const current = sentinel;
        sentinel = null;
        void current.release();
      }
    };

    void acquireWakeLock();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);

      if (sentinel) {
        const current = sentinel;
        sentinel = null;
        void current.release();
      }
    };
  }, [route?.id, selectedPoint?.id]);
  const points: MapPoint[] = useMemo(() => {
    if (!route) return [];
    return route.pontos
      .filter((p) => p.status !== "CANCELADA" && p.status !== "CONCLUIDA" && p.lat != null && p.lng != null)
      .map((p, i) => ({
        key: p.id,
        lat: p.lat!,
        lng: p.lng!,
        ordem: i + 1,
        label: p.nome,
        status: p.status,
        etaMin: p.rotaEtaMin,
      }));
  }, [route]);

  const vehicles: MapVehicle[] = useMemo(() => {
    if (!route || route.currentLat == null || route.currentLng == null) return [];
    return [
      {
        key: route.id,
        lat: route.currentLat,
        lng: route.currentLng,
        label: route.caminhao.placa,
        subtitle: route.motorista?.nome ?? undefined,
        online: true,
        speedKmh: liveSpeedKmh ?? route.currentSpeedKmh ?? null,
        street: liveStreet,
        heading: liveHeading,
      },
    ];
  }, [route, liveSpeedKmh, liveStreet, liveHeading]);

  // Geometria até o cliente alvo
  useEffect(() => {
    if (!route || route.currentLat == null || route.currentLng == null || selectedPoint?.lat == null || selectedPoint?.lng == null) {
      setRouteGeometry([]);
      return;
    }
    let cancelled = false;
    fetchDrivingRoute([
      { lat: route.currentLat, lng: route.currentLng },
      { lat: selectedPoint.lat, lng: selectedPoint.lng },
    ]).then((result) => {
      if (cancelled || !result?.geometry?.length) return;
      setRouteGeometry(result.geometry);
      try {
        localStorage.setItem(`lb-route-geometry-${route.id}`, JSON.stringify(result.geometry));
      } catch {}
    });
    return () => {
      cancelled = true;
    };
  }, [route?.currentLat, route?.currentLng, selectedPoint?.id, selectedPoint?.lat, selectedPoint?.lng]);

  async function maybeUpdateStreet(lat: number, lng: number) {
    const now = Date.now();
    const prev = lastStreetPos.current;
    if (prev && haversineM(prev, { lat, lng }) < 40 && now - lastStreetAt.current < 60000) return;
    lastStreetAt.current = now;
    lastStreetPos.current = { lat, lng };
    const street = await reverseStreet(lat, lng);
    if (street) setLiveStreet(street);
  }

  async function updateLocation(position: GeolocationPosition) {
    if (!route) return;
    const { latitude, longitude, speed, heading, accuracy } = position.coords;
    const kmh = speed != null && speed >= 0 ? speed * 3.6 : null;
    if (kmh != null) setLiveSpeedKmh(kmh);
    if (heading != null && heading >= 0) setLiveHeading(heading);

    setRoute((old) =>
      old
        ? {
            ...old,
            currentLat: latitude,
            currentLng: longitude,
            currentSpeedKmh: kmh ?? old.currentSpeedKmh,
            locationUpdatedAt: new Date().toISOString(),
          }
        : old
    );
    void maybeUpdateStreet(latitude, longitude);

    const now = Date.now();
    const prev = lastSentPos.current;
    const moved = !prev || haversineM(prev, { lat: latitude, lng: longitude }) >= 15;
    if (!moved && now - lastSent.current < 15000) return;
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
      const response = await fetch(`/api/rotas/${route.id}/localizacao`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("Falha ao sincronizar localização.");
    } catch {
      try {
        const key = `lb-gps-queue-${route.id}`;
        const queue = JSON.parse(localStorage.getItem(key) || "[]") as Array<{
          lat: number; lng: number; accuracy: number;
          speedKmh?: number; heading?: number; recordedAt: number;
        }>;
        queue.push({
          lat: latitude,
          lng: longitude,
          accuracy,
          speedKmh: kmh != null ? Math.round(kmh * 10) / 10 : undefined,
          heading: heading != null && heading >= 0 ? heading : undefined,
          recordedAt: Date.now(),
        });
        // Limita o armazenamento local para evitar crescimento indefinido.
        localStorage.setItem(key, JSON.stringify(queue.slice(-1000)));
      } catch {}
    }
  }

  // GPS contínuo nesta tela
  useEffect(() => {
    if (!route || !navigator.geolocation) return;
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => void updateLocation(pos),
      () => setError("Permita o GPS para navegar."),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
    navigator.geolocation.getCurrentPosition(
      (pos) => void updateLocation(pos),
      () => {},
      { enableHighAccuracy: true, timeout: 15000 }
    );
    return () => {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.id]);

  useEffect(() => {
    if (!route?.id) return;

    let syncing = false;
    const key = `lb-gps-queue-${route.id}`;

    const syncQueue = async () => {
      if (syncing || !navigator.onLine) return;
      syncing = true;

      try {
        const queue = JSON.parse(localStorage.getItem(key) || "[]") as Array<{
          lat: number; lng: number; accuracy: number;
          speedKmh?: number; heading?: number; recordedAt?: number;
        }>;

        if (!queue.length) return;

        const pending = [...queue];

        for (const point of pending) {
          const response = await fetch(`/api/rotas/${route.id}/localizacao`, {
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
        // Mantém os registros locais para uma próxima tentativa.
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
  }, [route?.id]);

  async function patchAction(action: "concluir" | "cancelar") {
    if (!route || !selectedPoint) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/rotas/${route.id}/pontos/${selectedPoint.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error || "Não foi possível atualizar.");
        return;
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  function navigationUrl(point: Point) {
    const link = [point.mapaUrl, point.mapaUrl2].find((value) => value && /^https?:\/\//i.test(value));
    if (link) return link;
    if (point.lat != null && point.lng != null) {
      return `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`;
    }
    return null;
  }

  function closeNav() {
    router.push("/rotas");
  }

  const h = viewportH || (typeof window !== "undefined" ? window.innerHeight : 800);
  const w = viewportW || (typeof window !== "undefined" ? window.innerWidth : 400);

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: w,
        height: h,
        zIndex: 99999,
        display: "flex",
        flexDirection: "column",
        background: "#0f172a",
        overflow: "hidden",
      }}
    >
      {/* HUD */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 20,
          display: "flex",
          justifyContent: "space-between",
          padding: "max(10px, env(safe-area-inset-top)) 12px 0",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            pointerEvents: "auto",
            maxWidth: "75%",
            background: "rgba(15,23,42,0.94)",
            color: "#fff",
            borderRadius: 14,
            padding: "10px 12px",
            border: "1px solid rgba(255,255,255,0.12)",
            boxShadow: "0 8px 24px rgba(0,0,0,.4)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontFamily: "ui-monospace,monospace" }}>
            <Truck className="h-4 w-4" style={{ color: "#38bdf8" }} />
            {route?.caminhao.placa ?? "…"}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4, fontSize: 13, color: "#cbd5e1" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700, color: (liveSpeedKmh ?? route?.currentSpeedKmh ?? 0) > 100 ? "#ef4444" : "#fff", fontSize: 15 }}>
              <Gauge className="h-3.5 w-3.5" />
              {formatSpeed(liveSpeedKmh ?? route?.currentSpeedKmh)}
            </span>
            {liveStreet && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <MapPin className="h-3.5 w-3.5" />
                {liveStreet}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={closeNav}
          aria-label="Fechar"
          style={{
            pointerEvents: "auto",
            width: 44,
            height: 44,
            borderRadius: 999,
            border: "none",
            background: "rgba(15,23,42,0.94)",
            color: "#fff",
            boxShadow: "0 8px 24px rgba(0,0,0,.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* MAPA 100% */}
      <div style={{ flex: 1, minHeight: 0, width: "100%", position: "relative" }}>
        <div style={{ position: "absolute", inset: 0 }}>
          {route ? (
            <MapView
              key={`nav-${route.id}`}
              points={points}
              vehicles={vehicles}
              routeGeometry={routeGeometry}
              navigationMode
              followVehicleKey={route.id}
              followZoom={16}
              focusToken={focusToken}
              invalidateToken={focusToken}
              height="100%"
            />
          ) : (
            <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8" }}>
              {error || "Carregando mapa…"}
            </div>
          )}
        </div>

        {route && (
          <button
            type="button"
            onClick={() => setFocusToken((current) => current + 1)}
            aria-label="Voltar para minha localização"
            title="Centralizar no caminhão"
            style={{
              position: "absolute",
              right: 16,
              bottom: 18,
              zIndex: 1000,
              width: 50,
              height: 50,
              borderRadius: 999,
              border: "1px solid rgba(15,23,42,0.12)",
              background: "#ffffff",
              color: "#0f172a",
              boxShadow: "0 3px 12px rgba(0,0,0,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              pointerEvents: "auto",
              WebkitTapHighlightColor: "transparent",
            }}
          >
            <LocateFixed size={24} strokeWidth={2.5} />
          </button>
        )}
      </div>
      {/* Barra inferior */}
      {selectedPoint && (
        <div
          style={{
            zIndex: 20,
            background: "rgba(15,23,42,0.96)",
            color: "#fff",
            padding: "12px 14px max(12px, env(safe-area-inset-bottom))",
            borderTop: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <p style={{ margin: 0, fontWeight: 700, fontSize: 14 }}>{selectedPoint.nome}</p>
          {selectedPoint.endereco && (
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#94a3b8" }}>{selectedPoint.endereco}</p>
          )}
          <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
            {selectedPoint.status === "EM_ANDAMENTO" && (
              <Button type="button" size="sm" disabled={busy} onClick={() => void patchAction("concluir")}>
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                Concluir
              </Button>
            )}
            {selectedPoint.status === "EM_ANDAMENTO" && (
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void patchAction("cancelar")}>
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

      {error && (
        <div style={{ position: "absolute", bottom: 80, left: 12, right: 12, zIndex: 30, background: "#7f1d1d", color: "#fff", padding: 10, borderRadius: 10, fontSize: 13 }}>
          {error}
        </div>
      )}
    </div>
  );
}

export default function NavegacaoPage() {
  return (
    <Suspense
      fallback={
        <div style={{ position: "fixed", inset: 0, background: "#0f172a", color: "#94a3b8", display: "flex", alignItems: "center", justifyContent: "center" }}>
          Abrindo navegação…
        </div>
      }
    >
      <NavegacaoInner />
    </Suspense>
  );
}
