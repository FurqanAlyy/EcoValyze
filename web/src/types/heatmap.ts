import type { LahoreArea } from './pickup';
import type { DeviceCategory } from './submission';

export const heatmapDays = [7, 30, 90] as const;
export type HeatmapDays = (typeof heatmapDays)[number];
export type HeatmapQuery = { days: HeatmapDays; category?: DeviceCategory };

export type Heatmap = {
  /** Only areas with enough devices, the highest number first. */
  areas: { area: LahoreArea; count: number }[];
  /** Areas with fewer, also those with none. Their numbers are never sent, and no total is either. */
  hidden: LahoreArea[];
  smallest: number;
};
