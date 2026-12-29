import { BODYWEIGHT_SEED, type BodyweightEntry } from '../domain/bodyweight';
import { addCalendarDays } from '../domain/testWeek';
import { SAMPLE_TYPE } from '../health/constants';
import { buildSample } from '../health/dedupe';
import type { HealthOsSnapshot } from '../health/osMetrics';
import { DEFAULT_READINESS, type LoggedLift, type SessionLog } from '../types/session';
import type { ExerciseId } from '../types/exercises';

export const OS_DEMO_BANNER = 'Demo data for screenshots — not your logged sessions or Health import.';

function lift(
  name: string,
  exercise_id: ExerciseId,
  sets: { weight_kg: number; reps: number; rpe: number }[],
): LoggedLift {
  return {
    name,
    exercise_id,
    sets: sets.map((set) => ({ ...set, completed: true })),
  };
}

function session(
  date: string,
  template_day: SessionLog['template_day'],
  lifts: LoggedLift[],
): SessionLog {
  return {
    session_id: `demo-${date}`,
    date,
    template_day,
    readiness: DEFAULT_READINESS,
    lifts,
    pain_flag: false,
    notes: 'Demo fixture',
  };
}

/** In-memory demo log. Never written to IndexedDB. */
export const OS_DEMO_SESSIONS: SessionLog[] = [
  session('2026-12-01', 'A', [
    lift('Low-bar squat', 'squat_low_bar', [
      { weight_kg: 72.5, reps: 3, rpe: 8 },
      { weight_kg: 72.5, reps: 3, rpe: 8 },
      { weight_kg: 72.5, reps: 3, rpe: 8.5 },
    ]),
    lift('RDL', 'rdl', [
      { weight_kg: 55, reps: 8, rpe: 7 },
      { weight_kg: 55, reps: 8, rpe: 7 },
      { weight_kg: 55, reps: 8, rpe: 7.5 },
    ]),
    lift('Bird dog', 'bird_dog', [
      { weight_kg: 0, reps: 8, rpe: 6 },
      { weight_kg: 0, reps: 8, rpe: 6 },
    ]),
  ]),
  session('2026-12-02', 'B', [
    lift('Bench press', 'bench_regular', [
      { weight_kg: 50, reps: 3, rpe: 8 },
      { weight_kg: 50, reps: 3, rpe: 8 },
      { weight_kg: 50, reps: 3, rpe: 8.5 },
    ]),
    lift('Barbell row', 'row_barbell', [
      { weight_kg: 40, reps: 8, rpe: 7 },
      { weight_kg: 40, reps: 8, rpe: 7 },
    ]),
  ]),
  session('2026-12-04', 'C', [
    lift('Conventional deadlift', 'deadlift_conventional', [
      { weight_kg: 90, reps: 3, rpe: 8 },
      { weight_kg: 90, reps: 3, rpe: 8.5 },
    ]),
    lift('Hip thrust', 'hip_thrust', [
      { weight_kg: 70, reps: 8, rpe: 7 },
      { weight_kg: 70, reps: 8, rpe: 7 },
    ]),
  ]),
  session('2026-12-05', 'D', [
    lift('Bench press (volume)', 'bench_regular_volume', [
      { weight_kg: 42.5, reps: 5, rpe: 7 },
      { weight_kg: 42.5, reps: 5, rpe: 7.5 },
    ]),
    lift('Band lat pulldown', 'lat_pulldown_band', [
      { weight_kg: 0, reps: 12, rpe: 7 },
      { weight_kg: 0, reps: 12, rpe: 7 },
      { weight_kg: 0, reps: 10, rpe: 8 },
    ]),
  ]),
  session('2026-12-08', 'A', [
    lift('Low-bar squat', 'squat_low_bar', [
      { weight_kg: 75, reps: 2, rpe: 8 },
      { weight_kg: 75, reps: 2, rpe: 8.5 },
    ]),
    lift('Reverse lunge', 'reverse_lunge', [
      { weight_kg: 40, reps: 8, rpe: 7 },
      { weight_kg: 40, reps: 8, rpe: 7 },
    ]),
  ]),
  session('2026-12-09', 'B', [
    lift('Bench press', 'bench_regular', [
      { weight_kg: 52.5, reps: 2, rpe: 8.5 },
      { weight_kg: 52.5, reps: 2, rpe: 9 },
    ]),
    lift('Overhead press', 'overhead_press', [
      { weight_kg: 30, reps: 6, rpe: 7 },
      { weight_kg: 30, reps: 6, rpe: 7.5 },
    ]),
  ]),
  session('2026-12-11', 'C', [
    lift('Conventional deadlift', 'deadlift_conventional', [
      { weight_kg: 95, reps: 2, rpe: 8.5 },
      { weight_kg: 95, reps: 2, rpe: 9 },
    ]),
  ]),
  session('2026-12-15', 'A', [
    lift('Low-bar squat', 'squat_low_bar', [{ weight_kg: 70, reps: 3, rpe: 6 }]),
    lift('Bench press', 'bench_regular', [{ weight_kg: 45, reps: 3, rpe: 6 }]),
  ]),
  session('2026-12-18', 'D', [
    lift('Low-bar squat', 'squat_low_bar', [{ weight_kg: 85, reps: 1, rpe: 10 }]),
    lift('Bench press', 'bench_regular', [{ weight_kg: 55, reps: 1, rpe: 10 }]),
    lift('Conventional deadlift', 'deadlift_conventional', [{ weight_kg: 100, reps: 1, rpe: 10 }]),
  ]),
  session('2026-12-21', 'A', [
    lift('Low-bar squat', 'squat_low_bar', [
      { weight_kg: 52.5, reps: 5, rpe: 6 },
      { weight_kg: 52.5, reps: 5, rpe: 6 },
      { weight_kg: 52.5, reps: 5, rpe: 6 },
    ]),
    lift('Band lat pulldown', 'lat_pulldown_band', [
      { weight_kg: 0, reps: 10, rpe: 6 },
      { weight_kg: 0, reps: 10, rpe: 6 },
    ]),
    lift('Bird dog', 'bird_dog', [
      { weight_kg: 0, reps: 8, rpe: 6 },
      { weight_kg: 0, reps: 8, rpe: 6 },
    ]),
  ]),
  session('2026-12-22', 'B', [
    lift('RDL', 'rdl', [
      { weight_kg: 45, reps: 8, rpe: 6 },
      { weight_kg: 45, reps: 8, rpe: 6 },
    ]),
    lift('DB row', 'row_db', [
      { weight_kg: 16, reps: 10, rpe: 6 },
      { weight_kg: 16, reps: 10, rpe: 6 },
    ]),
  ]),
  {
    ...session('2026-12-28', 'A', [
      lift('Low-bar squat', 'squat_low_bar', [
        { weight_kg: 55, reps: 5, rpe: 6 },
        { weight_kg: 55, reps: 5, rpe: 6 },
        { weight_kg: 55, reps: 5, rpe: 6 },
      ]),
      lift('Band lat pulldown', 'lat_pulldown_band', [
        { weight_kg: 0, reps: 10, rpe: 6 },
        { weight_kg: 0, reps: 10, rpe: 6 },
      ]),
      lift('Bird dog', 'bird_dog', [
        { weight_kg: 0, reps: 8, rpe: 6 },
        { weight_kg: 0, reps: 8, rpe: 6 },
      ]),
    ]),
    rpe: 6,
  } as SessionLog,
];

