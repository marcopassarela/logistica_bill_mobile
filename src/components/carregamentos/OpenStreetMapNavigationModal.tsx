"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, MapPin, Navigation, Play, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MapPoint, MapVehicle } from "@/components/map/MapView";

import { fetchDrivingRoute } from "@/lib/routing";
const MapView = dynamic(() => import("@/components/map/MapView"), { ssr: false });

type Coordinate = { lat: number; lng: number } | null;

type NavigationVoice = "female" | "male";

type NavigationStep = {
  distance: number;
  name: string;
  maneuver: {
    type: string;
    modifier: string;
    location: [number, number];
  };
};

function distanceBetweenMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 6371000 * 2 * Math.atan2(
    Math.sqrt(value),
    Math.sqrt(1 - value),
  );
}

function navigationInstruction(step: NavigationStep): string {
  const type = step.maneuver.type.toLowerCase();
  const modifier = step.maneuver.modifier.toLowerCase();

  if (type === "arrive") {
    return "Você está chegando ao destino.";
  }

  if (type === "roundabout" || type === "rotary") {
    return step.name
      ? `Entre na rotatória e siga as indicações para ${step.name}.`
      : "Entre na rotatória e siga as indicações da rota.";
  }

  const directions: Record<string, string> = {
    left: "vire à esquerda",
    right: "vire à direita",
    "slight left": "mantenha-se levemente à esquerda",
    "slight right": "mantenha-se levemente à direita",
    "sharp left": "vire acentuadamente à esquerda",
    "sharp right": "vire acentuadamente à direita",
    straight: "siga em frente",
    uturn: "faça o retorno",
  };

  let action = directions[modifier];

  if (type === "merge") action = "entre na via";
  if (type === "fork" && !action) action = "siga pela bifurcação indicada";
  if (type === "end of road" && !action) action = "vire na próxima via";
  if (type === "continue" && !action) action = "continue em frente";
  if (type === "new name" && !action) action = "continue pela via";

  if (!action) action = "siga pela rota indicada";

  return step.name
    ? `${action} na ${step.name}.`
    : `${action}.`;
}

export function requestDeviceCompassPermission(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);

  const orientationApi = window as Window & {
    DeviceOrientationEvent?: {
      requestPermission?: () => Promise<string>;
    };
  };

  const requestPermission =
    orientationApi.DeviceOrientationEvent?.requestPermission;

  if (!requestPermission) return Promise.resolve(true);

  try {
    return requestPermission
      .call(orientationApi.DeviceOrientationEvent)
      .then((permission) => permission === "granted")
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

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
  const candidates = [normalized, decodeURIComponent(normalized.replace(/\+/g, "%20"))];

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
      // ignore
    }
  }

  return null;
}

