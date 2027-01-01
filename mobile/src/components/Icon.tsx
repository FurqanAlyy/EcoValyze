import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors, type ColorName } from '@/theme';

/** Shapes copied from the 24 x 24 icons in the designs. */
const shapes = {
  back: <Path d="M19 12H5M11 6l-6 6 6 6" />,
  close: <Path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  check: <Path d="m5.5 12.5 4.25 4.25L18.5 8" />,
  chevronRight: <Path d="m9.5 6 6 6-6 6" />,
  alert: (
    <>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M12 8v4.5M12 16h.01" />
    </>
  ),
  circle: <Circle cx={12} cy={12} r={6} />,
  search: (
    <>
      <Circle cx={11} cy={11} r={6} />
      <Path d="m15.5 15.5 4.5 4.5" />
    </>
  ),
  call: (
    <Path d="M6 4h3.5l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z" />
  ),
  gallery: (
    <>
      <Rect x={4} y={4} width={16} height={16} rx={2} />
      <Circle cx={9} cy={9} r={1.5} />
      <Path d="m4.5 17 4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5" />
    </>
  ),
  smartphone: (
    <>
      <Rect x={7} y={3} width={10} height={18} rx={2} />
      <Path d="M11 18h2" />
    </>
  ),
  laptop: (
    <>
      <Rect x={5} y={5} width={14} height={10} rx={1.5} />
      <Path d="M2.5 19h19" />
    </>
  ),
  tablet: (
    <>
      <Rect x={5} y={3} width={14} height={18} rx={2} />
      <Path d="M11 18h2" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof shapes;

type IconProps = {
  name: IconName;
  size?: number;
  color?: ColorName;
};

/** Decorative. The control or text around it carries the accessible name. */
export function Icon({ name, size = 24, color = 'text' }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={colors[color]}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {shapes[name]}
    </Svg>
  );
}
