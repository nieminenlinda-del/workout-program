import { describe, expect, it } from 'vitest';
import { emptyHealthOsSnapshot } from '../health/osMetrics';
import { OS_DEMO_SESSIONS, demoHealthSnapshot } from '../os/demoFixture';
import { musclesForExercise, muscleSetsInWindow } from './muscleMap';
import {
  DEC18_TEST,
  OS_IMPORT_HINT,
  buildWorkoutOsModel,
  movingAverage7,
  readinessFromHealth,
  recentWorkouts,
  sessionLevelRpe,
  strengthOs,
  trendVsBaseline,
  weeklyVolume,
  calendarMonth,
  monthLabel,
} from './workoutOs';
import { DEFAULT_READINESS, type SessionLog } from '../types/session';
import { TESTED_1RM } from '../types/phase2';

describe('muscle mapping', () => {
  it('maps squat, bench, deadlift, pulldowns, and bird dogs to the named groups', () => {
    expect(musclesForExercise('squat_low_bar')).toEqual(['quads', 'glutes', 'core']);
    expect(musclesForExercise('bench_regular')).toEqual(['chest', 'triceps', 'front_delts']);
    expect(musclesForExercise('deadlift_conventional')).toEqual([
      'hamstrings',
      'glutes',
      'lower_back',
      'upper_back',
    ]);
    expect(musclesForExercise('lat_pulldown_band')).toEqual(['lats', 'biceps']);
    expect(musclesForExercise('bird_dog')).toEqual(['core', 'glutes']);
  });

  it('counts last-7-day work sets on the demo log without inventing sessions', () => {
    const counts = muscleSetsInWindow(OS_DEMO_SESSIONS, '2026-12-29', 7);
    expect(counts.quads).toBeGreaterThan(0);
    expect(counts.lats).toBeGreaterThan(0);
    expect(counts.core).toBeGreaterThan(0);
    expect(muscleSetsInWindow([], '2026-12-29', 7).chest).toBe(0);
  });
});

describe('volume, trends, and empty states', () => {
  it('rolls weekly tonnage from logged work sets and keeps the 18 Dec tested total', () => {
    const weeks = weeklyVolume(OS_DEMO_SESSIONS, '2026-12-29', 8);
    expect(weeks).toHaveLength(8);
    expect(weeks.some((week) => week.tonnage > 0)).toBe(true);
    expect(strengthOs(OS_DEMO_SESSIONS).testedTotalKg).toBe(240);
    expect(DEC18_TEST).toMatchObject({ squat_kg: 85, bench_kg: 55, deadlift_kg: 100, total_kg: 240 });
    expect(TESTED_1RM.bench_kg).toBe(57.5);
  });

  it('computes a 7-day moving average and a heart trend against baseline', () => {
    const avg = movingAverage7([
      { date: '2026-12-23', kg: 61 },
      { date: '2026-12-24', kg: 61.2 },
      { date: '2026-12-25', kg: 61.4 },
    ]);
    expect(avg.at(-1)?.average7).toBeCloseTo(61.2, 5);
    const health = demoHealthSnapshot('2026-12-29');
    const trend = trendVsBaseline(health.hrv, '2026-12-29', 30, true);
    expect(trend.series.length).toBeGreaterThan(7);
    expect(trend.latest).not.toBeNull();
  });

  it('returns empty readiness and lifestyle when Health has not been imported', () => {
    const empty = emptyHealthOsSnapshot();
    const readiness = readinessFromHealth(empty, '2026-12-29');
    expect(readiness.score).toBeNull();
    expect(readiness.missing).toEqual(['HRV', 'resting HR', 'sleep']);
    const model = buildWorkoutOsModel({
      asOf: '2026-12-29',
      logs: [],
      health: empty,
      weeklyWeight: [],
    });
    expect(model.healthEmpty).toBe(true);
    expect(model.weight.empty).toBe(true);
    expect(model.lifestyle.empty).toBe(true);
    expect(model.recent).toEqual([]);
    expect(OS_IMPORT_HINT).toMatch(/Health sync passphrase/);
    expect(recentWorkouts([])).toEqual([]);
  });

  it('appends logged set RPE and session-level RPE without inventing missing values', () => {
    const recent = recentWorkouts(OS_DEMO_SESSIONS, 1);
    expect(recent[0]?.topSets[0]?.label).toBe('55 kg × 5 · RPE 6');
    expect(recent[0]?.sessionRpe).toBe(6);

    const bare: SessionLog = {
      session_id: 'no-rpe',
      date: '2026-12-20',
      template_day: 'A',
      readiness: DEFAULT_READINESS,
      lifts: [
        {
          name: 'Low-bar squat',
          exercise_id: 'squat_low_bar',
          sets: [{ weight_kg: 60, reps: 5, completed: true }],
        },
      ],
      pain_flag: false,
      notes: '',
    };
    const unlabeled = recentWorkouts([bare], 1);
    expect(unlabeled[0]?.topSets[0]?.label).toBe('60 kg × 5');
    expect(unlabeled[0]?.sessionRpe).toBeNull();
    expect(sessionLevelRpe(bare)).toBeNull();
    expect(unlabeled[0]?.topSets[0]?.label).not.toMatch(/RPE/);
  });

  it('labels the workout calendar with month, Monday-first weekdays, and day numbers', () => {
    expect(monthLabel(2026, 12)).toBe('December 2026');
    const month = calendarMonth(2026, 12, '2026-12-29', OS_DEMO_SESSIONS, new Set(['2026-12-28']));
    expect(month.label).toBe('December 2026');
    expect(month.weekdays).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    const first = month.cells.find((cell) => cell.inMonth && cell.day === 1);
    expect(first?.date).toBe('2026-12-01');
    expect(month.cells.filter((cell) => cell.inMonth)).toHaveLength(31);
    expect(month.cells.find((cell) => cell.date === '2026-12-28')?.logged).toBe(true);
    expect(month.cells.find((cell) => cell.date === '2026-12-28')?.label).toMatch(/Bridge Day 1|Health/);
    expect(month.cells.find((cell) => cell.date === '2026-12-29')?.isToday).toBe(true);
    expect(month.cells.some((cell) => !cell.inMonth)).toBe(true);
  });

  it('builds a readiness score from imported HRV, resting HR, and sleep', () => {
    const health = demoHealthSnapshot('2026-12-29');
    const readiness = readinessFromHealth(health, '2026-12-29');
    expect(readiness.score).toBeGreaterThan(0);
    expect(readiness.parts.hrv).not.toBeNull();
    expect(readiness.parts.restingHr).not.toBeNull();
    expect(readiness.parts.sleepHours).not.toBeNull();
  });
});
