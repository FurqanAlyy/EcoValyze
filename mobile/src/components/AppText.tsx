import { Text, type TextProps } from 'react-native';

import {
  colors,
  fontFamilies,
  typography,
  type ColorName,
  type FontWeightName,
  type TypographyName,
} from '@/theme';

export type AppTextProps = TextProps & {
  variant?: TypographyName;
  weight?: FontWeightName;
  color?: ColorName;
  /** Equal-width digits, for prices, dates and counts. */
  tabular?: boolean;
};

export function AppText({
  variant = 'body',
  weight = 'regular',
  color = 'text',
  tabular = false,
  style,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        typography[variant],
        { fontFamily: fontFamilies[weight], color: colors[color] },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
