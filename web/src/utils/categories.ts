import type { DeviceCategory } from '@/types/submission';

export const categoryLabels: Record<DeviceCategory, string> = {
  smartphone: 'Smartphones',
  laptop: 'Laptops',
  tablet: 'Tablets',
};

export const categoryOptions = (['smartphone', 'laptop', 'tablet'] as const).map((value) => ({
  value,
  label: categoryLabels[value],
}));

/** One of them, such as "smartphone". */
export const categoryNouns: Record<DeviceCategory, string> = {
  smartphone: 'smartphone',
  laptop: 'laptop',
  tablet: 'tablet',
};

/** Such as "50 smartphones, 9.2 kg". */
export function describeLot(lot: {
  category: DeviceCategory;
  deviceCount: number;
  weightKg: number;
}): string {
  const noun = categoryLabels[lot.category].toLowerCase();
  return `${lot.deviceCount} ${noun}, ${formatWeight(lot.weightKg)}`;
}

/** Such as "9.0 kg". */
export function formatWeight(kilograms: number): string {
  return `${kilograms.toFixed(1)} kg`;
}
