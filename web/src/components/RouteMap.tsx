import type { PickupStop } from '@/types/adminPickup';
import { classNames } from '@/utils/classNames';
import { placeStops } from '@/utils/routeMap';

import styles from './RouteMap.module.css';

type RouteMapProps = {
  /** Such as "Map of the route for Bilal Ahmed". */
  label: string;
  /** In route order. */
  stops: readonly PickupStop[];
  /** In copper. Otherwise it is the next stop. */
  selected?: string;
  /** A stop without an agent has no number and no line. */
  isRoute: boolean;
};

const size = { width: 432, height: 360 };

/**
 * Draws the stops where they are in relation to each other, without streets, as in the mobile app.
 * It needs no map service and no key. The list beside it says the same as text.
 */
export function RouteMap({ label, stops, selected, isRoute }: RouteMapProps) {
  const points = placeStops(stops, size);
  const route = isRoute ? points.filter(({ stop }) => stop.location) : [];
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size.width} ${size.height}`}
      className={styles.map}
    >
      {route.slice(1).map(({ stop, x, y }, index) => {
        const from = route[index];
        return from ? (
          <line
            key={stop.reference}
            x1={from.x}
            y1={from.y}
            x2={x}
            y2={y}
            className={classNames(styles.line, from.stop.isCollected && styles.past)}
          />
        ) : null;
      })}
      {points.map(({ stop, x, y }) => {
        const { reference, number, area, location, isCollected, isNext } = stop;
        const isMarked = selected ? reference === selected : isNext || !isRoute;
        const face = !location ? 'missing' : isMarked ? 'marked' : isCollected ? 'done' : 'later';
        return (
          <g key={reference} className={styles[face]}>
            <circle cx={x} cy={y} r={location ? (isMarked ? 18 : 15) : 26} />
            {isRoute ? (
              <text x={x} y={y + 5} className={styles.number}>
                {location ? number : `${number}?`}
              </text>
            ) : null}
            <text x={x} y={y + 42} className={styles.area}>
              {area}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
