"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { MapPoint, MapVehicle } from "@/components/map/MapView";

const MapView = dynamic(() => import("@/components/map/MapView"), { ssr: false });
import { createPortal } from "react-dom";
import { CheckCircle2, Navigation, X } from "lucide-react";
import { Button } from "@/components/ui/button";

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

  const candidates = [
    normalized,
    decodeURIComponent(normalized.replace(/\+/g, "%20")),
  ];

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
      // O valor também pode ser uma coordenada ou trecho de URL.
    }
  }

  return null;
}
export function WazeNavigationModal({ open, item, placa, motorista, customer, onStart, onLocationChange, onCancel, onFinish, onClose }: Props) {
  const [position, setPosition] = useState<Coordinate>(null);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setStarted(false);
      setBusy(false);
      return;
    }
    if (!navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const nextPosition = { lat: coords.latitude, lng: coords.longitude };
        setPosition(nextPosition);
        if (started) onLocationChange(nextPosition);
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [open, started, onLocationChange]);

  const destination = customer ?? parseCoordinates(item?.mapaUrl) ?? parseCoordinates(item?.mapaUrl2);

  const previewPoints: MapPoint[] = useMemo(
    () => destination ? [{
      key: item?.id,
      lat: destination.lat,
      lng: destination.lng,
      label: item?.clienteNome || "Destino",
      ordem: 1,
    }] : [],
    [destination?.lat, destination?.lng, item?.id, item?.clienteNome],
  );

  const previewVehicles: MapVehicle[] = useMemo(
    () => position ? [{
      key: "preview",
      lat: position.lat,
      lng: position.lng,
      label: placa,
      subtitle: motorista,
      online: true,
    }] : [],
    [position?.lat, position?.lng, placa, motorista],
  );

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

  return createPortal((
    <div className="fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col bg-slate-950">
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/95 px-3 py-2 text-white shadow-lg backdrop-blur sm:px-5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">Navegação · {item.clienteNome || "Cliente"}</p>
          <p className="truncate text-xs text-slate-300">{placa} · {motorista} · {[item.clienteBairro, item.clienteCidade].filter(Boolean).join(" · ") || "Destino informado"}</p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="shrink-0 text-white hover:bg-white/10 hover:text-white" onClick={onClose} aria-label="Fechar navegação">
          <X className="h-5 w-5" />
        </Button>
      </div>

      <div className="relative min-h-0 flex-1">
        <MapView points={previewPoints} vehicles={previewVehicles} height="100%" />
        <div className="absolute bottom-4 left-1/2 flex w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/40 bg-white/95 p-2 shadow-2xl backdrop-blur">
          {!started ? (
            <Button type="button" className="h-11 flex-1 bg-blue-700 text-white hover:bg-blue-800" onClick={() => void handleStart()} disabled={busy}>
              <Navigation className="mr-2 h-4 w-4" />{busy ? "Iniciando..." : "Iniciar rota"}
            </Button>
          ) : (
            <Button type="button" variant="outline" className="h-11 flex-1 border-amber-500 text-amber-700 hover:bg-amber-50" onClick={() => void handleCancel()} disabled={busy}>
              <X className="mr-2 h-4 w-4" />{busy ? "Cancelando..." : "Cancelar"}
            </Button>
          )}
          <Button type="button" className="h-11 flex-1 bg-emerald-600 text-white hover:bg-emerald-700" onClick={onFinish}>
            <CheckCircle2 className="mr-2 h-4 w-4" />Finalizar entrega
          </Button>
        </div>
      </div>
    </div>
  ), document.body);
}