function haversineHeading(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLng = toRad(to.lng - from.lng);
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function OpenStreetMapNavigationModal({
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
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [street, setStreet] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [compassPermissionGranted, setCompassPermissionGranted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [routeGeometry, setRouteGeometry] = useState<[number, number][]>([]);
  const [routeDurationMin, setRouteDurationMin] = useState<number | null>(null);
  const [destinationAddress, setDestinationAddress] = useState<string | null>(null);
  const [resolvedDestination, setResolvedDestination] = useState<Coordinate>(null);
  const [resolvingDestination, setResolvingDestination] = useState(false);
  const [routeSteps, setRouteSteps] = useState<NavigationStep[]>([]);
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voicePreference, setVoicePreference] = useState<NavigationVoice>("female");
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceSettingsLoaded, setVoiceSettingsLoaded] = useState(false);
  const lastAnnouncedManeuver = useRef<string | null>(null);
  const lastHeadingPosition = useRef<{ lat: number; lng: number; at: number } | null>(null);
  const positionRef = useRef<Coordinate>(null);
  const lastRouteRequest = useRef<{
    lat: number;
    lng: number;
    at: number;
    destinationLat: number;
    destinationLng: number;
  } | null>(null);

  useEffect(() => {
    if (!open || !compassPermissionGranted) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const sensor = event as DeviceOrientationEvent & {
        webkitCompassHeading?: number;
      };

      let nextHeading: number | null = null;

      // Safari / iPhone: rumo magnetico fornecido pelo proprio aparelho.
      if (
        typeof sensor.webkitCompassHeading === "number" &&
        Number.isFinite(sensor.webkitCompassHeading)
      ) {
        nextHeading = sensor.webkitCompassHeading;
      } else if (
        (event.absolute || event.type === "deviceorientationabsolute") &&
        event.alpha != null &&
        Number.isFinite(event.alpha)
      ) {
        // Outros navegadores: orientacao absoluta do dispositivo.
        nextHeading = (360 - event.alpha + 360) % 360;
      }

      if (nextHeading != null) {
        setCompassHeading((nextHeading + 360) % 360);
      }
    };

    window.addEventListener("deviceorientation", handleOrientation, true);

    // Alguns navegadores Android disponibilizam este evento absoluto.
    window.addEventListener(
      "deviceorientationabsolute",
      handleOrientation as EventListener,
      true,
    );

    return () => {
      window.removeEventListener("deviceorientation", handleOrientation, true);
      window.removeEventListener(
        "deviceorientationabsolute",
        handleOrientation as EventListener,
        true,
      );
    };
  }, [open, compassPermissionGranted]);
  useEffect(() => {
    if (!open || !started) return;

    type WakeLockHandle = {
      release: () => Promise<void>;
      addEventListener: (type: "release", listener: () => void) => void;
    };

    type WakeLockNavigator = Navigator & {
      wakeLock?: {
        request: (type: "screen") => Promise<WakeLockHandle>;
      };
    };

    const wakeNavigator = navigator as WakeLockNavigator;
    let lock: WakeLockHandle | null = null;
    let disposed = false;

    const requestLock = async () => {
      if (disposed || document.visibilityState !== "visible" || lock) return;

      try {
        const nextLock = await wakeNavigator.wakeLock?.request("screen");
        if (!nextLock) return;

        if (disposed) {
          void nextLock.release().catch(() => undefined);
          return;
        }

        lock = nextLock;
        lock.addEventListener("release", () => {
          lock = null;
        });
      } catch {
        // Wake Lock indisponivel neste navegador ou dispositivo.
      }
    };

    void requestLock();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void requestLock();
      } else {
        lock = null;
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);

      if (lock) {
        const current = lock;
        lock = null;
        void current.release().catch(() => undefined);
      }
    };
  }, [open, started]);
  useEffect(() => {
    if (!open) {
      positionRef.current = null;
      setPosition(null);
      setStarted(false);
      setBusy(false);
      setStreet(null);
      setSpeedKmh(null);
      setHeading(null);
      setCompassHeading(null);
      lastHeadingPosition.current = null;
      return;
    }
    if (!navigator.geolocation) return;

    let lastReverse = 0;
    let lastPos: { lat: number; lng: number } | null = null;
    let lastAcceptedPosition: {
      lat: number;
      lng: number;
      at: number;
      accuracy: number;
    } | null = null;

    const watch = navigator.geolocation.watchPosition(
      async ({ coords }) => {
        const next = { lat: coords.latitude, lng: coords.longitude };
        const accuracy = Number.isFinite(coords.accuracy) ? coords.accuracy : Infinity;

        // Descarta posições com precisão insuficiente.
        if (!Number.isFinite(next.lat) || !Number.isFinite(next.lng) || accuracy > 35) {
          return;
        }

        const headingNow = Date.now();
        const previousAccepted = lastAcceptedPosition;

        if (previousAccepted) {
          const elapsedSeconds = Math.max(0.5, (headingNow - previousAccepted.at) / 1000);
          const latScale = 111320;
          const lngScale = 111320 * Math.cos((next.lat * Math.PI) / 180);
          const movedMeters = Math.hypot(
            (next.lat - previousAccepted.lat) * latScale,
            (next.lng - previousAccepted.lng) * lngScale,
          );

          // Evita saltos incompatíveis com a velocidade de um veículo.
          const maxAllowedMeters = Math.max(35, elapsedSeconds * 40 + 30);

          if (headingNow - previousAccepted.at < 20000 && movedMeters > maxAllowedMeters) {
            return;
          }
        }

        lastAcceptedPosition = {
          lat: next.lat,
          lng: next.lng,
          at: headingNow,
          accuracy,
        };
        positionRef.current = next;
        setPosition(next);

        if (coords.speed != null && coords.speed >= 0) {
          setSpeedKmh(Math.round(coords.speed * 3.6));
        } else {
          setSpeedKmh(null);
        }

        const gpsSpeed = coords.speed ?? 0;
        const previous = lastHeadingPosition.current;

        if (
          accuracy <= 50 &&
          coords.heading != null &&
          Number.isFinite(coords.heading) &&
          gpsSpeed > 0.7
        ) {
          // Prioriza o rumo real informado pelo GPS.
          setHeading((coords.heading + 360) % 360);

          lastHeadingPosition.current = {
            lat: next.lat,
            lng: next.lng,
            at: headingNow,
          };
        } else if (accuracy <= 50) {
          if (!previous) {
            lastHeadingPosition.current = {
              lat: next.lat,
              lng: next.lng,
              at: headingNow,
            };
          } else {
            const elapsed = headingNow - previous.at;
            const latScale = 111320;
            const lngScale = 111320 * Math.cos((next.lat * Math.PI) / 180);

            const movedMeters = Math.hypot(
              (next.lat - previous.lat) * latScale,
              (next.lng - previous.lng) * lngScale,
            );

            if (elapsed > 15000) {
              // Reinicia a referencia se a leitura ficou muito antiga.
              lastHeadingPosition.current = {
                lat: next.lat,
                lng: next.lng,
                at: headingNow,
              };
            } else if (movedMeters >= 8) {
              // Calcula o rumo pelo deslocamento acumulado.
              setHeading(haversineHeading(previous, next));

              // Atualiza a referencia somente depois do calculo.
              lastHeadingPosition.current = {
                lat: next.lat,
                lng: next.lng,
                at: headingNow,
              };
            }
          }
        }

        if (started) onLocationChange(next);

        const now = Date.now();
        const moved =
          !lastPos ||
          Math.abs(lastPos.lat - next.lat) > 0.0002 ||
          Math.abs(lastPos.lng - next.lng) > 0.0002;
        if (moved && now - lastReverse > 20000) {
          lastReverse = now;
          lastPos = next;
          try {
            const url = new URL("https://nominatim.openstreetmap.org/reverse");
            url.searchParams.set("format", "jsonv2");
            url.searchParams.set("lat", String(next.lat));
            url.searchParams.set("lon", String(next.lng));
            url.searchParams.set("zoom", "18");
            url.searchParams.set("addressdetails", "1");
            const res = await fetch(url.toString(), {
              headers: { Accept: "application/json" },
              signal: AbortSignal.timeout(6000),
            });
            if (!res.ok) return;
            const data = (await res.json()) as {
              address?: { road?: string; pedestrian?: string; suburb?: string; neighbourhood?: string };
              name?: string;
            };
            const road = data.address?.road || data.address?.pedestrian || data.name;
            const area = data.address?.suburb || data.address?.neighbourhood;
            setStreet(road && area ? `${road} · ${area}` : road || null);
          } catch {
            // ignore reverse geocode failures
          }
        }
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 },
    );

    return () => navigator.geolocation.clearWatch(watch);
  }, [open, started, onLocationChange]);

  useEffect(() => {
    if (!open || customer || !item) {
      setResolvedDestination(null);
      setResolvingDestination(false);
      return;
    }

    const urls = [item.mapaUrl, item.mapaUrl2].filter(
      (value): value is string => Boolean(value?.trim()),
    );

    const direct = urls.map((value) => parseCoordinates(value)).find(Boolean);
    if (direct) {
      setResolvedDestination(direct);
      setResolvingDestination(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function resolveShortLinks() {
      setResolvedDestination(null);

      const shortUrls = urls.filter((value) => {
        try {
          const parsed = new URL(value);
          return (
            parsed.protocol === "https:" &&
            ["maps.app.goo.gl", "goo.gl"].includes(parsed.hostname.toLowerCase())
          );
        } catch {
          return false;
        }
      });

      if (!shortUrls.length) {
        setResolvingDestination(false);
        return;
      }

      setResolvingDestination(true);

      try {
        for (const value of shortUrls) {
          const endpoint = new URL("/api/geo/resolve", window.location.origin);
          endpoint.searchParams.set("url", value);

          const response = await fetch(endpoint.toString(), {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          });

          if (!response.ok) continue;

          const result = await response.json();
          const lat = Number(result?.lat);
          const lng = Number(result?.lng);

          if (
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            Math.abs(lat) <= 90 &&
            Math.abs(lng) <= 180
          ) {
            if (!cancelled) setResolvedDestination({ lat, lng });
            return;
          }
        }
      } catch {
        // Mantém o aviso de destino sem coordenadas se a resolução falhar.
      } finally {
        if (!cancelled) setResolvingDestination(false);
      }
    }

    void resolveShortLinks();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    open,
    item?.id,
    item?.mapaUrl,
    item?.mapaUrl2,
    customer?.lat,
    customer?.lng,
  ]);
  const destination =
    customer ?? parseCoordinates(item?.mapaUrl) ?? parseCoordinates(item?.mapaUrl2) ?? resolvedDestination;
  useEffect(() => {
    if (!open || !destination) {
      setDestinationAddress(null);
      return;
    }

    let cancelled = false;

    async function carregarEnderecoDestino() {
      try {
        const url = new URL("https://nominatim.openstreetmap.org/reverse");
        url.searchParams.set("format", "jsonv2");
        url.searchParams.set("lat", String(destination!.lat));
        url.searchParams.set("lon", String(destination!.lng));
        url.searchParams.set("zoom", "18");
        url.searchParams.set("addressdetails", "1");

        const response = await fetch(url.toString(), {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(8000),
        });

        if (!response.ok) return;

        const data = (await response.json()) as {
          address?: {
            road?: string;
            pedestrian?: string;
            house_number?: string;
            suburb?: string;
            neighbourhood?: string;
            city?: string;
            town?: string;
            village?: string;
          };
          name?: string;
        };

        if (cancelled) return;

        const address = data.address;
        const road = address?.road || address?.pedestrian || data.name;
        const number = address?.house_number;
        const area =
          address?.suburb ||
          address?.neighbourhood ||
          address?.city ||
          address?.town ||
          address?.village;

        const fullAddress = [
          road ? (number ? `${road}, ${number}` : road) : null,
          area,
        ].filter(Boolean).join(" - ");

        setDestinationAddress(fullAddress || null);
      } catch {
        // Mantém o endereço cadastrado como alternativa.
      }
    }

    void carregarEnderecoDestino();

    return () => {
      cancelled = true;
    };
  }, [open, destination?.lat, destination?.lng]);


  const computedHeading = useMemo(() => {
    if (!started) return null;

    // Em movimento, prioriza o rumo do GPS. Em baixa velocidade,
    // utiliza a bússola quando a permissão foi concedida.
    const moving = (speedKmh ?? 0) >= 8;

    if (moving && heading != null) return heading;
    if (compassPermissionGranted && compassHeading != null) return compassHeading;

    return heading;
  }, [started, speedKmh, heading, compassHeading, compassPermissionGranted]);

  const previewPoints: MapPoint[] = useMemo(
    () =>
      destination
        ? [
            {
              key: item?.id,
              lat: destination.lat,
              lng: destination.lng,
              label: item?.clienteNome || "Destino",
              ordem: 1,
            },
          ]
        : [],
    [destination?.lat, destination?.lng, item?.id, item?.clienteNome],
  );

  const previewVehicles: MapVehicle[] = useMemo(
    () =>
      position
        ? [
            {
              key: "preview",
              lat: position.lat,
              lng: position.lng,
              label: placa,
              subtitle: motorista,
              online: true,
              speedKmh,
              heading: computedHeading,
              street,
            },
          ]
        : [],
    [position?.lat, position?.lng, placa, motorista, speedKmh, computedHeading, street],
  );

  useEffect(() => {
    if (!open || !position || !destination) {
      if (!open) {
        setRouteGeometry([]);
        setRouteSteps([]);
        lastRouteRequest.current = null;
        lastAnnouncedManeuver.current = null;
      }
      return;
    }

    const last = lastRouteRequest.current;
    const now = Date.now();

    const sameDestination =
      last?.destinationLat === destination.lat &&
      last?.destinationLng === destination.lng;

    const toRad = (value: number) => (value * Math.PI) / 180;
    const previousLat = last?.lat ?? position.lat;
    const previousLng = last?.lng ?? position.lng;
    const dLat = toRad(position.lat - previousLat);
    const dLng = toRad(position.lng - previousLng);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(position.lat)) *
        Math.cos(toRad(previousLat)) *
        Math.sin(dLng / 2) ** 2;

    const movedMeters =
      6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    if (sameDestination && last && movedMeters < 100 && now - last.at < 30000) {
      return;
    }

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      lastRouteRequest.current = {
        lat: position.lat,
        lng: position.lng,
        at: Date.now(),
        destinationLat: destination.lat,
        destinationLng: destination.lng,
      };

      const result = await fetchDrivingRoute([
        { lat: position.lat, lng: position.lng },
        { lat: destination.lat, lng: destination.lng },
      ]);

      if (cancelled) return;

      if (result?.geometry && result.geometry.length > 1) {
        setRouteGeometry(result.geometry);
        setRouteDurationMin(
          Number.isFinite(result.durationMin) ? result.durationMin : null,
        );
        setRouteSteps(
          Array.isArray(result.steps)
            ? result.steps.map((step) => ({
                ...step,
                maneuver: {
                  ...step.maneuver,
                  modifier: step.maneuver.modifier ?? "",
                },
              }))
            : [],
        );
      } else {
        setRouteGeometry([]);
        setRouteDurationMin(null);
        setRouteSteps([]);
      }
    }, 900);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, position?.lat, position?.lng, destination?.lat, destination?.lng]);

  // Carrega as preferencias salvas no dispositivo.
  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    try {
      const savedEnabled = localStorage.getItem("lb-navigation-voice-enabled");
      const savedVoice = localStorage.getItem("lb-navigation-voice");

      if (savedEnabled !== null) {
        setVoiceEnabled(savedEnabled !== "false");
      }

      if (savedVoice === "male" || savedVoice === "female") {
        setVoicePreference(savedVoice);
      }
    } catch {
      // O armazenamento local pode estar indisponivel.
    }

    setVoiceSettingsLoaded(true);
  }, [open]);

  // Persiste a escolha do motorista.
  useEffect(() => {
    if (!voiceSettingsLoaded || typeof window === "undefined") return;

    try {
      localStorage.setItem(
        "lb-navigation-voice-enabled",
        String(voiceEnabled),
      );
      localStorage.setItem("lb-navigation-voice", voicePreference);
    } catch {
      // A navegacao continua funcionando sem persistencia.
    }
  }, [voiceEnabled, voicePreference, voiceSettingsLoaded]);

  // Descobre as vozes instaladas no navegador ou aparelho.
  useEffect(() => {
    if (!open || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const synth = window.speechSynthesis;

    const loadVoices = () => {
      setAvailableVoices(synth.getVoices());
    };

    loadVoices();
    synth.addEventListener("voiceschanged", loadVoices);

    return () => {
      synth.removeEventListener("voiceschanged", loadVoices);
      synth.cancel();
    };
  }, [open]);

  function unlockNavigationSpeech() {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) return;

    try {
      window.speechSynthesis.resume();
      window.speechSynthesis.getVoices();
    } catch (error) {
      console.warn("Navigation speech initialization:", error);
    }
  }

  function speakNavigation(
    message: string,
    selectedVoice: NavigationVoice = voicePreference,
    interrupt = false,
  ) {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      console.warn("Speech synthesis not supported.");
      return;
    }

    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    if (voices.length > 0) setAvailableVoices(voices);

    const portugueseVoices = voices.filter((voice) =>
      voice.lang.toLowerCase().startsWith("pt"),
    );

    const genderPattern =
      selectedVoice === "female"
        ? /female|woman|feminina|mulher|maria|luciana|francisca|joana/i
        : /male|man|masculina|homem|antonio|daniel|ricardo|felipe/i;

    const matchingVoice = portugueseVoices.find((voice) =>
      genderPattern.test(voice.name + " " + voice.voiceURI),
    );

    const preferredBrazilian = portugueseVoices.find(
      (voice) => voice.lang.toLowerCase() === "pt-br",
    );

    const preferredNatural = portugueseVoices.find((voice) =>
      /enhanced|premium|natural|neural/i.test(
        voice.name + " " + voice.voiceURI,
      ),
    );

    const selected =
      matchingVoice ??
      preferredNatural ??
      preferredBrazilian ??
      portugueseVoices[0];

    const utterance = new SpeechSynthesisUtterance(message.trim());
    utterance.lang = selected?.lang || "pt-BR";
    utterance.rate = 0.92;
    utterance.pitch = 1;
    utterance.volume = 1;

    if (selected) utterance.voice = selected;

    utterance.onstart = () => {
      console.info("Navigation voice started:", utterance.lang, selected?.name || "system");
    };

    utterance.onend = () => {
      console.info("Navigation voice finished.");
    };

    utterance.onerror = (event) => {
      console.warn("Navigation voice error:", event.error);
    };

    const isIOS =
      /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    // No iOS, preserva a fila de fala do WebKit.
    if (!isIOS && (interrupt || synth.speaking || synth.pending)) {
      synth.cancel();
    }

    // speak deve ser chamado imediatamente no gesto do usuario.
    synth.speak(utterance);
    synth.resume();
  }

  function testNavigationVoice(selectedVoice: NavigationVoice) {
    const message =
      selectedVoice === "female"
        ? "Olá! Esta é a voz feminina da navegação. Vou orientar você durante o trajeto."
        : "Olá! Esta é a voz masculina da navegação. Vou orientar você durante o trajeto.";

    speakNavigation(message, selectedVoice, true);
  }

  // Anuncia a proxima manobra quando estiver proxima.
  useEffect(() => {
    if (!open || !started || !voiceEnabled || !position || routeSteps.length === 0) {
      return;
    }

    const candidates = routeSteps
      .filter((step) => {
        const type = step.maneuver?.type?.toLowerCase();
        const location = step.maneuver?.location;

        return (
          type !== "depart" &&
          type !== "arrive" &&
          Array.isArray(location) &&
          location.length >= 2 &&
          Number.isFinite(Number(location[0])) &&
          Number.isFinite(Number(location[1]))
        );
      })
      .map((step) => {
        const [lng, lat] = step.maneuver.location;

        return {
          step,
          distance: distanceBetweenMeters(position, {
            lat: Number(lat),
            lng: Number(lng),
          }),
        };
      })
      .sort((a, b) => a.distance - b.distance);

    const next = candidates.find((candidate) => {
      const location = candidate.step.maneuver.location;
      const key = [
        candidate.step.maneuver.type,
        candidate.step.maneuver.modifier,
        Number(location[0]).toFixed(5),
        Number(location[1]).toFixed(5),
        candidate.step.name,
      ].join("|");

      return key !== lastAnnouncedManeuver.current;
    });

    if (!next || next.distance > 250) return;

    const location = next.step.maneuver.location;
    const key = [
      next.step.maneuver.type,
      next.step.maneuver.modifier,
      Number(location[0]).toFixed(5),
      Number(location[1]).toFixed(5),
      next.step.name,
    ].join("|");

    lastAnnouncedManeuver.current = key;

    const instruction = navigationInstruction(next.step);
    const distance = Math.max(0, Math.round(next.distance / 25) * 25);

    const message =
      distance <= 35
        ? `Agora, ${instruction}`
        : `Em aproximadamente ${distance} metros, ${instruction}`;

    speakNavigation(message);
  }, [
    open,
    started,
    voiceEnabled,
    voicePreference,
    position?.lat,
    position?.lng,
    routeSteps,
    availableVoices,
  ]);

  if (!open || !item || typeof document === "undefined") return null;

  async function handleStart() {
    // Primeira fala diretamente no toque: necessario para desbloquear o audio no iOS.
    if (voiceEnabled) speakNavigation("Iniciando a navegacao.", voicePreference, true);
    // Solicita a permissão diretamente no clique do motorista.
    const compassPermissionRequest = requestDeviceCompassPermission();

    setBusy(true);
    try {
      const compassAllowed = await compassPermissionRequest;

      // Prepara o sensor enquanto o inicio do trajeto e confirmado.
      setCompassHeading(null);
      setHeading(null);
      lastHeadingPosition.current = null;
      setCompassPermissionGranted(compassAllowed);

      const currentPosition = positionRef.current ?? position;
      const ok = await onStart(currentPosition);

      if (ok) {
        setStarted(true);
      } else {
        setCompassPermissionGranted(false);
        setCompassHeading(null);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setBusy(true);
    try {
      if (await onCancel()) {
        setStarted(false);
        setCompassPermissionGranted(false);
        setCompassHeading(null);
        setHeading(null);
        lastHeadingPosition.current = null;
      }
    } finally {
      setBusy(false);
    }
  }

  function handleFinish() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoiceSettingsOpen(false);
    setStarted(false);
    setCompassPermissionGranted(false);
    setCompassHeading(null);
    setHeading(null);
    lastHeadingPosition.current = null;
    onFinish();
  }

  function handleClose() {
    const shouldCancelRoute = started;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoiceSettingsOpen(false);

    setBusy(false);
    setStarted(false);
    setCompassPermissionGranted(false);
    setCompassHeading(null);
    setHeading(null);
    lastHeadingPosition.current = null;

    // Fecha e desmonta o mapa antes de iniciar a requisição.
    onClose();

    if (shouldCancelRoute) {
      void Promise.resolve()
        .then(() => onCancel())
        .catch(() => undefined);
    }
  }

  return createPortal(
    (
      <div className="fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col bg-slate-950">
        <div className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/95 px-3 py-2 text-white shadow-lg backdrop-blur sm:px-5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              Navegação · {item.clienteNome || "Cliente"}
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

          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="relative min-h-0 flex-1">
          <MapView
            points={previewPoints}
            vehicles={previewVehicles}
            routeGeometry={routeGeometry}
            vehicleIconStyle="arrow"
            showVehicleHud
            hudVehicleKey="preview"
            navigationMode
            followVehicleKey="preview"
            focusToken={started ? 1 : 0}
            followZoom={started ? 17 : 16}
            height="100%"
          />

          <button
            type="button"
            onClick={() => {
                      unlockNavigationSpeech();
                      setVoiceSettingsOpen(true);
                    }}
            aria-label="Configurar orientacoes por voz"
            title="Orientacoes por voz"
            className="absolute left-4 top-20 z-[1100] flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-950/90 text-white shadow-xl backdrop-blur transition hover:bg-slate-800"
          >
            {voiceEnabled ? (
              <Volume2 className="h-5 w-5" />
            ) : (
              <VolumeX className="h-5 w-5" />
            )}
          </button>

          {voiceSettingsOpen && (
            <div className="absolute inset-0 z-[1300] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="navigation-voice-title"
                className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 p-5 text-white shadow-2xl"
              >
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <h2 id="navigation-voice-title" className="text-base font-semibold">
                      Orientacoes por voz
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Escolha e teste a voz da navegacao.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceSettingsOpen(false);
                      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
                    }}
                    aria-label="Fechar configuracoes de voz"
                    className="rounded-full p-2 text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-3">
                  {([
                    ["female", "Voz feminina"],
                    ["male", "Voz masculina"],
                  ] as const).map(([voice, label]) => (
                    <div
                      key={voice}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                        voicePreference === voice
                          ? "border-blue-400 bg-blue-500/10"
                          : "border-white/10 bg-white/5"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{label}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {voicePreference === voice ? "Voz selecionada" : "Disponivel conforme o aparelho"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => testNavigationVoice(voice)}
                          className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs hover:bg-white/10"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Testar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVoicePreference(voice);
                            setVoiceEnabled(true);
                            testNavigationVoice(voice);
                          }}
                          className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold hover:bg-blue-500"
                        >
                          Usar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-xs leading-relaxed text-slate-300">
                    As vozes dependem do navegador e do dispositivo. Se houver
                    apenas uma voz em portugues instalada, os dois testes poderao
                    utilizar a mesma voz, com pequena variacao de entonacao.
                  </p>
                  {availableVoices.length === 0 && (
                    <p className="mt-2 text-xs text-amber-300">
                      Aguardando as vozes disponiveis no dispositivo.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setVoiceEnabled(!voiceEnabled);
                    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
                  }}
                  aria-pressed={!voiceEnabled}
                  className={`mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${
                    voiceEnabled
                      ? "border-white/15 bg-white/5 hover:bg-white/10"
                      : "border-amber-400/40 bg-amber-500/10 text-amber-200"
                  }`}
                >
                  {voiceEnabled ? (
                    <>
                      <VolumeX className="h-4 w-4" />
                      Desativar orientacoes por voz
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" />
                      Ativar orientacoes por voz
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setVoiceSettingsOpen(false);
                    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
                  }}
                  className="mt-3 h-10 w-full rounded-xl bg-white text-sm font-semibold text-slate-900 hover:bg-slate-200"
                >
                  Concluir
                </button>
              </div>
            </div>
          )}

          {!destination && (
            <div className="pointer-events-none absolute left-1/2 top-14 z-[1000] max-w-sm -translate-x-1/2 rounded-lg border border-amber-400/50 bg-amber-50/95 px-3 py-2 text-center text-xs text-amber-900 shadow">
              {resolvingDestination ? "Resolvendo link do Google Maps..." : "Destino sem coordenadas. Verifique o link de localização cadastrado."}
            </div>
          )}

          <div className="absolute bottom-4 left-1/2 z-[1100] flex w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/20 bg-slate-950/95 p-2 shadow-2xl backdrop-blur">
            <div className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Destino
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold text-white">
                {destinationAddress ||
                  [item.clienteBairro, item.clienteCidade].filter(Boolean).join(" - ") ||
                  item.clienteNome ||
                  "Endereço não disponível"}
              </p>
              <p className="mt-1 text-xs font-medium text-emerald-300">
                {routeDurationMin != null
                  ? `Tempo restante estimado: ${Math.max(1, Math.ceil(routeDurationMin))} min`
                  : started
                    ? "Calculando tempo restante..."
                    : "Tempo estimado após iniciar o trajeto"}
              </p>
            </div>
            {!started ? (
              <Button
                type="button"
                className="h-11 flex-1 bg-blue-700 text-white hover:bg-blue-800"
                onClick={() => void handleStart()}
                disabled={busy || !destination || resolvingDestination}
              >
                <Navigation className="mr-2 h-4 w-4" />
                {busy ? "Iniciando..." : "Iniciar trajeto"}
              </Button>
            ) : (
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
            )}
            <Button
              type="button"
              className="h-11 flex-1 bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={handleFinish}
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

