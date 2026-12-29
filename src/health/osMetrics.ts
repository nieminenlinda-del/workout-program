import { SAMPLE_TYPE } from './constants';
import { addCalendarDays } from './dates';
import type { HealthRepository } from './repository';
import type { DailyActiveEnergy, HealthSample } from './types';

export interface DailyMetric {
  date: string;
  value: number;
}

export interface HealthOsSnapshot {
  restingHr: DailyMetric[];
  hrv: DailyMetric[];
  sleepHours: DailyMetric[];
  steps: DailyMetric[];
  weightKg: DailyMetric[];
  dietaryKcal: DailyMetric[];
  proteinG: DailyMetric[];
  activeKcal: DailyMetric[];
  workouts: HealthSample[];
  heartRate: HealthSample[];
  hasAnyHealth: boolean;
}

function toKg(value: number, unit: string): number {
  const normalized = unit.trim().toLowerCase();
  if (normalized === 'lb' || normalized === 'lbs' || normalized === 'pound' || normalized === 'pounds') {
    return value * 0.45359237;
  }
  return value;
}

function toMs(value: number, unit: string): number {
  const normalized = unit.trim().toLowerCase();
  if (normalized === 's' || normalized === 'sec' || normalized === 'second' || normalized === 'seconds') {
    return value * 1000;
  }
  return value;
}

function toKcal(value: number, unit: string): number {
  const normalized = unit.trim().toLowerCase();
  if (normalized === 'kj' || normalized === 'kilojoule' || normalized === 'kilojoules') {
    return value / 4.184;
  }
  return value;
}

function meanByDay(samples: HealthSample[], mapValue: (sample: HealthSample) => number): DailyMetric[] {
  const buckets = new Map<string, number[]>();
  for (const sample of samples) {
    if (!sample.day) continue;
    const list = buckets.get(sample.day);
    const value = mapValue(sample);
    if (!Number.isFinite(value)) continue;
    if (list) list.push(value);
    else buckets.set(sample.day, [value]);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => ({
      date,
      value: values.reduce((sum, value) => sum + value, 0) / values.length,
    }));
}

function sumByDay(samples: HealthSample[], mapValue: (sample: HealthSample) => number): DailyMetric[] {
  const buckets = new Map<string, number>();
  for (const sample of samples) {
    if (!sample.day) continue;
    const value = mapValue(sample);
    if (!Number.isFinite(value)) continue;
    buckets.set(sample.day, (buckets.get(sample.day) ?? 0) + value);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));
}

function lastByDay(samples: HealthSample[], mapValue: (sample: HealthSample) => number): DailyMetric[] {
  const buckets = new Map<string, HealthSample>();
  for (const sample of samples) {
    if (!sample.day) continue;
    const prev = buckets.get(sample.day);
    if (!prev || sample.startDate >= prev.startDate) buckets.set(sample.day, sample);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, sample]) => ({ date, value: mapValue(sample) }));
}

export function sleepHoursByDay(samples: HealthSample[]): DailyMetric[] {
  return sumByDay(samples, (sample) => sample.value / 60);
}

export function dailyFromActive(rows: DailyActiveEnergy[]): DailyMetric[] {
  return [...rows]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((row) => ({ date: row.date, value: row.active_kcal }));
}

export async function loadHealthOsSnapshot(
  repo: HealthRepository,
  asOf: string,
  lookbackDays = 90,
): Promise<HealthOsSnapshot> {
  const start = addCalendarDays(asOf, -(lookbackDays - 1));
  const [
    resting,
    hrv,
    sleep,
    steps,
    weight,
    diet,
    protein,
    workouts,
    heartRate,
    daily,
    meta,
    sampleCount,
  ] = await Promise.all([
    repo.listByTypeRange(SAMPLE_TYPE.RestingHeartRate, start, asOf),
    repo.listByTypeRange(SAMPLE_TYPE.HeartRateVariability, start, asOf),
    repo.listByTypeRange(SAMPLE_TYPE.SleepAnalysis, start, asOf),
    repo.listByTypeRange(SAMPLE_TYPE.StepCount, start, asOf),
    repo.listByTypeRange(SAMPLE_TYPE.BodyMass, start, asOf),
    repo.listByTypeRange(SAMPLE_TYPE.DietaryEnergyConsumed, start, asOf),
    repo.listByTypeRange(SAMPLE_TYPE.DietaryProtein, start, asOf),
    repo.listByTypeRange(SAMPLE_TYPE.Workout, start, asOf),
    repo.listByTypeRange(SAMPLE_TYPE.HeartRate, start, asOf),
    repo.listDailyRange(start, asOf),
    repo.getMeta(),
    repo.countSamples(),
  ]);

  const snapshot: HealthOsSnapshot = {
    restingHr: meanByDay(resting, (sample) => sample.value),
    hrv: meanByDay(hrv, (sample) => toMs(sample.value, sample.unit)),
    sleepHours: sleepHoursByDay(sleep),
    steps: sumByDay(steps, (sample) => sample.value),
    weightKg: lastByDay(weight, (sample) => toKg(sample.value, sample.unit)),
    dietaryKcal: sumByDay(diet, (sample) => toKcal(sample.value, sample.unit)),
    proteinG: sumByDay(protein, (sample) => sample.value),
    activeKcal: dailyFromActive(daily),
    workouts,
    heartRate,
    hasAnyHealth: Boolean(meta) || sampleCount > 0 || daily.length > 0,
  };
  return snapshot;
}

export function emptyHealthOsSnapshot(): HealthOsSnapshot {
  return {
    restingHr: [],
    hrv: [],
    sleepHours: [],
    steps: [],
    weightKg: [],
    dietaryKcal: [],
    proteinG: [],
    activeKcal: [],
    workouts: [],
    heartRate: [],
    hasAnyHealth: false,
  };
}
