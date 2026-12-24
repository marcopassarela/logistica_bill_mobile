"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, ExternalLink, MapPin, Navigation, X } from "lucide-react";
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

/** Deep link oficial do Waze para navegação até as coordenadas do cliente. */
function buildWazeNavigateUrl(destination: { lat: number; lng: number }) {
  const ll = `${destination.lat},${destination.lng}`;
  return {
    app: `waze://?ll=${encodeURIComponent(ll)}&navigate=yes`,
    web: `https://waze.com/ul?ll=${encodeURIComponent(ll)}&navigate=yes&zoom=17`,
  };
}

function openWazeNavigation(destination: { lat: number; lng: number }) {
  const { app, web } = buildWazeNavigateUrl(destination);

  // Tenta abrir o app; se falhar (desktop / sem app), usa o link web.
  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  iframe.src = app;
  document.body.appendChild(iframe);

  window.setTimeout(() => {
    try {
      document.body.removeChild(iframe);
    } catch {
      // ignore
    }
    window.open(web, "_blank", "noopener,noreferrer");
  }, 800);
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

  const destination =
    customer ?? parseCoordinates(item?.mapaUrl) ?? parseCoordinates(item?.mapaUrl2);

  const mapCenter = destination ?? position ?? { lat: -15.78, lng: -47.93 };

  // Embed oficial do Waze centrado no destino (ou no GPS do motorista).
  const wazeEmbedUrl = useMemo(() => {
    const params = new URLSearchParams({
      zoom: "15",
      lat: String(mapCenter.lat),
      lon: String(mapCenter.lng),
      pin: "1",
    });
    return `https://embed.waze.com/pt-BR/iframe?${params.toString()}`;
  }, [mapCenter.lat, mapCenter.lng]);

  if (!open || !item || typeof document === "undefined") return null;

  async function handleStart() {
    if (!destination) {
      return;
    }
    setBusy(true);
    try {
      const ok = await onStart(position);
      if (ok) {
        setStarted(true);
        // Abre a interface completa do Waze com o trajeto até o cliente.
        openWazeNavigation(destination);
      }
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
              Navegação Waze · {item.clienteNome || "Cliente"}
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
          {/* Mapa Waze embutido no próprio sistema */}
          <iframe
            title="Mapa Waze"
            src={wazeEmbedUrl}
            className="h-full w-full border-0"
            loading="eager"
            allow="geolocation; fullscreen"
            referrerPolicy="no-referrer-when-downgrade"
          />

          {/* Cards de status sobre o mapa */}
          <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-col gap-2 sm:left-auto sm:right-3 sm:w-80">
            <div className="rounded-xl border border-white/70 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
              <p className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Navigation className="h-4 w-4 text-blue-700" />
                Caminhão {placa}
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                {position
                  ? `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`
                  : "Aguardando localização do GPS"}
              </p>
            </div>
            <div className="rounded-xl border border-white/70 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
              <p className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <MapPin className="h-4 w-4 text-red-600" />
                Cliente em atendimento
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-slate-800">
                {item.clienteNome || "Destino"}
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                {destination
                  ? `${destination.lat.toFixed(5)}, ${destination.lng.toFixed(5)}`
                  : "Localização do cliente pendente — cadastre o link do mapa com coordenadas"}
              </p>
            </div>
          </div>

          <div className="absolute bottom-4 left-1/2 flex w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/40 bg-white/95 p-2 shadow-2xl backdrop-blur">
            {!started ? (
              <Button
                type="button"
                className="h-11 flex-1 bg-[#33ccff] text-slate-900 hover:bg-[#1eb8ea] font-semibold"
                onClick={() => void handleStart()}
                disabled={busy || !destination}
                title={
                  destination
                    ? "Abrir o Waze e iniciar o trajeto até o cliente"
                    : "Destino sem coordenadas válidas"
                }
              >
                <Navigation className="mr-2 h-4 w-4" />
                {busy ? "Iniciando..." : "Iniciar trajeto"}
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  className="h-11 flex-1 bg-[#33ccff] text-slate-900 hover:bg-[#1eb8ea] font-semibold"
                  onClick={() => destination && openWazeNavigation(destination)}
                  disabled={!destination}
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Reabrir Waze
                </Button>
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
              </>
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
