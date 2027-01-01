// Mock only. The factors and weights are sample values, chosen to give the figures in the design.
// They are not from a published source.
import type { ImpactFactor, ImpactReport } from '@/types/impact';
import type { DeviceCategory, Submission } from '@/types/submission';
import { getSubmissionName } from '@/utils/submissions';

const sampleSource = 'Sample value, not from a published source.';

/** For each kg of device. */
const co2Factors: Record<DeviceCategory, number> = { laptop: 12.5, tablet: 19, smartphone: 30 };
const waterFactor = 960;
const hazardousFactor = 0.2;

const typicalWeights: Record<DeviceCategory, number> = {
  laptop: 1.8,
  tablet: 0.45,
  smartphone: 0.19,
};
const modelWeights: Partial<Record<string, number>> = {
  'HP Pavilion 15': 1.92,
  'Dell Inspiron 15': 1.76,
  'Samsung Galaxy Tab A7': 0.476,
  'Infinix Hot 10': 0.204,
};

const factors: ImpactFactor[] = [
  { label: 'CO2, laptop', value: co2Factors.laptop, unit: 'kg per kg of device' },
  { label: 'CO2, tablet', value: co2Factors.tablet, unit: 'kg per kg of device' },
  { label: 'CO2, phone', value: co2Factors.smartphone, unit: 'kg per kg of device' },
  { label: 'Water', value: waterFactor, unit: 'litres per kg of device' },
  { label: 'Hazardous material', value: hazardousFactor, unit: 'kg per kg of device' },
].map((factor) => ({ ...factor, source: sampleSource }));

/** Only paid devices count, each of them once. */
export function calculateImpact(submissions: Submission[]): ImpactReport {
  const paid = new Map(
    submissions
      .filter(({ status, payment }) => status === 'paid' && payment !== undefined)
      .map((submission) => [submission.id, submission]),
  );
  const devices = [...paid.values()]
    .map((submission) => {
      const { category } = submission.device;
      const name = getSubmissionName(submission);
      const weightKg = modelWeights[name] ?? typicalWeights[category];
      return {
        submissionId: submission.id,
        name,
        weightKg,
        co2Kg: Math.round(weightKg * co2Factors[category]),
      };
    })
    .sort((a, b) => b.co2Kg - a.co2Kg);
  const weight = devices.reduce((sum, { weightKg }) => sum + weightKg, 0);
  return {
    deviceCount: devices.length,
    co2Kg: devices.reduce((sum, { co2Kg }) => sum + co2Kg, 0),
    waterLitres: roundTo(weight * waterFactor, weight * waterFactor < 1000 ? 10 : 100),
    hazardousKg: roundTo(weight * hazardousFactor, weight * hazardousFactor < 0.1 ? 0.01 : 0.1),
    devices,
    factors,
  };
}

function roundTo(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(2));
}
