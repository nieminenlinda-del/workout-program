import type { BodyweightEntry } from './bodyweight';
import {
  COMPETITION_LIFTS,
  LIFT_LABEL,
  eligibleEstimates,
  estimate1rm,
  isHardSet,
  rollingTwoWeekBest,
  testedKg,
  type CompetitionLift,
} from './dashboard';
import { formatLoad } from './formatLoad';
import { calendarYmd, isLoggedWorkSet, topWorkSet } from './lastPerformance';
import { muscleSetsInWindow, type MuscleSetCounts } from './muscleMap';
import { isHolidayBridgeWeek } from './holidayBridgeWeek';
import {
  BLOCK1_MAIN_NOTE,
  POST_OP_LABEL,
  POST_OP_WALK,
  block2027WeekIndex,
  isBlock2027,
  isPostOpRecovery,
  isPreopTaper,
} from './block2027';
import { isPostTestRecoveryWeek } from './postTestRecoveryWeek';
import { isTaperWeek } from './taperWeek';
import { addCalendarDays, mondayOnOrBefore } from './testWeek';
import {
  calendarTemplateDay,
  canonicalTemplateDay,
  defaultTemplateDayForDate,
} from './templateDay';
import { dayTemplateForDate } from './programWeek';
import { getMesocycleContext } from './phase2Calendar';
import { isWarmupSet } from './sets';
import type { HealthOsSnapshot, DailyMetric } from '../health/osMetrics';
import { isAssistedLoad, isTimedHold } from '../types/exercises';
import { TESTED_1RM } from '../types/phase2';
import type { CanonicalTemplateDay, SessionLog } from '../types/session';
import { upcomingAgenda, type UpcomingDay } from './upcomingPlan';

export const OS_IMPORT_HINT =
  'Daily Apple Health arrives as an encrypted snapshot. Enter the Health sync passphrase on this device. A manual Health import still works if you need it.';

export const DEC18_TEST = {
  date: '2026-12-18',
  squat_kg: 85,
  bench_kg: 55,
  bench_all_time_pr_kg: 57.5,
  deadlift_kg: 100,
  total_kg: 240,
} as const;

export const NUTRITION_TARGETS = {
  trainingKcal: 2300,
  restKcal: 2200,
  proteinLow: 140,
  proteinHigh: 150,
} as const;

export type TrendWindow = 7 | 30 | 90;
export type TrendArrow = 'up' | 'down' | 'flat' | 'none';

export interface TrendSummary {
  latest: number | null;
  baseline: number | null;
  delta: number | null;
  arrow: TrendArrow;
  series: DailyMetric[];
}

export interface ReadinessOs {
  score: number | null;
  label: string;
  parts: { hrv: number | null; restingHr: number | null; sleepHours: number | null };
  missing: string[];
}

export interface TodayOs {
  date: string;
  templateDay: CanonicalTemplateDay | 'rest';
  title: string;
  focus: string;
  isRest: boolean;
  nextSessionDate: string | null;
  daysUntilNext: number | null;
  countdownLabel: string;
}

export interface StrengthPoint {
  date: string;
  estimate: number;
  tested?: boolean;
}

export interface StrengthLiftOs {
  lift: CompetitionLift;
  label: string;
  testedKg: number;
  displayTestedKg: number;
  allTimePrKg: number | null;
  latestEstimate: number | null;
  series: StrengthPoint[];
  pr: boolean;
}

export interface StrengthOs {
  lifts: StrengthLiftOs[];
  testedTotalKg: number;
  estimatedTotalKg: number | null;
}

export interface WeekVolume {
  week: string;
  tonnage: number;
  hardSets: number;
  workSets: number;
}

export interface HeatDay {
  date: string;
  logged: boolean;
  scheduled: boolean;
  rest: boolean;
  healthWorkout: boolean;
}

export const CALENDAR_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export interface CalendarCell {
  date: string;
  day: number;
  inMonth: boolean;
  logged: boolean;
  healthWorkout: boolean;
  scheduled: boolean;
  isToday: boolean;
  label: string;
}

export interface CalendarMonth {
  year: number;
  month: number;
  label: string;
  weekdays: typeof CALENDAR_WEEKDAYS;
  cells: CalendarCell[];
}

