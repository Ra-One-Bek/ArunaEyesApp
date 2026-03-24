import type { BuildRouteResponse, LatLng, RouteResult } from "./types";

const API_BASE =
  import.meta.env.VITE_BACKEND_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api";

type BuildRoutePayload = {
  from: string;
  to: string;
  fromCoord?: LatLng;
};

function formatMeters(meters: number) {
  if (meters < 1000) {
    return `${Math.round(meters)} м`;
  }

  const km = meters / 1000;
  return `${km.toFixed(km < 10 ? 1 : 0)} км`;
}

function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);

  if (minutes < 60) {
    return `${minutes} мин`;
  }

  const hours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;

  if (!restMinutes) {
    return `${hours} ч`;
  }

  return `${hours} ч ${restMinutes} мин`;
}

async function geocodePlace(query: string): Promise<LatLng | null> {
  const url = new URL("https://api.geoapify.com/v1/geocode/search");

  url.searchParams.set("text", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");

  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Не задан VITE_GEOAPIFY_API_KEY. Добавь его во фронтенд .env",
    );
  }

  url.searchParams.set("apiKey", apiKey);

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error("Не удалось найти адрес назначения.");
  }

  const data = await res.json();
  const item = data?.results?.[0];

  if (!item) {
    return null;
  }

  return [Number(item.lat), Number(item.lon)];
}

function mapBackendRouteToFrontend(
  data: BuildRouteResponse,
  from: string,
  to: string,
): RouteResult {
  return {
    from,
    to,
    totalDistance: formatMeters(data.route.totalDistanceMeters),
    totalDuration: formatDuration(data.route.totalDurationSeconds),
    fromCoord: [data.route.start.lat, data.route.start.lng],
    toCoord: [data.route.end.lat, data.route.end.lng],
    geometry: data.route.geometry.map((point) => [point.lat, point.lng]),
    steps: data.route.steps.map((step) => ({
      id: String(step.index),
      instruction: step.instruction,
      distance: formatMeters(step.distanceMeters),
      duration: formatDuration(step.durationSeconds),
      voiceHint: step.voiceHint,
      maneuver: step.maneuver,
      distanceMeters: step.distanceMeters,
      durationSeconds: step.durationSeconds,
    })),
  };
}

export async function buildBackendRoute(params: BuildRoutePayload) {
  const { from, to, fromCoord } = params;

  const start = fromCoord ?? (await geocodePlace(from));
  if (!start) {
    throw new Error("Не удалось определить точку отправления.");
  }

  const end = await geocodePlace(to);
  if (!end) {
    throw new Error("Не удалось определить точку назначения.");
  }

  const response = await fetch(`${API_BASE}/route/build`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      startLatitude: start[0],
      startLongitude: start[1],
      endLatitude: end[0],
      endLongitude: end[1],
      destinationName: to,
    }),
  });

  if (!response.ok) {
    throw new Error("Не удалось построить маршрут через backend.");
  }

  const data = (await response.json()) as BuildRouteResponse;

  return mapBackendRouteToFrontend(data, from, to);
}