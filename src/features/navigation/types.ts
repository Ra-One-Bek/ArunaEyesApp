export type RouteStep = {
  id: string;
  instruction: string;
  distance: string;
  duration: string;
};

export type LatLng = [number, number];

export type RouteResult = {
  from: string;
  to: string;
  totalDistance: string;
  totalDuration: string;
  steps: RouteStep[];

  // добавим:
  fromCoord?: LatLng; // [lat, lng]
  toCoord?: LatLng;   // [lat, lng]
  geometry?: LatLng[]; // линия маршрута
};

export type ViewMode = "map" | "steps";