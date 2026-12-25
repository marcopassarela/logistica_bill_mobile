import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const body = await req.json();
  const points = body.points as { lat: number; lng: number }[] | undefined;
  if (!points || points.length < 2) {
    return NextResponse.json({ error: "Mínimo 2 pontos" }, { status: 400 });
  }

  const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`;

  let data: any;

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ error: "Falha no serviço de rotas." }, { status: 502 });
    }

    data = await res.json();
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    return NextResponse.json(
      { error: timedOut ? "O cálculo da rota demorou demais. Tente novamente." : "Serviço de rotas indisponível." },
      { status: timedOut ? 504 : 502 }
    );
  }
  if (data.code !== "Ok" || !data.routes?.[0]) {
    return NextResponse.json({ error: "Rota não encontrada" }, { status: 404 });
  }

  const route = data.routes[0];
  const geometry = (route.geometry.coordinates as [number, number][]).map(
    ([lng, lat]) => [lat, lng] as [number, number]
  );

  const steps = (route.legs ?? []).flatMap((leg: any) =>
    (leg.steps ?? []).map((step: any) => ({
      distance: Number(step.distance ?? 0),
      name: String(step.name ?? ""),
      maneuver: {
        type: String(step.maneuver?.type ?? "continue"),
        modifier: step.maneuver?.modifier ? String(step.maneuver.modifier) : undefined,
        location: [Number(step.maneuver?.location?.[0]), Number(step.maneuver?.location?.[1])] as [number, number],
      },
    })),
  );

  const instructions = (route.legs ?? []).flatMap((leg: any, legIndex: number) =>
    (leg.steps ?? []).map((step: any, stepIndex: number) => {
      const maneuver = step.maneuver ?? {};
      const type = String(maneuver.type ?? "");
      const modifier = String(maneuver.modifier ?? "").replace("slight-", "").replace("-", " ");
      const road = String(step.name ?? "").trim();
      const roadText = road ? ` pela ${road}` : "";
      let text = "Siga em frente";
      if (type === "depart") text = road ? `Siga pela ${road}` : "Inicie o trajeto";
      else if (type === "arrive") text = "Você chegou ao destino";
      else if (type === "roundabout" || type === "rotary") text = "Entre na rotatória";
      else if (type === "merge") text = `Entre${roadText}`;
      else if (type === "fork") text = `Mantenha-se ${modifier || "na via principal"}${roadText}`;
      else if (modifier) text = `Vire ${modifier}${roadText}`;
      else if (type === "new name" || type === "continue") text = road ? `Continue pela ${road}` : "Continue em frente";
      return {
        id: `${legIndex}-${stepIndex}`,
        text,
        lat: Number(maneuver.location?.[1]),
        lng: Number(maneuver.location?.[0]),
        distanceM: Number(step.distance ?? 0),
      };
    }),
  ).filter((instruction: { lat: number; lng: number }) => Number.isFinite(instruction.lat) && Number.isFinite(instruction.lng));

  return NextResponse.json({
    distanceKm: route.distance / 1000,
    durationMin: route.duration / 60,
    geometry,
    instructions,
    steps,
  });
}
