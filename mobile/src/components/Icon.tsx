import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors, type ColorName } from '@/theme';

/** Shapes copied from the 24 x 24 icons in the designs. */
const shapes = {
  back: <Path d="M19 12H5M11 6l-6 6 6 6" />,
  send: <Path d="M12 19V5M6 11l6-6 6 6" />,
  close: <Path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  check: <Path d="m5.5 12.5 4.25 4.25L18.5 8" />,
  chevronRight: <Path d="m9.5 6 6 6-6 6" />,
  chevronDown: <Path d="m6 9.5 6 6 6-6" />,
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
  // Not in the designs. Drawn to match them.
  camera: (
    <>
      <Path d="M4 8.5a2 2 0 0 1 2-2h2L9.5 4.5h5L16 6.5h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <Circle cx={12} cy={12.5} r={3.25} />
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
  bell: (
    <>
      <Path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5L19 18H5z" />
      <Path d="M10.25 20.5h3.5" />
    </>
  ),
  home: <Path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />,
  list: <Path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  impact: <Path d="M5 20v-7M12 20V5M19 20v-10" />,
  profile: (
    <>
      <Circle cx={12} cy={8.5} r={3.75} />
      <Path d="M4.75 20c.7-3.7 3.6-5.5 7.25-5.5s6.55 1.8 7.25 5.5" />
    </>
  ),
  navigate: <Path d="M20 4 4 11l7 2 2 7z" />,
  route: (
    <>
      <Circle cx={6} cy={18} r={2.25} />
      <Circle cx={18} cy={6} r={2.25} />
      <Path d="M8.25 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.75" />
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
