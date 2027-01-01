/** Every figure is an estimate, calculated by the server. */
export type ImpactReport = {
  /** Paid devices only, each counted once. */
  deviceCount: number;
  co2Kg: number;
  waterLitres: number;
  hazardousKg: number;
  /** Largest first. They add up to the CO2 total. */
  devices: { submissionId: string; name: string; weightKg: number; co2Kg: number }[];
  factors: ImpactFactor[];
};

export type ImpactFactor = {
  /** Such as "CO2, laptop". */
  label: string;
  value: number;
  /** Such as "kg per kg of device". */
  unit: string;
  source: string;
};
