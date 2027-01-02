import { useId, useRef, type KeyboardEvent } from 'react';

import type { Heatmap } from '@/types/heatmap';
import { lahoreAreas, type LahoreArea } from '@/types/pickup';

import styles from './HeatmapPage.module.css';
import { areaShapes, riverPath } from './lahoreShapes';

const colors = [1, 2, 3, 4, 5].map((step) => `var(--heat-${step})`);

export type Scale = ReturnType<typeof createScale>;

/** Five steps of the same size, from the smallest number that is shown to the highest one. */
export function createScale(counts: readonly number[], smallest: number) {
  const highest = Math.max(smallest, ...counts);
  const size = Math.max(1, Math.ceil((highest - smallest + 1) / colors.length));
  const getStep = (count: number) =>
    Math.min(colors.length - 1, Math.floor((count - smallest) / size));
  return {
    getColor: (count: number) => colors[getStep(count)],
    /** White text on the two darkest ones. */
    isDark: (count: number) => getStep(count) >= 3,
    legend: colors.map((color, step) => {
      const from = smallest + step * size;
      const isLast = step === colors.length - 1;
      return {
        color,
        text: isLast && size > 1 ? `${from} or more` : size === 1 ? String(from) : `${from} to ${from + size - 1}`,
      };
    }),
  };
}

type LahoreMapProps = {
  heatmap: Heatmap;
  scale: Scale;
  selected: LahoreArea | undefined;
  onSelect: (area: LahoreArea) => void;
};

/**
 * Works like a group of radio buttons: Tab reaches the selected area, and the arrow keys, Home and
 * End select another one. The name and number of it are always written below the map.
 */
export function LahoreMap({ heatmap, scale, selected, onSelect }: LahoreMapProps) {
  const { areas, hidden, smallest } = heatmap;
  const stripes = useId();
  const shapes = useRef(new Map<LahoreArea, SVGGElement>());
  const counts = new Map(areas.map(({ area, count }) => [area, count]));
  // The same order as in the table, and then the hidden ones.
  const order = [...areas.map(({ area }) => area), ...hidden];
  const current = selected ?? order[0];
  const describe = (area: LahoreArea) => {
    const count = counts.get(area);
    return count === undefined
      ? `${area}, fewer than ${smallest} devices`
      : `${area}, ${count} devices`;
  };

  function onKeyDown(event: KeyboardEvent, area: LahoreArea) {
    const index = order.indexOf(area);
    const last = order.length - 1;
    const next = index === last ? 0 : index + 1;
    const before = index === 0 ? last : index - 1;
    const targets: Record<string, number> = {
      ArrowRight: next,
      ArrowDown: next,
      ArrowLeft: before,
      ArrowUp: before,
      Home: 0,
      End: last,
      ' ': index,
      Enter: index,
    };
    const target = order[targets[event.key] ?? -1];
    if (!target) return;
    event.preventDefault();
    onSelect(target);
    shapes.current.get(target)?.focus();
  }

  return (
    <section aria-label="Map" className={styles.section}>
      <div className={styles.map}>
        <svg
          viewBox="-1 14 478 648"
          role="radiogroup"
          aria-label="Simplified map of Lahore by area. The table has the same numbers."
          className={styles.drawing}
        >
          <defs>
            <pattern
              id={stripes}
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="7" height="7" className={styles.stripeBack} />
              <path d="M0 0V7" className={styles.stripe} />
            </pattern>
          </defs>
          {lahoreAreas.map((area) => {
            const { path, x, y, lines } = areaShapes[area];
            const count = counts.get(area);
            const isSelected = area === selected;
            return (
              <g
                key={area}
                ref={(shape) => {
                  if (shape) shapes.current.set(area, shape);
                  else shapes.current.delete(area);
                }}
                role="radio"
                aria-checked={isSelected}
                aria-label={describe(area)}
                tabIndex={area === current ? 0 : -1}
                onClick={() => onSelect(area)}
                onKeyDown={(event) => onKeyDown(event, area)}
                className={styles.shape}
              >
                <path
                  d={path}
                  fill={count === undefined ? `url(#${stripes})` : scale.getColor(count)}
                  className={isSelected ? styles.selectedShape : undefined}
                />
                <text
                  x={x}
                  y={y - (lines.length - 1) * 8 + 4}
                  className={count !== undefined && scale.isDark(count) ? styles.light : styles.dark}
                >
                  {lines.map((line, index) => (
                    <tspan key={line} x={x} dy={index === 0 ? 0 : 16}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
          <path d={riverPath} aria-hidden="true" className={styles.river} />
          <text x="314" y="72" aria-hidden="true" className={styles.riverName}>
            River Ravi
          </text>
        </svg>
        <div className={styles.legend}>
          <span className={styles.legendTitle}>Devices</span>
          {scale.legend.map(({ color, text }) => (
            <span key={text} className={styles.key}>
              <span aria-hidden="true" className={styles.swatch} style={{ background: color }} />
              {text}
            </span>
          ))}
          <span className={styles.key}>
            <svg aria-hidden="true" width="20" height="14" className={styles.swatch}>
              <rect width="20" height="14" fill={`url(#${stripes})`} />
            </svg>
            Fewer than {smallest}
          </span>
        </div>
        <span role="status" className={styles.selected}>
          {selected ? describe(selected) : 'Choose an area to see its number'}
        </span>
      </div>
      <p className={styles.quiet}>Simplified map, not to scale. The borders are not exact.</p>
    </section>
  );
}
