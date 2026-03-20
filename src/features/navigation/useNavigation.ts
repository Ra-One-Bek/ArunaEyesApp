import { useMemo, useState } from "react";
import type { LatLng, RouteResult, ViewMode } from "./types";
import { buildMockRoute } from "./mockRoute";
import { speakRu, stopSpeak } from "./tts";

export function useNavigation() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [route, setRoute] = useState<RouteResult | null>(null);

  const [cityMode, setCityMode] = useState<"astana" | "almaty" | "any">("astana");

  const [isNavigating, setIsNavigating] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  const [view, setView] = useState<ViewMode>("map");
  const [error, setError] = useState<string | null>(null);

  const [userCoord, setUserCoord] = useState<LatLng | null>(null);
  const [userAddress, setUserAddress] = useState<string | null>(null);

  const canBuild = from.trim().length > 0 && to.trim().length > 0;

  const patchRoute = (patch: Partial<RouteResult>) => {
    setRoute((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const activeStep = useMemo(() => {
    if (!route) return null;
    return route.steps[Math.min(activeStepIndex, route.steps.length - 1)] ?? null;
  }, [route, activeStepIndex]);

  const buildRouteFromValues = (nextFrom: string, nextTo: string, fromCoord?: LatLng) => {
    setError(null);

    const trimmedFrom = nextFrom.trim();
    const trimmedTo = nextTo.trim();

    if (!trimmedFrom || !trimmedTo) {
      setError("Заполните поля 'Откуда' и 'Куда'.");
      return;
    }

    setFrom(trimmedFrom);
    setTo(trimmedTo);

    const result = buildMockRoute(trimmedFrom, trimmedTo);
    result.fromCoord = fromCoord;

    setRoute(result);
    setIsNavigating(false);
    setActiveStepIndex(0);
    setView("steps");
  };

  const buildRoute = () => {
    buildRouteFromValues(from, to);
  };

  const start = () => {
    setError(null);
    if (!route) {
      setError("Сначала постройте маршрут.");
      return;
    }
    setIsNavigating(true);
    setView("steps");
    const first = route.steps[0];
    if (first) speakRu(first.instruction);
  };

  const speakStep = () => {
    setError(null);
    if (!route) {
      setError("Сначала постройте маршрут.");
      return;
    }
    const step = route.steps[activeStepIndex];
    if (step) speakRu(step.instruction);
  };

  const next = () => {
    if (!route) return;
    const idx = Math.min(activeStepIndex + 1, route.steps.length - 1);
    setActiveStepIndex(idx);
    const step = route.steps[idx];
    if (isNavigating && step) speakRu(step.instruction);
  };

  const prev = () => {
    if (!route) return;
    const idx = Math.max(activeStepIndex - 1, 0);
    setActiveStepIndex(idx);
    const step = route.steps[idx];
    if (isNavigating && step) speakRu(step.instruction);
  };

  const stop = () => {
    setIsNavigating(false);
    stopSpeak();
  };

  const whereAmI = async () => {
    if (!("geolocation" in navigator)) {
      setError("Геолокация не поддерживается.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        setUserCoord([lat, lon]);

        const spoken = `Ваши координаты: широта ${lat.toFixed(5)}, долгота ${lon.toFixed(5)}`;
        setUserAddress(`${lat.toFixed(5)}, ${lon.toFixed(5)}`);
        speakRu(spoken);
      },
      () => {
        setError("Не удалось получить геолокацию.");
      },
      { enableHighAccuracy: true }
    );
  };

  return {
    userCoord,
    userAddress,
    whereAmI,

    cityMode,
    setCityMode,

    patchRoute,
    from,
    to,
    route,
    view,
    error,
    canBuild,
    isNavigating,
    activeStepIndex,
    activeStep,

    setFrom,
    setTo,
    setView,
    setActiveStepIndex,

    buildRoute,
    buildRouteFromValues,
    start,
    speakStep,
    next,
    prev,
    stop,
  };
}