function wave(dayIndex: number, base: number, amp: number, period: number): number {
  return Math.round((base + Math.sin(dayIndex / period) * amp) * 10) / 10;
}

export function demoHealthSnapshot(asOf: string): HealthOsSnapshot {
  const restingHr = [];
  const hrv = [];
  const sleepHours = [];
  const steps = [];
  const weightKg = [];
  const dietaryKcal = [];
  const proteinG = [];
  const activeKcal = [];
  for (let offset = 89; offset >= 0; offset -= 1) {
    const date = addCalendarDays(asOf, -offset);
    const i = 89 - offset;
    restingHr.push({ date, value: wave(i, 58, 2.4, 6) });
    hrv.push({ date, value: wave(i, 62, 8, 5) });
    sleepHours.push({ date, value: wave(i, 7.3, 0.6, 4) });
    steps.push({ date, value: Math.round(wave(i, 8200, 1800, 3.5)) });
    weightKg.push({ date, value: wave(i, 61.1, 0.35, 9) });
    const training = ['1', '2', '4', '5'].includes(String(new Date(`${date}T12:00:00Z`).getUTCDay()));
    dietaryKcal.push({ date, value: training ? 2280 + (i % 5) * 20 : 2160 + (i % 4) * 15 });
    proteinG.push({ date, value: 142 + (i % 7) });
    activeKcal.push({ date, value: training ? 480 + (i % 6) * 12 : 290 + (i % 5) * 10 });
  }
  return {
    restingHr,
    hrv,
    sleepHours,
    steps,
    weightKg,
    dietaryKcal,
    proteinG,
    activeKcal,
    workouts: [
      buildSample({
        type: SAMPLE_TYPE.Workout,
        sourceName: 'Demo',
        unit: 'kcal',
        value: 280,
        startDate: `${asOf}T16:00:00.000Z`,
        endDate: `${asOf}T17:00:00.000Z`,
      }),
    ],
    heartRate: [],
    hasAnyHealth: true,
  };
}

export const OS_DEMO_WEIGHTS: BodyweightEntry[] = [
  ...BODYWEIGHT_SEED,
  { week: '2026-11-16', kg: 61.4 },
  { week: '2026-12-14', kg: 61.0 },
];
