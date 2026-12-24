"use client";

import { Map, Navigation, Route, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export type OperationalRouteModalPoint = {
  id: string;
  nome: string;
  endereco: string | null;
  status: string;
  rotaEtaMin: number | null;
  lat: number | null;
  lng: number | null;
};

type Props = {
  open: boolean;
  point: OperationalRouteModalPoint | null;
  placa: string;
  velocidadeKmh: number | null;
  rua: string | null;
  rotaAtiva: boolean;
  iniciando: boolean;
  onClose: () => void;
  onStart: () => void;
  onMaps: () => void;
  onFinish: () => void;
};

export function OperationalRouteModal({
  open,
  point,
  placa,
  velocidadeKmh,
  rua,
  rotaAtiva,
  iniciando,
  onClose,
  onStart,
  onMaps,
  onFinish,
}: Props) {
  if (!open || !point) return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/35 p-3 sm:items-center sm:p-6" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-rota"
        className="w-full max-w-sm overflow-hidden rounded-2xl border bg-background shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b px-4 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Route className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="titulo-modal-rota" className="truncate text-sm font-bold">{point.nome}</h2>
            <p className="truncate text-xs text-muted-foreground">{point.endereco || "Cliente da rota"}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar e cancelar o trajeto visual" className="rounded-full p-2 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="grid grid-cols-3 gap-2 px-4 py-3 text-center">
          <div className="rounded-lg bg-muted/50 px-2 py-2"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">Velocidade</p><p className="text-sm font-semibold">{velocidadeKmh == null ? "—" : `${velocidadeKmh} km/h`}</p></div>
          <div className="rounded-lg bg-muted/50 px-2 py-2"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">Rua</p><p className="truncate text-sm font-semibold" title={rua || point.endereco || "—"}>{rua || point.endereco || "—"}</p></div>
          <div className="rounded-lg bg-muted/50 px-2 py-2"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">Caminhão</p><p className="truncate font-mono text-sm font-semibold">{placa}</p></div>
        </div>

        {rotaAtiva && <p className="px-4 pb-2 text-xs text-emerald-700">Rota ativa{point.rotaEtaMin != null ? ` · ETA ${point.rotaEtaMin} min` : ""}.</p>}

        <footer className="grid grid-cols-3 gap-2 border-t p-3">
          <Button type="button" size="sm" disabled={rotaAtiva || iniciando || point.lat == null || point.lng == null} onClick={onStart} className="text-xs">
            <Navigation className="mr-1 h-3.5 w-3.5" />{iniciando ? "Calculando" : "Iniciar rota"}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onMaps} className="text-xs"><Map className="mr-1 h-3.5 w-3.5" />Maps</Button>
          <Button type="button" size="sm" variant="outline" onClick={onFinish} className="text-xs">Finalizar entrega</Button>
        </footer>
      </section>
    </div>
  );
}
