"use client";

import { MapPin, Truck } from "lucide-react";

type Coordinate = { lat: number; lng: number } | null;

type Props = {
  vehicle: Coordinate;
  vehicleLabel: string;
  customer: Coordinate;
  customerLabel: string;
  height?: string;
};

export default function WazeLiveMap({ vehicle, vehicleLabel, customer, customerLabel, height = "100%" }: Props) {
  const center = vehicle ?? customer ?? { lat: -15.78, lng: -47.93 };
  const url = `https://embed.waze.com/pt-BR/iframe?zoom=13&lat=${center.lat}&lon=${center.lng}&pin=1`;

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-200" style={{ height }}>
      <iframe
        title="Waze Live Map"
        src={url}
        className="h-full w-full border-0"
        loading="eager"
        allow="geolocation"
      />
      <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-col gap-2 sm:left-auto sm:w-80">
        <div className="rounded-xl border border-white/70 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
          <p className="flex items-center gap-2 text-xs font-semibold text-slate-900"><Truck className="h-4 w-4 text-blue-700" /> Caminhão {vehicleLabel}</p>
          <p className="mt-1 text-[11px] text-slate-600">{vehicle ? `${vehicle.lat.toFixed(5)}, ${vehicle.lng.toFixed(5)}` : "Aguardando localização do GPS"}</p>
        </div>
        <div className="rounded-xl border border-white/70 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
          <p className="flex items-center gap-2 text-xs font-semibold text-slate-900"><MapPin className="h-4 w-4 text-red-600" /> Cliente em atendimento</p>
          <p className="mt-1 truncate text-sm font-semibold text-slate-800">{customerLabel}</p>
          <p className="mt-1 text-[11px] text-slate-600">{customer ? `${customer.lat.toFixed(5)}, ${customer.lng.toFixed(5)}` : "Localização do cliente pendente"}</p>
        </div>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-white/90 px-2 py-1 text-[10px] text-slate-600 shadow">Waze Live Map · mapa atualizado pelo Waze</div>
    </div>
  );
}