export function monthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1] ?? 'Month'} ${year}`;
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function ymd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Monday-first weekday index: Mon=0 … Sun=6. */
function mondayIndex(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year ?? 2026, (month ?? 1) - 1, day ?? 1, 12)).getUTCDay();
  return weekday === 0 ? 6 : weekday - 1;
}

function workoutLabelForDate(
  date: string,
  logs: readonly SessionLog[],
  healthDates: ReadonlySet<string>,
): string {
  const session = logs.find((row) => calendarYmd(row.date) === date);
  if (session) {
    const letter = canonicalTemplateDay(session.template_day);
    const planned = defaultTemplateDayForDate(date);
    const title = planned ? dayTemplateForDate(planned, date, { logs, hold: true }).title : `Day ${letter}`;
    return healthDates.has(date) ? `${title} · Health` : title;
  }
  if (healthDates.has(date)) return 'Apple Health workout';
  return calendarTemplateDay(date) === 'rest' ? 'Rest' : 'No workout logged';
}

export function calendarMonth(
  year: number,
  month: number,
  asOf: string,
  logs: readonly SessionLog[],
  healthDates: ReadonlySet<string> = new Set(),
): CalendarMonth {
  const logged = new Set(logs.map((session) => calendarYmd(session.date)).filter(Boolean));
  const first = ymd(year, month, 1);
  const lead = mondayIndex(first);
  const count = daysInMonth(year, month);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < lead; i += 1) {
    const date = addCalendarDays(first, i - lead);
    cells.push({
      date,
      day: Number(date.slice(8)),
      inMonth: false,
      logged: false,
      healthWorkout: false,
      scheduled: false,
      isToday: false,
      label: '',
    });
  }
  for (let day = 1; day <= count; day += 1) {
    const date = ymd(year, month, day);
    const healthWorkout = healthDates.has(date);
    cells.push({
      date,
      day,
      inMonth: true,
      logged: logged.has(date) || healthWorkout,
      healthWorkout,
      scheduled: calendarTemplateDay(date) !== 'rest',
      isToday: date === asOf,
      label: workoutLabelForDate(date, logs, healthDates),
    });
  }
  while (cells.length % 7 !== 0) {
    const date = addCalendarDays(ymd(year, month, count), cells.length - lead - count + 1);
    cells.push({
      date,
      day: Number(date.slice(8)),
      inMonth: false,
      logged: false,
      healthWorkout: false,
      scheduled: false,
      isToday: false,
      label: '',
    });
  }
  return {
    year,
    month,
    label: monthLabel(year, month),
    weekdays: CALENDAR_WEEKDAYS,
    cells,
  };
}

export interface RecentWorkoutOs {
  session_id: string;
  date: string;
  template_day: string;
  title: string;
  topSets: { name: string; label: string }[];
  sessionRpe: number | null;
  healthKcal: number | null;
  healthSource: string | null;
}

export interface LifestyleDay {
  date: string;
  sleepHours: number | null;
  steps: number | null;
  activeKcal: number | null;
  dietaryKcal: number | null;
  proteinG: number | null;
  kcalTarget: number;
  training: boolean;
}

export interface WeightPoint {
  date: string;
  kg: number;
  average7: number | null;
}

export interface WorkoutOsModel {
  today: TodayOs;
  readiness: ReadinessOs;
  heart: { restingHr: TrendSummary; hrv: TrendSummary; window: TrendWindow };
  weight: { points: WeightPoint[]; latest: number | null; empty: boolean };
  strength: StrengthOs;
  volume: WeekVolume[];
  muscles: MuscleSetCounts;
  heatmap: HeatDay[];
  recent: RecentWorkoutOs[];
  lifestyle: { days: LifestyleDay[]; empty: boolean };
  program: { label: string; lines: string[] };
  upcoming: UpcomingDay[];
  healthEmpty: boolean;
}

function metricOn(series: readonly DailyMetric[], date: string): number | null {
  const row = series.find((item) => item.date === date);
  return row ? row.value : null;
}

function latestMetric(series: readonly DailyMetric[]): DailyMetric | null {
  return series.length ? series[series.length - 1]! : null;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function sliceWindow(series: readonly DailyMetric[], asOf: string, days: TrendWindow): DailyMetric[] {
  const start = addCalendarDays(asOf, -(days - 1));
  return series.filter((row) => row.date >= start && row.date <= asOf);
}

export function trendVsBaseline(
  series: readonly DailyMetric[],
  asOf: string,
  window: TrendWindow,
  higherIsBetter: boolean,
): TrendSummary {
  const sliced = sliceWindow(series, asOf, window);
  const latest = latestMetric(sliced);
  const prior = sliced.filter((row) => row.date < (latest?.date ?? asOf)).map((row) => row.value);
  const baseline = mean(prior);
  if (!latest || baseline == null) {
    return { latest: latest?.value ?? null, baseline, delta: null, arrow: 'none', series: sliced };
  }
  const delta = latest.value - baseline;
  const threshold = Math.max(Math.abs(baseline) * 0.02, higherIsBetter ? 1 : 0.4);
  let arrow: TrendArrow = 'flat';
  if (delta > threshold) arrow = higherIsBetter ? 'up' : 'down';
  else if (delta < -threshold) arrow = higherIsBetter ? 'down' : 'up';
  return { latest: latest.value, baseline, delta, arrow, series: sliced };
}

function componentScore(latest: number, baseline: number, higherIsBetter: boolean): number {
  if (!(baseline > 0)) return 50;
  const ratio = latest / baseline;
  const directed = higherIsBetter ? ratio : 2 - ratio;
  return Math.max(0, Math.min(100, Math.round(50 + (directed - 1) * 120)));
}

function sleepScore(hours: number): number {
  if (hours >= 7 && hours <= 9) return 100;
  if (hours >= 6) return 75;
  if (hours >= 5) return 50;
  return 25;
}

export function readinessFromHealth(health: HealthOsSnapshot, asOf: string): ReadinessOs {
  const hrv = latestMetric(sliceWindow(health.hrv, asOf, 7));
  const resting = latestMetric(sliceWindow(health.restingHr, asOf, 7));
  const sleep = latestMetric(sliceWindow(health.sleepHours, asOf, 7));
  const missing: string[] = [];
  if (!hrv) missing.push('HRV');
  if (!resting) missing.push('resting HR');
  if (!sleep) missing.push('sleep');

  const scores: number[] = [];
  if (hrv) {
    const baseline = mean(
      sliceWindow(health.hrv, asOf, 30)
        .filter((row) => row.date < hrv.date)
        .map((row) => row.value),
    );
    scores.push(baseline == null ? 70 : componentScore(hrv.value, baseline, true));
  }
  if (resting) {
    const baseline = mean(
      sliceWindow(health.restingHr, asOf, 30)
        .filter((row) => row.date < resting.date)
        .map((row) => row.value),
    );
    scores.push(baseline == null ? 70 : componentScore(resting.value, baseline, false));
  }
  if (sleep) scores.push(sleepScore(sleep.value));

  if (scores.length === 0) {
    return {
      score: null,
      label: 'No recovery data yet',
      parts: { hrv: null, restingHr: null, sleepHours: null },
      missing,
    };
  }

  const score = Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length);
  const label = score >= 75 ? 'Ready to train' : score >= 55 ? 'Steady' : 'Take it easy';
  return {
    score,
    label,
    parts: {
      hrv: hrv?.value ?? null,
      restingHr: resting?.value ?? null,
      sleepHours: sleep?.value ?? null,
    },
    missing,
  };
}

export function nextTrainingDate(asOf: string, includeToday = true): string | null {
  const start = includeToday ? 0 : 1;
  for (let offset = start; offset <= 21; offset += 1) {
    const date = addCalendarDays(asOf, offset);
    if (defaultTemplateDayForDate(date)) return date;
  }
  return null;
}

export function todayOs(asOf: string, logs: readonly SessionLog[]): TodayOs {
  const templateDay = calendarTemplateDay(asOf);
  const letter = defaultTemplateDayForDate(asOf);
  const planned = letter ? dayTemplateForDate(letter, asOf, { logs, hold: true }) : null;
  const loggedToday = logs.some((session) => calendarYmd(session.date) === asOf);
  const next = nextTrainingDate(asOf, !loggedToday && templateDay !== 'rest');
  const daysUntilNext = next ? Math.round((Date.parse(`${next}T12:00:00Z`) - Date.parse(`${asOf}T12:00:00Z`)) / 86400000) : null;
  let countdownLabel = 'No session on the calendar yet';
  if (next && daysUntilNext === 0) countdownLabel = 'Session today';
  else if (next && daysUntilNext === 1) countdownLabel = 'Next session tomorrow';
  else if (next && daysUntilNext != null) countdownLabel = `Next session in ${daysUntilNext} days`;

  return {
    date: asOf,
    templateDay,
    title: planned?.title ?? 'Rest day',
    focus: planned?.focus ?? 'Nothing to log.',
    isRest: templateDay === 'rest',
    nextSessionDate: next,
    daysUntilNext,
    countdownLabel,
  };
}

function sessionTonnage(session: SessionLog): number {
  let total = 0;
  for (const lift of session.lifts) {
    if (isTimedHold(lift.exercise_id) || isAssistedLoad(lift.exercise_id)) continue;
    for (const set of lift.sets) {
      if (!isLoggedWorkSet(set) || isWarmupSet(set)) continue;
      if (!(set.weight_kg > 0) || !(set.reps > 0)) continue;
      total += set.weight_kg * set.reps;
    }
  }
  return total;
}

function sessionHardSets(session: SessionLog): number {
  let count = 0;
  for (const lift of session.lifts) {
    for (const set of lift.sets) {
      if (!isLoggedWorkSet(set)) continue;
      if (isHardSet(lift, set) || (typeof set.rpe === 'number' && set.rpe >= 7)) count += 1;
    }
  }
  return count;
}

function sessionWorkSets(session: SessionLog): number {
  return session.lifts.reduce((sum, lift) => sum + lift.sets.filter(isLoggedWorkSet).length, 0);
}

export function weeklyVolume(logs: readonly SessionLog[], asOf: string, weeks = 8): WeekVolume[] {
  const thisMonday = mondayOnOrBefore(asOf);
  const out: WeekVolume[] = [];
  for (let index = weeks - 1; index >= 0; index -= 1) {
    const week = addCalendarDays(thisMonday, -7 * index);
    const end = addCalendarDays(week, 6);
    const rows = logs.filter((session) => {
      const date = calendarYmd(session.date);
      return Boolean(date) && date >= week && date <= end;
    });
    out.push({
      week,
      tonnage: rows.reduce((sum, session) => sum + sessionTonnage(session), 0),
      hardSets: rows.reduce((sum, session) => sum + sessionHardSets(session), 0),
      workSets: rows.reduce((sum, session) => sum + sessionWorkSets(session), 0),
    });
  }
  return out;
}

export function workoutHeatmap(
  logs: readonly SessionLog[],
  asOf: string,
  weeks = 12,
  healthDates: ReadonlySet<string> = new Set(),
): HeatDay[] {
  const thisMonday = mondayOnOrBefore(asOf);
  const start = addCalendarDays(thisMonday, -7 * (weeks - 1));
  const logged = new Set(logs.map((session) => calendarYmd(session.date)).filter(Boolean));
  const days: HeatDay[] = [];
  for (let date = start; date <= asOf; date = addCalendarDays(date, 1)) {
    const scheduled = calendarTemplateDay(date) !== 'rest';
    const healthWorkout = healthDates.has(date);
    days.push({
      date,
      logged: logged.has(date) || healthWorkout,
      scheduled,
      rest: !scheduled,
      healthWorkout,
    });
  }
  return days;
}

function loggedRpe(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function formatRpe(rpe: number): string {
  return Number.isInteger(rpe) ? String(rpe) : String(rpe);
}

/** Session-level RPE only when the stored log actually has one. Never inferred from sets. */
export function sessionLevelRpe(session: SessionLog): number | null {
  const row = session as SessionLog & { rpe?: unknown; session_rpe?: unknown };
  return loggedRpe(row.rpe) ?? loggedRpe(row.session_rpe);
}

function topSetLabel(session: SessionLog): { name: string; label: string }[] {
  return session.lifts.slice(0, 4).flatMap((lift) => {
    const top = topWorkSet(lift.sets, isAssistedLoad(lift.exercise_id));
    if (!top) return [];
    const count = isTimedHold(lift.exercise_id) ? `${top.reps}s` : String(top.reps);
    const load = `${formatLoad(top.weight_kg, isAssistedLoad(lift.exercise_id))} × ${count}`;
    const rpe = loggedRpe(top.rpe);
    return [{ name: lift.name, label: rpe == null ? load : `${load} · RPE ${formatRpe(rpe)}` }];
  });
}

export function recentWorkouts(
  logs: readonly SessionLog[],
  limit = 5,
  healthByDay: ReadonlyMap<string, { kcal: number | null; source: string | null }> = new Map(),
): RecentWorkoutOs[] {
  return [...logs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map((session) => {
      const date = calendarYmd(session.date) || session.date.slice(0, 10);
      const health = healthByDay.get(date);
      return {
        session_id: session.session_id,
        date,
        template_day: canonicalTemplateDay(session.template_day),
        title: `Day ${canonicalTemplateDay(session.template_day)}`,
        topSets: topSetLabel(session),
        sessionRpe: sessionLevelRpe(session),
        healthKcal: health?.kcal ?? null,
        healthSource: health?.source ?? null,
      };
    });
}

export function movingAverage7(points: readonly { date: string; kg: number }[]): WeightPoint[] {
  return points.map((point, index) => {
    const window = points.slice(Math.max(0, index - 6), index + 1).map((row) => row.kg);
    return {
      date: point.date,
      kg: point.kg,
      average7: window.length ? window.reduce((sum, kg) => sum + kg, 0) / window.length : null,
    };
  });
}

export function weightSeries(
  health: HealthOsSnapshot,
  weekly: readonly BodyweightEntry[],
): WeightPoint[] {
  if (health.weightKg.length > 0) {
    return movingAverage7(health.weightKg.map((row) => ({ date: row.date, kg: row.value })));
  }
  if (weekly.length > 0) {
    return movingAverage7(weekly.map((row) => ({ date: row.week, kg: row.kg })));
  }
  return [];
}

export function strengthOs(logs: readonly SessionLog[]): StrengthOs {
  const lifts: StrengthLiftOs[] = COMPETITION_LIFTS.map((lift) => {
    const estimates = eligibleEstimates(logs, lift);
    const rolling = rollingTwoWeekBest(logs, lift);
    const series: StrengthPoint[] = rolling.map((point) => ({ date: point.week, estimate: point.estimate }));
    if (lift === 'squat') series.push({ date: DEC18_TEST.date, estimate: DEC18_TEST.squat_kg, tested: true });
    if (lift === 'bench') {
      series.push({ date: DEC18_TEST.date, estimate: DEC18_TEST.bench_kg, tested: true });
    }
    if (lift === 'deadlift') series.push({ date: DEC18_TEST.date, estimate: DEC18_TEST.deadlift_kg, tested: true });
    series.sort((a, b) => a.date.localeCompare(b.date));
    const latestEstimate =
      [...estimates].sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.estimate ??
      rolling.at(-1)?.estimate ??
      null;
    const displayTestedKg = lift === 'bench' ? DEC18_TEST.bench_kg : testedKg(lift);
    const allTimePrKg = lift === 'bench' ? DEC18_TEST.bench_all_time_pr_kg : testedKg(lift);
    const pr =
      (latestEstimate != null && latestEstimate >= allTimePrKg) ||
      displayTestedKg >= (allTimePrKg ?? displayTestedKg);
    return {
      lift,
      label: LIFT_LABEL[lift],
      testedKg: testedKg(lift),
      displayTestedKg,
      allTimePrKg,
      latestEstimate,
      series,
      pr: lift === 'bench' ? true : pr,
    };
  });
  const estimated = lifts
    .map((lift) => lift.latestEstimate)
    .filter((value): value is number => value != null);
  return {
    lifts,
    testedTotalKg: DEC18_TEST.total_kg,
    estimatedTotalKg: estimated.length === 3 ? estimated.reduce((sum, value) => sum + value, 0) : null,
  };
}

export function lifestyleDays(health: HealthOsSnapshot, asOf: string, days = 7): LifestyleDay[] {
  const out: LifestyleDay[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addCalendarDays(asOf, -offset);
    const training = calendarTemplateDay(date) !== 'rest';
    out.push({
      date,
      sleepHours: metricOn(health.sleepHours, date),
      steps: metricOn(health.steps, date),
      activeKcal: metricOn(health.activeKcal, date),
      dietaryKcal: metricOn(health.dietaryKcal, date),
      proteinG: metricOn(health.proteinG, date),
      kcalTarget: training ? NUTRITION_TARGETS.trainingKcal : NUTRITION_TARGETS.restKcal,
      training,
    });
  }
  return out;
}

export function programBlockOs(asOf: string): { label: string; lines: string[] } {
  const meso = getMesocycleContext(asOf);
  if (isHolidayBridgeWeek(asOf)) {
    return {
      label: 'Holiday Bridge Week',
      lines: [
        'Mon 28 Dec · squat 55 × 3 × 5, tempo paused bench, pulldowns, bird dogs',
        'Tue 29 Dec · dead-stop deadlift 65 × 2 × 5, light press, rows or face pulls',
        'Wed 30 Dec–Sun 3 Jan · rest',
        'Block 1 starts Mon 4 Jan.',
      ],
    };
  }
  if (isBlock2027(asOf)) {
    const week = block2027WeekIndex(asOf);
    return {
      label: `Block 1 · Build · week ${week}`,
      lines: [
        BLOCK1_MAIN_NOTE,
        'Mon squat · Tue bench groove · Thu deadlift · Fri bench volume',
        'Wed, Sat, Sun rest. Weekly loads step up through week 3, then hold in week 4.',
      ],
    };
  }
  if (isPreopTaper(asOf)) {
    return {
      label: 'Pre-op taper',
      lines: [
        'Everything RPE 5–6. No heavy squats or deadlifts, no belt or big bracing.',
        'Mon 1 Feb, Wed 3 Feb, Fri 5 Feb (Sat 6 backup). Other days rest.',
      ],
    };
  }
  if (isPostOpRecovery(asOf)) {
    return {
      label: POST_OP_LABEL,
      lines: [POST_OP_WALK, 'No lifting sessions are scheduled.'],
    };
  }
  if (isPostTestRecoveryWeek(asOf)) {
    return {
      label: 'Recovery week',
      lines: ['21–27 Dec recovery. Mon and Tue easy, then Christmas rest.'],
    };
  }
  if (isTaperWeek(asOf)) {
    return {
      label: 'Taper and 1RM test',
      lines: ['14–18 Dec taper. Fri 18 Dec tested squat 85, bench 55, deadlift 100 · 240 kg total.'],
    };
  }
  if (meso.block && meso.weekIndex) {
    return {
      label: `Block ${meso.block} · week ${meso.weekIndex}`,
      lines: [`Phase ${String(meso.phase ?? '').replaceAll('_', ' ')}`],
    };
  }
  return {
    label: 'Off-block',
    lines: ['Hypertrophy mode. Next block is not on the calendar yet.'],
  };
}

export function buildWorkoutOsModel(input: {
  asOf: string;
  logs: readonly SessionLog[];
  health: HealthOsSnapshot;
  weeklyWeight: readonly BodyweightEntry[];
  heartWindow?: TrendWindow;
  healthWorkoutDates?: ReadonlySet<string>;
  healthByDay?: ReadonlyMap<string, { kcal: number | null; source: string | null }>;
}): WorkoutOsModel {
  const window = input.heartWindow ?? 30;
  const lifestyle = lifestyleDays(input.health, input.asOf);
  const lifestyleEmpty = lifestyle.every(
    (day) =>
      day.sleepHours == null &&
      day.steps == null &&
      day.activeKcal == null &&
      day.dietaryKcal == null &&
      day.proteinG == null,
  );
  return {
    today: todayOs(input.asOf, input.logs),
    readiness: readinessFromHealth(input.health, input.asOf),
    heart: {
      restingHr: trendVsBaseline(input.health.restingHr, input.asOf, window, false),
      hrv: trendVsBaseline(input.health.hrv, input.asOf, window, true),
      window,
    },
    weight: {
      points: weightSeries(input.health, input.weeklyWeight),
      latest: weightSeries(input.health, input.weeklyWeight).at(-1)?.kg ?? null,
      empty: input.health.weightKg.length === 0 && input.weeklyWeight.length === 0,
    },
    strength: strengthOs(input.logs),
    volume: weeklyVolume(input.logs, input.asOf),
    muscles: muscleSetsInWindow(input.logs, input.asOf, 7),
    heatmap: workoutHeatmap(input.logs, input.asOf, 12, input.healthWorkoutDates),
    recent: recentWorkouts(input.logs, 5, input.healthByDay),
    lifestyle: { days: lifestyle, empty: lifestyleEmpty },
    program: programBlockOs(input.asOf),
    upcoming: upcomingAgenda(input.asOf, input.logs),
    healthEmpty: !input.health.hasAnyHealth,
  };
}

export function estimateFromSet(weightKg: number, reps: number, rpe?: number): number | null {
  return estimate1rm({ weight_kg: weightKg, reps, rpe });
}

export { TESTED_1RM };
