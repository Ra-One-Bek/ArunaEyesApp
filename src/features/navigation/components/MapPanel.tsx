import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Popup, Polyline, TileLayer, useMap } from "react-leaflet";
import type { LatLng, RouteResult } from "../types";

export type CityMode = "any" | "astana" | "almaty";

type OsrmRoute = {
  geometry: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
};

function FitBounds({ points }: { points: LatLng[] }) {
  const map = useMap();

  useEffect(() => {
    if (!points.length) return;
    map.fitBounds(points, { padding: [24, 24] });
  }, [map, points]);

  return null;
}

const CITY_PRESETS: Record<
  Exclude<CityMode, "any">,
  {
    label: string;
    countrycodes: string;
    viewbox: { left: number; top: number; right: number; bottom: number };
  }
> = {
  astana: {
    label: "Астана",
    countrycodes: "kz",
    viewbox: { left: 71.2, top: 51.3, right: 71.65, bottom: 50.95 },
  },
  almaty: {
    label: "Алматы",
    countrycodes: "kz",
    viewbox: { left: 76.7, top: 43.4, right: 77.2, bottom: 43.05 },
  },
};

async function geocodeNominatim(q: string, mode: CityMode): Promise<LatLng | null> {
  const params = new URLSearchParams({
    format: "json",
    limit: "1",
    q,
  });

  if (mode !== "any") {
    const preset = CITY_PRESETS[mode];
    params.set("q", `${q}, ${preset.label}, Казахстан`);
    params.set("countrycodes", preset.countrycodes);
    params.set(
      "viewbox",
      `${preset.viewbox.left},${preset.viewbox.top},${preset.viewbox.right},${preset.viewbox.bottom}`
    );
    params.set("bounded", "1");
  }

  const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) return null;

  const data: Array<{ lat: string; lon: string }> = await res.json();
  if (!data[0]) return null;

  return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
}

async function fetchOsrmRoute(from: LatLng, to: LatLng): Promise<OsrmRoute | null> {
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${from[1]},${from[0]};${to[1]},${to[0]}` +
    `?overview=full&geometries=geojson&steps=false`;

  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();

  const r = json?.routes?.[0];
  if (!r) return null;

  const coords: [number, number][] = r.geometry.coordinates;
  const geometry: LatLng[] = coords.map(([lon, lat]) => [lat, lon]);

  return {
    geometry,
    distanceMeters: r.distance,
    durationSeconds: r.duration,
  };
}

function formatKm(meters: number) {
  const km = meters / 1000;
  return `${km.toFixed(km < 10 ? 1 : 0)} км`;
}

function formatMin(seconds: number) {
  const min = Math.round(seconds / 60);
  return `${min} мин`;
}

export function MapPanel({
  route,
  onRouteUpdate,
  cityMode = "astana",
  userCoord,
  userAddress,
}: {
  route: RouteResult | null;
  onRouteUpdate?: (patch: Partial<RouteResult>) => void;
  cityMode?: CityMode;
  userCoord?: LatLng | null;
  userAddress?: string | null;
}) {
  const [loading, setLoading] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const center = useMemo<LatLng>(() => {
    if (route?.fromCoord) return route.fromCoord;
    return [51.1694, 71.4491];
  }, [route?.fromCoord]);

  const pointsToFit = useMemo(() => {
    const pts: LatLng[] = [];
    if (route?.fromCoord) pts.push(route.fromCoord);
    if (route?.toCoord) pts.push(route.toCoord);
    if (route?.geometry?.length) pts.push(...route.geometry);
    return pts;
  }, [route?.fromCoord, route?.toCoord, route?.geometry]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!route) return;

      setMapError(null);
      setLoading(true);

      try {
        const fromCoord = route.fromCoord ?? (await geocodeNominatim(route.from, cityMode));
        const toCoord = route.toCoord ?? (await geocodeNominatim(route.to, cityMode));

        if (!fromCoord || !toCoord) {
          if (!cancelled) setMapError("Не удалось найти координаты для точек маршрута.");
          return;
        }

        const osrm = await fetchOsrmRoute(fromCoord, toCoord);
        if (!osrm) {
          if (!cancelled) setMapError("Не удалось построить маршрут на карте.");
          return;
        }

        if (!cancelled) {
          onRouteUpdate?.({
            fromCoord,
            toCoord,
            geometry: osrm.geometry,
            totalDistance: formatKm(osrm.distanceMeters),
            totalDuration: formatMin(osrm.durationSeconds),
          });
        }
      } catch {
        if (!cancelled) setMapError("Ошибка при загрузке карты или маршрута.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [route?.from, route?.to, cityMode]);

  const hasLine = !!route?.geometry?.length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-base font-semibold text-slate-900">Карта</div>
          <div className="text-sm text-slate-600">
            {route
              ? hasLine
                ? "Маршрут построен"
                : "Строим маршрут..."
              : "Постройте маршрут, чтобы увидеть его на карте"}
          </div>
        </div>

        {route ? (
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs text-slate-700 ring-1 ring-slate-200">
            {route.totalDistance} · {route.totalDuration}
          </span>
        ) : null}
      </div>

      {mapError ? (
        <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-100">{mapError}</div>
      ) : null}

      <div className="relative h-[420px] w-full overflow-hidden rounded-2xl ring-1 ring-slate-200">
        {loading ? (
          <div className="absolute inset-0 z-10 grid place-items-center bg-white/60 backdrop-blur">
            <div className="rounded-xl bg-white px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
              Загружаю маршрут...
            </div>
          </div>
        ) : null}

        <MapContainer center={center} zoom={13} scrollWheelZoom className="h-full w-full">
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

          {route?.fromCoord ? (
            <Marker position={route.fromCoord}>
              <Popup>Откуда: {route.from}</Popup>
            </Marker>
          ) : null}

          {route?.toCoord ? (
            <Marker position={route.toCoord}>
              <Popup>Куда: {route.to}</Popup>
            </Marker>
          ) : null}

          {route?.geometry?.length ? <Polyline positions={route.geometry} /> : null}

          {userCoord ? (
            <Marker position={userCoord}>
              <Popup>Вы здесь{userAddress ? `: ${userAddress}` : ""}</Popup>
            </Marker>
          ) : null}

          {pointsToFit.length ? <FitBounds points={pointsToFit} /> : null}
        </MapContainer>
      </div>
    </div>
  );
}
