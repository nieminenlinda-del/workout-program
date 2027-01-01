import { MESOCYCLE_WINDOWS } from '../types/phase2';
import type { CanonicalTemplateDay, SessionLog } from '../types/session';
import { calendarYmd } from './lastPerformance';
import { HOLIDAY_BRIDGE_WEEK_END, HOLIDAY_BRIDGE_WEEK_START } from './holidayBridgeWeek';
import {
  BLOCK1_2027_END,
  BLOCK1_2027_START,
  POST_OP_LABEL,
  POST_OP_START,
  POST_OP_WALK,
  PREOP_TAPER_END,
  PREOP_TAPER_START,
  isPostOpRecovery,
} from './block2027';
import {
  POST_TEST_RECOVERY_WEEK_END,
  POST_TEST_RECOVERY_WEEK_START,
} from './postTestRecoveryWeek';
import { dayTemplateForDate } from './programWeek';
import { TAPER_BACKUP_DATE, TAPER_WEEK_START } from './taperWeek';
import { addCalendarDays } from './testWeek';
import { calendarTemplateDay, defaultTemplateDayForDate } from './templateDay';
import { plannedLiftSummary } from './workoutPreview';

export interface ProgramWindow {
  start: string;
  end: string;
}

export interface ProgramMilestone {
  date: string;
  label: string;
}

/** Dated program coverage already in the app. New windows appear here automatically. */
export function programWindows(): ProgramWindow[] {
  return [
    ...MESOCYCLE_WINDOWS.map((window) => ({ start: window.start, end: window.end })),
    { start: TAPER_WEEK_START, end: TAPER_BACKUP_DATE },
    { start: POST_TEST_RECOVERY_WEEK_START, end: POST_TEST_RECOVERY_WEEK_END },
    { start: HOLIDAY_BRIDGE_WEEK_START, end: HOLIDAY_BRIDGE_WEEK_END },
    { start: BLOCK1_2027_START, end: BLOCK1_2027_END },
    { start: PREOP_TAPER_START, end: PREOP_TAPER_END },
    { start: POST_OP_START, end: '2027-12-31' },
  ];
}

export function isProgrammedDate(date: string, windows: readonly ProgramWindow[] = programWindows()): boolean {
  const day = date.slice(0, 10);
  return windows.some((window) => day >= window.start && day <= window.end);
}

export function lastProgrammedDate(windows: readonly ProgramWindow[] = programWindows()): string {
  return windows.reduce((latest, window) => (window.end > latest ? window.end : latest), '');
}

/**
 * Shown only while that date is still outside every programmed window.
 * When Block 1 weeks are added to app data, sessions replace this pending line.
 */
export const PROGRAM_MILESTONES: readonly ProgramMilestone[] = [
  { date: POST_OP_START, label: `${POST_OP_LABEL} ${POST_OP_WALK}` },
];

export interface UpcomingLiftLine {
  name: string;
  detail: string;
}

export interface UpcomingDay {
  date: string;
  heading: string;
  kind: 'train' | 'rest' | 'pending' | 'milestone';
  title: string;
  lines: UpcomingLiftLine[];
  isToday: boolean;
  done: boolean;
  canPreview: boolean;
  templateDay: CanonicalTemplateDay | null;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function weekdayHeading(ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 2026, (month ?? 1) - 1, day ?? 1, 12));
  const stamp = `${WEEKDAYS[date.getUTCDay()]} ${day} ${MONTHS[(month ?? 1) - 1]}`;
  return year === 2027 ? `${stamp} ${year}` : stamp;
}

function rpeBit(slotRpe: string | undefined, rpe: number | undefined): string {
  if (slotRpe) return ` · RPE ${slotRpe}`;
  if (typeof rpe === 'number' && Number.isFinite(rpe)) return ` · RPE ${rpe}`;
  return '';
}

function liftLines(day: CanonicalTemplateDay, date: string, logs: readonly SessionLog[]): UpcomingLiftLine[] {
  const template = dayTemplateForDate(day, date, { logs, hold: true });
  return template.slots.map((slot) => {
    const summary = plannedLiftSummary(slot);
    const work = slot.sets.find((set) => !set.warmup);
    const base = summary.workLabel.replace(' · ', ' ').replaceAll(' × ', '×');
    const detail = `${base}${rpeBit(work?.rpe_label, work?.rpe)}`.replace(/\s+/g, ' ').trim();
    return { name: summary.name, detail };
  });
}

export function upcomingAgenda(
  asOf: string,
  logs: readonly SessionLog[],
  days = 14,
  windows: readonly ProgramWindow[] = programWindows(),
  milestones: readonly ProgramMilestone[] = PROGRAM_MILESTONES,
): UpcomingDay[] {
  const logged = new Set(logs.map((session) => calendarYmd(session.date)).filter(Boolean));
  const out: UpcomingDay[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const date = addCalendarDays(asOf, offset);
    const heading = weekdayHeading(date);
    const milestone = milestones.find((row) => row.date === date);
    const programmed = isProgrammedDate(date, windows);
    const letter = programmed ? defaultTemplateDayForDate(date) : null;
    const done = logged.has(date);

    if (milestone) {
      out.push({
        date,
        heading,
        kind: 'milestone',
        title: milestone.label,
        lines: [],
        isToday: date === asOf,
        done,
        canPreview: false,
        templateDay: null,
      });
      continue;
    }

    if (!programmed) {
      out.push({
        date,
        heading,
        kind: 'pending',
        title: 'Plan pending review',
        lines: [],
        isToday: date === asOf,
        done,
        canPreview: false,
        templateDay: null,
      });
      continue;
    }

    if (!letter || calendarTemplateDay(date) === 'rest') {
      out.push({
        date,
        heading,
        kind: isPostOpRecovery(date) ? 'milestone' : 'rest',
        title: isPostOpRecovery(date) ? `${POST_OP_LABEL} ${POST_OP_WALK}` : 'Rest',
        lines: [],
        isToday: date === asOf,
        done: false,
        canPreview: false,
        templateDay: null,
      });
      continue;
    }

    const template = dayTemplateForDate(letter, date, { logs, hold: true });
    const lines = liftLines(letter, date, logs);
    out.push({
      date,
      heading,
      kind: lines.length > 0 ? 'train' : 'rest',
      title: template.title,
      lines,
      isToday: date === asOf,
      done,
      canPreview: lines.length > 0,
      templateDay: letter,
    });
  }
  return out;
}

export function upcomingLine(day: UpcomingDay): string {
  if (day.kind === 'milestone') return `${day.heading} · ${day.title}`;
  if (day.kind === 'rest' || day.kind === 'pending') return `${day.heading} · ${day.title}`;
  const lifts = day.lines.map((line) => `${line.name} ${line.detail}`).join(' · ');
  return `${day.heading} · ${day.title} · ${lifts}`;
}
