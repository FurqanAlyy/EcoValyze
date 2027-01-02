// The same rules as mobile/src/utils/routeMap.ts, with smaller markers.
import type { PickupStop } from '@/types/adminPickup';

export type MapSize = { width: number; height: number };
type MapPoint = { stop: PickupStop; x: number; y: number };

/** Keeps the markers and their labels inside the map. */
const margin = { side: 48, top: 36, bottom: 56 };
const markerGap = 50;

/** Where each stop is drawn. A stop without a location is drawn in the middle of its area. */
export function placeStops(stops: readonly PickupStop[], { width, height }: MapSize): MapPoint[] {
  const places = stops.map(({ location, areaLocation }) => location ?? areaLocation);
  const [first] = places;
  if (!first) return [];
  // A degree of longitude is shorter than a degree of latitude, so the shape stays true.
  const middle = (first.latitude * Math.PI) / 180;
  const flat = places.map(({ latitude, longitude }) => ({
    x: longitude * Math.cos(middle),
    y: -latitude,
  }));
  const left = Math.min(...flat.map(({ x }) => x));
  const top = Math.min(...flat.map(({ y }) => y));
  const spanX = Math.max(...flat.map(({ x }) => x)) - left;
  const spanY = Math.max(...flat.map(({ y }) => y)) - top;
  const roomX = width - margin.side * 2;
  const roomY = height - margin.top - margin.bottom;
  const scale = Math.min(roomX / Math.max(spanX, 0.01), roomY / Math.max(spanY, 0.01));
  const points = stops.map((stop, index) => ({
    stop,
    x: margin.side + (roomX - spanX * scale) / 2 + ((flat[index]?.x ?? left) - left) * scale,
    y: margin.top + (roomY - spanY * scale) / 2 + ((flat[index]?.y ?? top) - top) * scale,
  }));
  separate(points, { width, height });
  return points;
}

/** Moves markers apart when they would cover each other. */
function separate(points: { x: number; y: number }[], { width, height }: MapSize): void {
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
  for (let round = 0; round < 60; round += 1) {
    let moved = false;
    points.forEach((a, index) => {
      for (const b of points.slice(index + 1)) {
        const distance = Math.hypot(b.x - a.x, b.y - a.y);
        if (distance >= markerGap) continue;
        moved = true;
        // Two markers at the same place need a direction.
        const angle = distance < 0.5 ? index * 2.4 : Math.atan2(b.y - a.y, b.x - a.x);
        const push = (markerGap - distance) / 2 + 0.5;
        a.x -= Math.cos(angle) * push;
        a.y -= Math.sin(angle) * push;
        b.x += Math.cos(angle) * push;
        b.y += Math.sin(angle) * push;
      }
    });
    for (const point of points) {
      point.x = clamp(point.x, 28, width - 28);
      point.y = clamp(point.y, 28, height - 48);
    }
    if (!moved) return;
  }
}
