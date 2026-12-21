const NUM = "(-?\\d{1,3}\\.\\d+)";
// A ordem importa: primeiro o PINO do local; "@lat,lng" é só o centro da tela.
const URL_PATTERNS = [
  new RegExp(`!3d${NUM}!4d${NUM}`),
  new RegExp(`/(?:search|place|dir)/${NUM},[\\s+]*${NUM}`),
  new RegExp(`[?&](?:q|query|ll|destination)=(?:loc:)?${NUM}[,\\s+]+${NUM}`),
  new RegExp(`@${NUM},${NUM}`),
];
const PLAIN_PATTERN = /^(-?\d{1,3}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$/;

function safeDecode(value: string) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function parseCoordinatesFromLocation(value: string | null | undefined) {
  if (!value) return null;
  const input = safeDecode(value.trim());
  for (const pattern of [...URL_PATTERNS, PLAIN_PATTERN]) {
    const match = input.match(pattern);
    if (!match) continue;
    const lat = Number(match[1].replace(",", "."));
    const lng = Number(match[2].replace(",", "."));
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}

