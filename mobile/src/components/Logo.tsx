import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

type LogoProps = { size?: number };

/** Paths and colours copied from OnboardingDark.dc.html. Made for dark backgrounds. */
export function Logo({ size = 96 }: LogoProps) {
  return (
    <Svg
      testID="logo"
      width={size}
      height={size}
      viewBox="0 0 96 96"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path
        d="M74.5 57V20A11.5 11.5 0 0 0 63 8.5H33A11.5 11.5 0 0 0 21.5 20V76A11.5 11.5 0 0 0 33 87.5H44"
        fill="none"
        stroke={colors.onDark}
        strokeWidth={9}
        strokeLinejoin="round"
      />
      <Path
        d="M54 64H76A3 3 0 0 1 79 67V76A16 16 0 0 1 63 92H54A3 3 0 0 1 51 89V67A3 3 0 0 1 54 64Z"
        fill={colors.accent}
      />
    </Svg>
  );
}
