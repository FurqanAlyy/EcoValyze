// Mock only. Sample data: the phones are from the design, the laptops and tablets are examples.
import type { DeviceCategory, DeviceModel } from '@/types/submission';

const names: Record<DeviceCategory, [brand: string, name: string][]> = {
  smartphone: [
    ['Samsung', 'Galaxy A12'],
    ['Samsung', 'Galaxy A13'],
    ['Samsung', 'Galaxy A03s'],
    ['Samsung', 'Galaxy A32'],
    ['Samsung', 'Galaxy M12'],
    ['Infinix', 'Hot 10'],
    ['Infinix', 'Note 8'],
    ['Oppo', 'A54'],
    ['Vivo', 'Y20'],
    ['Xiaomi', 'Redmi 9C'],
    ['Tecno', 'Spark 7'],
  ],
  laptop: [
    ['HP', 'Pavilion 15'],
    ['HP', 'EliteBook 840'],
    ['Dell', 'Inspiron 15'],
    ['Dell', 'Latitude 5490'],
    ['Lenovo', 'ThinkPad T480'],
    ['Lenovo', 'IdeaPad 3'],
    ['Acer', 'Aspire 5'],
  ],
  tablet: [
    ['Lenovo', 'Tab M8'],
    ['Lenovo', 'Tab M10'],
    ['Samsung', 'Galaxy Tab A7'],
    ['Samsung', 'Galaxy Tab A8'],
    ['Huawei', 'MatePad T10'],
  ],
};

export function findModels(category: DeviceCategory): DeviceModel[] {
  return names[category].map(([brand, name]) => ({
    id: name.toLowerCase().replaceAll(' ', '-'),
    category,
    brand,
    name,
  }));
}
