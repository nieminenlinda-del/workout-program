import { EXERCISE_CATALOG, type ExerciseId } from '../types/exercises';
import type { LoggedLift, SessionLog } from '../types/session';
import { calendarYmd, isLoggedWorkSet } from './lastPerformance';
import { addCalendarDays } from './testWeek';

export const MUSCLE_GROUPS = [
  'chest',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'lats',
  'upper_back',
  'lower_back',
  'core',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  chest: 'Chest',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  lats: 'Lats',
  upper_back: 'Upper back',
  lower_back: 'Lower back',
  core: 'Core',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
};

const PATTERN_MUSCLES: Record<string, readonly MuscleGroup[]> = {
  squat: ['quads', 'glutes', 'core'],
  bench: ['chest', 'triceps', 'front_delts'],
  hinge: ['hamstrings', 'glutes', 'lower_back'],
  row: ['lats', 'upper_back', 'biceps'],
  press: ['front_delts', 'side_delts', 'triceps'],
  pull: ['lats', 'biceps', 'upper_back'],
  core: ['core'],
  arm: ['biceps', 'triceps'],
};

/** Explicit maps for programmed lifts. Pattern fallback covers the rest of the catalog. */
export const EXERCISE_MUSCLES: Partial<Record<ExerciseId, readonly MuscleGroup[]>> = {
  squat_low_bar: ['quads', 'glutes', 'core'],
  squat_low_bar_box: ['quads', 'glutes', 'core'],
  squat_low_bar_tempo: ['quads', 'glutes', 'core'],
  squat_low_bar_paused: ['quads', 'glutes', 'core'],
  squat_goblet: ['quads', 'glutes', 'core'],
  goblet_squat: ['quads', 'glutes', 'core'],
  front_squat_light: ['quads', 'glutes', 'core'],
  reverse_lunge: ['quads', 'glutes'],
  split_squat_db: ['quads', 'glutes'],
  bench_regular: ['chest', 'triceps', 'front_delts'],
  bench_regular_volume: ['chest', 'triceps', 'front_delts'],
  bench_floor_regular: ['chest', 'triceps', 'front_delts'],
  bench_paused: ['chest', 'triceps', 'front_delts'],
  bench_pin: ['chest', 'triceps', 'front_delts'],
  bench_close_grip: ['triceps', 'chest', 'front_delts'],
  bench_db_single: ['chest', 'triceps', 'front_delts'],
  push_up: ['chest', 'triceps', 'front_delts'],
  deadlift_conventional: ['hamstrings', 'glutes', 'lower_back', 'upper_back'],
  deadlift_paused: ['hamstrings', 'glutes', 'lower_back', 'upper_back'],
  deadlift_rdl: ['hamstrings', 'glutes', 'lower_back'],
  rdl: ['hamstrings', 'glutes', 'lower_back'],
  rdl_single_leg: ['hamstrings', 'glutes'],
  good_morning_light: ['hamstrings', 'glutes', 'lower_back'],
  hip_thrust: ['glutes', 'hamstrings'],
  glute_bridge: ['glutes', 'hamstrings'],
  row_barbell: ['lats', 'upper_back', 'biceps'],
  row_db: ['lats', 'upper_back', 'biceps'],
  row_db_single: ['lats', 'upper_back', 'biceps'],
  row_db_chest_single: ['lats', 'upper_back', 'biceps'],
  overhead_press: ['front_delts', 'side_delts', 'triceps'],
  press_db_seated_single: ['front_delts', 'side_delts', 'triceps'],
  pull_up: ['lats', 'biceps'],
  pull_up_cable: ['lats', 'biceps'],
  pull_up_band: ['lats', 'biceps'],
  lat_pulldown_band: ['lats', 'biceps'],
  face_pull_band: ['rear_delts', 'upper_back'],
  band_pull_apart: ['rear_delts', 'upper_back'],
  y_raise: ['side_delts', 'rear_delts'],
  plank: ['core'],
  side_plank: ['core'],
  dead_bug: ['core'],
  ab_rollout: ['core'],
  bird_dog: ['core', 'glutes'],
  curl_db: ['biceps'],
  tricep_pushdown_band: ['triceps'],
  cable_rope_pushdown: ['triceps'],
};

export function musclesForExercise(exerciseId: ExerciseId): readonly MuscleGroup[] {
  const mapped = EXERCISE_MUSCLES[exerciseId];
  if (mapped) return mapped;
  const pattern = EXERCISE_CATALOG[exerciseId]?.pattern;
  return PATTERN_MUSCLES[pattern] ?? [];
}

export function musclesForLift(lift: Pick<LoggedLift, 'exercise_id' | 'name'>): readonly MuscleGroup[] {
  const named = lift.name.toLowerCase();
  if (named.includes('pulldown')) return ['lats', 'biceps'];
  if (named.includes('bird dog')) return ['core', 'glutes'];
  if (named.includes('dead-stop') || named.includes('deadlift')) {
    return musclesForExercise(lift.exercise_id === 'custom' ? 'deadlift_conventional' : lift.exercise_id);
  }
  return musclesForExercise(lift.exercise_id);
}

export type MuscleSetCounts = Record<MuscleGroup, number>;

export function emptyMuscleCounts(): MuscleSetCounts {
  return Object.fromEntries(MUSCLE_GROUPS.map((group) => [group, 0])) as MuscleSetCounts;
}

export function muscleSetsInWindow(
  logs: readonly SessionLog[],
  asOf: string,
  days = 7,
): MuscleSetCounts {
  const end = asOf.slice(0, 10);
  const start = addCalendarDays(end, -(days - 1));
  const counts = emptyMuscleCounts();
  for (const session of logs) {
    const date = calendarYmd(session.date);
    if (!date || date < start || date > end) continue;
    for (const lift of session.lifts) {
      const muscles = musclesForLift(lift);
      const sets = lift.sets.filter(isLoggedWorkSet).length;
      if (sets === 0) continue;
      for (const muscle of muscles) counts[muscle] += sets;
    }
  }
  return counts;
}

export function muscleHeatLevel(sets: number, maxSets: number): 0 | 1 | 2 | 3 | 4 {
  if (sets <= 0 || maxSets <= 0) return 0;
  const ratio = sets / maxSets;
  if (ratio >= 0.85) return 4;
  if (ratio >= 0.6) return 3;
  if (ratio >= 0.35) return 2;
  return 1;
}
