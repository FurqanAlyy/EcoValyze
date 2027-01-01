import type { AgentStop } from '@/types/agent';

export type MapSize = { width: number; height: number };
export type MapPoint = { stop: AgentStop; number: number; x: number; y: number };

/** Keeps the markers and their labels inside the map. */
const margin = { side: 48, top: 36, bottom: 56 };
const markerGap = 50;

/**
 * Where each numbered stop is drawn. A stop without a location is drawn in the middle of its area.
 * Returns null when a location is not valid, so the list is shown instead.
 */
export function placeStops(stops: AgentStop[], { width, height }: MapSize): MapPoint[] | null {
  const items = stops.flatMap((stop) =>
    stop.number === null
      ? []
      : [{ stop, number: stop.number, place: stop.location ?? stop.areaLocation }],
  );
  const isValid = items.every(
    ({ place: { latitude, longitude } }) =>
      Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180,
  );
  if (!isValid) return null;
  if (items.length === 0) return [];

  // A degree of longitude is shorter than a degree of latitude, so the shape stays true.
  const middle = (items[0].place.latitude * Math.PI) / 180;
  const flat = items.map(({ place }) => ({
    x: place.longitude * Math.cos(middle),
    y: -place.latitude,
  }));
  const left = Math.min(...flat.map(({ x }) => x));
  const top = Math.min(...flat.map(({ y }) => y));
  const spanX = Math.max(...flat.map(({ x }) => x)) - left;
  const spanY = Math.max(...flat.map(({ y }) => y)) - top;
  const roomX = Math.max(1, width - margin.side * 2);
  const roomY = Math.max(1, height - margin.top - margin.bottom);
  const scale = Math.min(roomX / Math.max(spanX, 0.01), roomY / Math.max(spanY, 0.01));
  const points = flat.map(({ x, y }, index) => ({
    ...items[index],
    x: margin.side + (roomX - spanX * scale) / 2 + (x - left) * scale,
    y: margin.top + (roomY - spanY * scale) / 2 + (y - top) * scale,
  }));
  separate(points, { width, height });
  return points.map(({ stop, number, x, y }) => ({ stop, number, x, y }));
}

/** Moves markers apart when they would cover each other, so each one can be tapped. */
function separate(points: { x: number; y: number }[], { width, height }: MapSize): void {
  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), Math.max(min, max));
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
