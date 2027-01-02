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
