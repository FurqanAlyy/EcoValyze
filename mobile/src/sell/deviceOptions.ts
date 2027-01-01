import type { Option } from '@/components/OptionSelector';
import type { Device, DeviceCategory, StorageSize } from '@/types/submission';
import { categoryNames } from '@/utils/submissions';

export const categoryOptions: Option<DeviceCategory>[] = [
  { value: 'smartphone', label: categoryNames.smartphone, icon: 'smartphone' },
  { value: 'laptop', label: categoryNames.laptop, icon: 'laptop' },
  { value: 'tablet', label: categoryNames.tablet, icon: 'tablet' },
];

export const powerOptions: Option<Device['powersOn']>[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'notSure', label: 'Not sure' },
];

const mobileSizes: StorageSize[] = ['16 GB', '32 GB', '64 GB', '128 GB', '256 GB', '512 GB'];
const laptopSizes: StorageSize[] = ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB'];

/** Before a type is chosen, the phone sizes are shown, as in the design. */
export function getStorageOptions(category: DeviceCategory | null): Option<StorageSize>[] {
  const sizes = category === 'laptop' ? laptopSizes : mobileSizes;
  return [
    ...sizes.map((size) => ({ value: size, label: size })),
    { value: 'notSure', label: 'Not sure' },
  ];
}
