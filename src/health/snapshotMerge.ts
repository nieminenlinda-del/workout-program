import { helsinkiDay } from './dates';
import type { DailyMetric, HealthOsSnapshot } from './osMetrics';
import type { HealthSnapshotPlaintext, HealthSnapshotWorkout } from './snapshotSchema';
import type { HealthSample } from './types';
import { SAMPLE_TYPE } from './constants';
import { buildSample } from './dedupe';

function metricFromDays(
  days: HealthSnapshotPlaintext['days'],
  pick: (day: HealthSnapshotPlaintext['days'][number]) => number | null,
): DailyMetric[] {
  return days
    .filter((day) => pick(day) != null)
    .map((day) => ({ date: day.date, value: pick(day) as number }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function mergeMetric(preferred: DailyMetric[], fallback: DailyMetric[]): DailyMetric[] {
  const byDate = new Map<string, number>();
  for (const row of fallback) byDate.set(row.date, row.value);
  for (const row of preferred) byDate.set(row.date, row.value);
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));
}

function workoutSample(workout: HealthSnapshotWorkout): HealthSample {
  return buildSample({
    type: SAMPLE_TYPE.Workout,
    sourceName: workout.source ?? 'Apple Health',
    unit: 'kcal',
    value: workout.kcal ?? 0,
    startDate: new Date(workout.start).toISOString(),
    endDate: new Date(workout.end).toISOString(),
    day: helsinkiDay(workout.start),
  });
}

export function snapshotToHealthOs(snapshot: HealthSnapshotPlaintext): HealthOsSnapshot {
  return {
    restingHr: metricFromDays(snapshot.days, (day) => day.restingHr),
    hrv: metricFromDays(snapshot.days, (day) => day.hrvMs),
    sleepHours: metricFromDays(snapshot.days, (day) => (day.sleepMin == null ? null : day.sleepMin / 60)),
    steps: metricFromDays(snapshot.days, (day) => day.steps),
    weightKg: metricFromDays(snapshot.days, (day) => day.weightKg),
    dietaryKcal: metricFromDays(snapshot.days, (day) => day.kcal),
    proteinG: metricFromDays(snapshot.days, (day) => day.proteinG),
    activeKcal: metricFromDays(snapshot.days, (day) => day.activeKcal),
    workouts: snapshot.workouts.map(workoutSample),
    heartRate: [],
    hasAnyHealth: snapshot.days.length > 0 || snapshot.workouts.length > 0,
  };
}

/** Snapshot wins on overlapping days. IndexedDB fills gaps only. */
export function mergeHealthOs(snapshot: HealthOsSnapshot | null, indexed: HealthOsSnapshot): HealthOsSnapshot {
  if (!snapshot) return indexed;
  return {
    restingHr: mergeMetric(snapshot.restingHr, indexed.restingHr),
    hrv: mergeMetric(snapshot.hrv, indexed.hrv),
    sleepHours: mergeMetric(snapshot.sleepHours, indexed.sleepHours),
    steps: mergeMetric(snapshot.steps, indexed.steps),
    weightKg: mergeMetric(snapshot.weightKg, indexed.weightKg),
    dietaryKcal: mergeMetric(snapshot.dietaryKcal, indexed.dietaryKcal),
    proteinG: mergeMetric(snapshot.proteinG, indexed.proteinG),
    activeKcal: mergeMetric(snapshot.activeKcal, indexed.activeKcal),
    workouts: [...snapshot.workouts, ...indexed.workouts],
    heartRate: indexed.heartRate,
    hasAnyHealth: snapshot.hasAnyHealth || indexed.hasAnyHealth,
  };
}

export function healthWorkoutDates(workouts: readonly HealthSample[]): Set<string> {
  return new Set(workouts.map((row) => row.day).filter((day): day is string => Boolean(day)));
}

export function workoutMetaForDay(
  workouts: readonly HealthSample[],
  date: string,
): { kcal: number | null; source: string | null } | null {
  const rows = workouts.filter((row) => row.day === date);
  if (rows.length === 0) return null;
  const kcal = rows.reduce((sum, row) => sum + (row.value > 0 ? row.value : 0), 0);
  return { kcal: kcal > 0 ? kcal : null, source: rows[0]?.sourceName ?? null };
}

export function relativeUpdatedLabel(generatedAt: string, now = Date.now()): string {
  const then = Date.parse(generatedAt);
  if (Number.isNaN(then)) return 'Updated recently';
  const delta = Math.max(0, now - then);
  const minutes = Math.round(delta / 60000);
  if (minutes < 1) return 'Updated just now';
  if (minutes < 60) return `Updated ${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `Updated ${hours} h ago`;
  const days = Math.round(hours / 24);
  return `Updated ${days} d ago`;
}
