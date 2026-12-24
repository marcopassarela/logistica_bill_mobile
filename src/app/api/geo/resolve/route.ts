import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ALLOWED_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "google.com",
  "www.google.com",
  "maps.google.com",
]);

function extractCoordinates(value: string) {
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|center|destination|daddr)=(-?\d+(?:\.\d+)?)[,%+ ]+(-?\d+(?:\.\d+)?)/i,
    /\/(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)(?:[/?&]|$)/,
  ];

  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (!match) continue;

    const lat = Number(match[1]);
    const lng = Number(match[2]);

    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { lat, lng };
    }
  }

  try {
    const url = new URL(value);
    for (const key of ["q", "query", "ll", "center", "destination", "daddr"]) {
      const candidate = url.searchParams.get(key);
      if (!candidate) continue;

      const match = candidate.match(/(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/);
      if (!match) continue;

      const lat = Number(match[1]);
      const lng = Number(match[2]);

      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180
      ) {
        return { lat, lng };
      }
    }
  } catch {
    // URL incompleta ou inválida.
  }

  return null;
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const raw = new URL(req.url).searchParams.get("url")?.trim();
  if (!raw || raw.length > 2048) {
    return NextResponse.json({ error: "Link inválido" }, { status: 400 });
  }

  let current: URL;
  try {
    current = new URL(raw);
  } catch {
    return NextResponse.json({ error: "Link inválido" }, { status: 400 });
  }

  if (
    current.protocol !== "https:" ||
    !["maps.app.goo.gl", "goo.gl"].includes(current.hostname.toLowerCase())
  ) {
    return NextResponse.json({ error: "Domínio não permitido" }, { status: 400 });
  }

  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (
      current.protocol !== "https:" ||
      !ALLOWED_HOSTS.has(current.hostname.toLowerCase())
    ) {
      return NextResponse.json({ error: "Redirecionamento não permitido" }, { status: 400 });
    }

    const direct = extractCoordinates(current.toString());
    if (direct) {
      return NextResponse.json(direct, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    try {
      const response = await fetch(current.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": "LogisticasBill/1.0",
          Range: "bytes=0-0",
        },
        signal: AbortSignal.timeout(8000),
      });

      const location = response.headers.get("location");
      if ([301, 302, 303, 307, 308].includes(response.status) && location) {
        const next = new URL(location, current);

        if (
          next.protocol !== "https:" ||
          !ALLOWED_HOSTS.has(next.hostname.toLowerCase())
        ) {
          return NextResponse.json({ error: "Redirecionamento não permitido" }, { status: 400 });
        }

        current = next;
        continue;
      }

      const finalUrl = response.url || current.toString();
      const coordinates = extractCoordinates(finalUrl);

      if (coordinates) {
        return NextResponse.json(coordinates, {
          headers: { "Cache-Control": "no-store" },
        });
      }

      break;
    } catch {
      break;
    }
  }

  return NextResponse.json(
    { error: "O Google Maps não forneceu coordenadas para este link." },
    { status: 404 },
  );
}