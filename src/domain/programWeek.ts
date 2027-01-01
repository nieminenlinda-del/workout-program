import { DAY_TEMPLATES, type DayTemplate, type TemplateSlot } from '../data/templates';
import type { ExerciseId } from '../types/exercises';
import type { CanonicalTemplateDay, SessionLog } from '../types/session';
import { MESOCYCLE_WINDOWS, type MesocycleBlock } from '../types/phase2';
import { paintAccessorySeed, progressAccessorySlot } from './accessoryProgression';
import {
  accessorySetsInWeek,
  accessorySlotForWeek,
  blockBVariationWeek,
  blockPrescription,
  dropAccessorySlots,
  expandPrescription,
  holdNote,
  isPlannedDeload,
  isStepUp,
  PAUSED_DEADLIFT_SLOT,
  PAUSED_DL_BASE_KG,
  pausedDeadliftSteps,
  previousWeekAnchor,
  shouldApplyHold,
  templateOverrideForDate,
  topSetRpeInWeek,
  VARIATION_STEP_KG,
  variationCitedRpe,
  variationHeldNote,
  variationLogInWeek,
  variationStepNote,
  unilateralSlotsFor,
  volumeSlotsFor,
  withBlockBVariations,
  type T1Prescription,
  type VariationLog,
} from './cyclePlan';
import { c1ReturnTemplateFor } from './c1ReturnWeek';
import { c2TemplateFor } from './c2Week';
import { recoveryTemplateFor } from './recoveryWeek';
import { blankTransitionTemplate, isTransitionLoadDay } from './transitionWeek';
import { buildWeekTemplate, isBuildWeekDay } from './buildWeek';
import { isTaperWeekDay, taperWeekTemplate } from './taperWeek';
import { isPostTestRecoveryWeekDay, postTestRecoveryWeekTemplate } from './postTestRecoveryWeek';
import { holidayBridgeWeekTemplate, isHolidayBridgeWeekDay } from './holidayBridgeWeek';
import { block2027Template, isBlock2027Day } from './block2027';
import { calendarYmd } from './lastPerformance';
import { isProgressionFrozen } from './testWeek';

export type { T1Prescription, T1Wave } from './cyclePlan';

/**
 * Kraft trip: Linda started Block A Week 3 early on Sun 2026-09-20 (A+B same day).
 * Naive `weekIndexFromStart` still yields week 2 through 20 Sep inclusive
 * (Block A start 2026-09-07). Product week index / T1 table / home chip use
 * this boundary instead. Week 1 = 7–13; Week 2 = 14–19; Week 3 from 20 Sep.
 * Week 4 still starts 28 Sep (calendar). Do not use for Blocks B–C.
 */
export const BLOCK_A_WEEK3_EARLY_START = '2026-09-20';

/**
 * Inclusive week-of-block from the window start.
 * 2026-09-07 → 1, 2026-09-14 → 2, 2026-10-04 → 4.
 * Calendar dates only (UTC midnight) so Helsinki/UTC cannot shift the index.
 * Does **not** apply the Kraft Week-3-early trip override — see `programWeekIndex`.
 */
export function weekIndexFromStart(asOf: string, start: string): number {
  const day = calendarYmd(asOf) || asOf.slice(0, 10);
  const origin = calendarYmd(start) || start.slice(0, 10);
  const diffDays = Math.round((utcMs(day) - utcMs(origin)) / 86_400_000);
  return Math.floor(diffDays / 7) + 1;
}

/**
 * Product week-of-block (home chip + T1 table).
 * Same as `weekIndexFromStart`, except Block A is at least week 3 from
 * `BLOCK_A_WEEK3_EARLY_START` (2026-09-20).
 */
export function programWeekIndex(asOf: string, start: string): number {
  const day = calendarYmd(asOf) || asOf.slice(0, 10);
  const origin = calendarYmd(start) || start.slice(0, 10);
  const calendarWeek = weekIndexFromStart(day, origin);
  const blockAStart = MESOCYCLE_WINDOWS.find((w) => w.block === 'A')?.start;
  if (blockAStart && origin === blockAStart && day >= BLOCK_A_WEEK3_EARLY_START) {
    return Math.max(calendarWeek, 3);
  }
  return calendarWeek;
}

export function blockWeekContext(asOf: string): {
  block: MesocycleBlock;
  weekIndex: number;
  start: string;
  end: string;
} | null {
  const day = calendarYmd(asOf) || asOf.slice(0, 10);
  const window = MESOCYCLE_WINDOWS.find((w) => day >= w.start && day <= w.end);
  if (!window) return null;
  return {
    block: window.block,
    weekIndex: programWeekIndex(day, window.start),
    start: window.start,
    end: window.end,
  };
}

export type BlockAT1Week = 1 | 2 | 3 | 4;

/**
 * Block A T1 table (Kraft, Sep 2026). Not an auto-progression rule.
 *
 * Week 1 (rebase after 7 Sep): squat soft 47.5×3×5; bench 40×3×5; DL 70×3×5; Fri 40×2×5.
 * Week 2 (locked): squat 57.5×3×4 @ RPE ≤7 (55 if first set off); bench 40×3×5;
 * DL 70×3×4; Fri 40×2×5. Bench/DL hold load — no +2.5.
 * Week 3 (locked; early start 20 Sep): squat 60×3×3 @ RPE ≤8; bench 42.5×3×4;
 * DL 72.5×3×3; bench volume 42.5×2×4.
 * Week 4 (Mon 28 Sep–Sun 4 Oct) is a deload, all T1s @ RPE 5–6:
 * squat 45×2×5; bench 32.5×2×5; DL 55×2×5 (Wed or Thu); Fri bench 32.5×2×5.
 * A later Block A week would hold Week 3. Block B and C tables live in `cyclePlan`.
 * Accessories stay on the seed template.
 */
export const BLOCK_A_T1_BY_WEEK: Record<BlockAT1Week, Record<CanonicalTemplateDay, T1Prescription>> = {
  1: {
    A: { weight_kg: 47.5, set_count: 3, reps: 5, rpe: [6.5, 6.5, 7] },
    B: { weight_kg: 40, set_count: 3, reps: 5, rpe: [6.5, 6.5, 7] },
    C: { weight_kg: 70, set_count: 3, reps: 5, rpe: [6.5, 6.5, 7] },
    D: { weight_kg: 40, set_count: 2, reps: 5, rpe: [6.5, 7] },
  },
  2: {
    A: {
      weight_kg: 57.5,
      set_count: 3,
      reps: 4,
      rpe: [7, 7, 7],
      note: 'Soft-cap ≤7 this week. 55 kg if first set is off.',
    },
    B: { weight_kg: 40, set_count: 3, reps: 5, rpe: [7, 7.5, 8] },
    C: { weight_kg: 70, set_count: 3, reps: 4, rpe: [7, 7.5, 8] },
    D: { weight_kg: 40, set_count: 2, reps: 5, rpe: [6.5, 7] },
  },
  3: {
    A: {
      weight_kg: 60,
      set_count: 3,
      reps: 3,
      rpe: [7.5, 8, 8],
      note: 'Soft-cap ≤8 this week.',
    },
    B: { weight_kg: 42.5, set_count: 3, reps: 4, rpe: [7.5, 8, 8] },
    C: { weight_kg: 72.5, set_count: 3, reps: 3, rpe: [7.5, 8, 8] },
    D: { weight_kg: 42.5, set_count: 2, reps: 4, rpe: [7, 7.5] },
  },
  4: {
    A: { weight_kg: 45, set_count: 2, reps: 5, rpe: [5, 6], rpe_label: '5–6', note: 'Deload. RPE 5–6.' },
    B: { weight_kg: 32.5, set_count: 2, reps: 5, rpe: [5, 6], rpe_label: '5–6', note: 'Deload. RPE 5–6.' },
    C: { weight_kg: 55, set_count: 2, reps: 5, rpe: [5, 6], rpe_label: '5–6', note: 'Deload. RPE 5–6.' },
    D: { weight_kg: 32.5, set_count: 2, reps: 5, rpe: [5, 6], rpe_label: '5–6', note: 'Deload. RPE 5–6.' },
  },
};

/** Week 1 / 2 / 3 rows; Week 4 is the deload. Any later Block A week holds Week 3. */
function blockATableWeek(weekIndex: number): BlockAT1Week {
  if (weekIndex <= 1) return 1;
  if (weekIndex === 2) return 2;
  if (weekIndex === 4) return 4;
  return 3;
}

/** Block A Week 4 (28 Sep–4 Oct 2026). Block B week 4 is the recovery week. */
export function isBlockADeloadWeek(asOf: string): boolean {
  const ctx = blockWeekContext(asOf);
  return ctx?.block === 'A' && ctx.weekIndex === 4;
}

/** Block A week 4. Block B week 4 is the recovery week, not a deload. */
export function isDeloadWeek(asOf: string): boolean {
  const ctx = blockWeekContext(asOf);
  return Boolean(ctx && isPlannedDeload(ctx.block, ctx.weekIndex));
}

/** Block B week 4 only (Mon 26 Oct–Sun 1 Nov 2026). Not Block A week 4, not C1. */
export function isRecoveryWeek(asOf: string): boolean {
  const ctx = blockWeekContext(asOf);
  return ctx?.block === 'B' && ctx.weekIndex === 4;
}

/** Block C week 1 only (Mon 2–Sun 8 Nov 2026). */
export function isC1ReturnWeek(asOf: string): boolean {
  const ctx = blockWeekContext(asOf);
  return ctx?.block === 'C' && ctx.weekIndex === 1;
}

/** Block C week 2 only (Mon 9–Sun 15 Nov 2026). Not the test week. */
export function isC2Week(asOf: string): boolean {
  const ctx = blockWeekContext(asOf);
  return ctx?.block === 'C' && ctx.weekIndex === 2;
}

export interface ProgramWeekOptions {
  logs?: readonly SessionLog[];
  /**
   * Today and a new draft apply the Block B hold. Block preview leaves this
   * off so future weeks stay the planned table (Projected).
   */
  hold?: boolean;
  /** Layout for the test week. Defaults to `TEST_DAY` (Fri 20 Nov 2026). */
  testDate?: string;
}

/** Week 1 / 2 / 3 row; Week 4 deload; later Block A weeks hold Week 3. Block B/C use their tables. Null off-block. */
export function t1PrescriptionFor(
  day: CanonicalTemplateDay,
  asOf: string,
): T1Prescription | null {
  const ctx = blockWeekContext(asOf);
  if (!ctx) return null;
  if (ctx.block === 'A') return BLOCK_A_T1_BY_WEEK[blockATableWeek(ctx.weekIndex)][day];
  return blockPrescription(ctx.block, ctx.weekIndex, day);
}

/**
 * Overlay the week's T1 onto the seed template.
 * Test-week dates replace the whole day. C2 drops non-T1 slots.
 * B1–B3 add back-off rows (and a Day C paused bench) after the top sets.
 * B1–B3 also swap Day A's RDL for a paused deadlift, move that RDL to Day D,
 * and run accessory double progression on Today.
 * B2–B3 append a single-arm DB press on Day B and a single-arm DB row on Day D.
 * Block B week 4 replaces the whole day with the recovery template.
 * Block C week 1 replaces the whole day with the return template.
 * Block C week 2 replaces the whole day with the C2 template.
 * 24, 26, and 27 Nov 2026 use the transition-week template. Tue 24 replaces Day B.
 * 30 Nov–4 Dec 2026 and 7–11 Dec 2026 are build weeks. Only that day’s letter is replaced.
 * 14–19 Dec 2026 is the taper and 1RM test. Mon and Tue replace that day’s letter.
 * Wed and Thu are rest. Fri and the Sat backup replace every letter with the test.
 * 21–27 Dec 2026 is the post-test recovery week. Mon and Tue replace that day’s
 * letter. Wed–Sun are Christmas rest for every letter.
 * 28 Dec 2026–3 Jan 2027 is Holiday Bridge Week. Mon and Tue replace that day’s
 * letter. Wed 30 Dec–Sun 3 Jan are rest for every letter.
 * 4–31 Jan 2027 is Block 1. 1–6 Feb is the pre-op taper. From 7 Feb, no lifting.
 */
export function applyProgramWeek(
  template: DayTemplate,
  asOf: string,
  options: ProgramWeekOptions = {},
): DayTemplate {
  const override = templateOverrideForDate(asOf, options.testDate);
  if (override) return override;
  if (isRecoveryWeek(asOf)) return recoveryTemplateFor(template.id);
  if (isC1ReturnWeek(asOf)) return c1ReturnTemplateFor(template.id);
  if (isC2Week(asOf)) return c2TemplateFor(template.id);
  if (isTransitionLoadDay(asOf, template.id)) return blankTransitionTemplate(template);
  if (isBuildWeekDay(asOf, template.id)) return buildWeekTemplate(template, asOf);
  if (isTaperWeekDay(asOf, template.id)) return taperWeekTemplate(template, asOf);
  if (isPostTestRecoveryWeekDay(asOf, template.id)) return postTestRecoveryWeekTemplate(template, asOf);
  if (isHolidayBridgeWeekDay(asOf, template.id)) return holidayBridgeWeekTemplate(template, asOf);
  if (isBlock2027Day(asOf, template.id)) {
    let next = block2027Template(template, asOf);
    if (options.hold && next.slots.length > 0) {
      next = applyHold(template.id, asOf, next, options.logs ?? [], options.testDate);
      next = applyAccessoryProgress(template.id, asOf, next, options.logs ?? []);
    }
    return next;
  }

  const rx = t1PrescriptionFor(template.id, asOf);
  if (!rx) return template;
  const ctx = blockWeekContext(asOf);
  let slots = template.slots.map((slot) => overlayT1(slot, rx));
  if (ctx && dropAccessorySlots(ctx.block, ctx.weekIndex)) {
    slots = slots.filter((slot) => slot.role === 'T1' && !slot.volumeKind);
  } else if (ctx) {
    slots = slots.map((slot) => accessorySlotForWeek(slot, ctx.block, ctx.weekIndex));
    slots = insertAfterTopSet(slots, volumeSlotsFor(ctx.block, ctx.weekIndex, template.id));
    if (blockBVariationWeek(ctx.block, ctx.weekIndex)) {
      slots = withBlockBVariations(slots, template.id, ctx.block, ctx.weekIndex);
    }
    if (ctx.block === 'B' || ctx.block === 'C') {
      const clampReps = blockBVariationWeek(ctx.block, ctx.weekIndex);
      slots = slots.map((slot) => paintAccessorySeed(slot, clampReps));
    }
    slots = [...slots, ...unilateralSlotsFor(ctx.block, ctx.weekIndex, template.id)];
  }
  let next: DayTemplate = { ...template, slots };
  if (options.hold) {
    next = applyHold(template.id, asOf, next, options.logs ?? [], options.testDate);
    next = applyVariationProgress(template.id, asOf, next, options.logs ?? []);
    next = applyAccessoryProgress(template.id, asOf, next, options.logs ?? []);
  }
  return next;
}

export function dayTemplateForDate(
  day: CanonicalTemplateDay,
  asOf: string,
  options: ProgramWeekOptions = {},
): DayTemplate {
  return applyProgramWeek(DAY_TEMPLATES[day], asOf, options);
}

function overlayT1(slot: TemplateSlot, rx: T1Prescription): TemplateSlot {
  if (slot.role !== 'T1' || slot.volumeKind) return slot;
  const rest = slot.sets[0]?.rest_sec ?? 180;
  const sets = expandPrescription(rx, rest);
  return {
    ...slot,
    sets,
    note: rx.note,
    plan_label: rx.plan_label,
  };
}

function applyHold(
  day: CanonicalTemplateDay,
  asOf: string,
  template: DayTemplate,
  logs: readonly SessionLog[],
  testDate?: string,
): DayTemplate {
  const ctx = blockWeekContext(asOf);
  const planned = t1PrescriptionFor(day, asOf);
  if (!ctx || !planned) return template;
  const start = productWeekStart(asOf, ctx);
  const anchor = previousWeekAnchor(asOf, start);
  const previous = anchor ? t1PrescriptionFor(day, anchor) : null;
  const frozen = isProgressionFrozen(asOf, testDate);
  const bounds = anchor ? weekBounds(anchor) : null;
  const topRpe = bounds ? topSetRpeInWeek(logs, day, bounds.start, bounds.end) : null;
  if (
    !previous ||
    !shouldApplyHold({
      frozen,
      block: ctx.block,
      steppingUp: isStepUp(planned, previous),
      topRpe,
    })
  ) {
    return template;
  }
  const held: T1Prescription = { ...previous, note: holdNote(topRpe ?? 0) };
  return {
    ...template,
    slots: template.slots.map((slot) => overlayT1(slot, held)),
  };
}

interface VariationTarget {
  day: CanonicalTemplateDay;
  slotId: string;
  exerciseId: ExerciseId;
  baseKg: number;
  steps: (log: VariationLog) => boolean;
}

/**
 * Today only. Walks B1 up to this week and adds 2.5 kg for each earlier week
 * whose log qualifies. No log keeps the running load and leaves the coaching
 * note. Block preview leaves `hold` off, so B2/B3 stay on the base kilos.
 */
function applyVariationProgress(
  day: CanonicalTemplateDay,
  asOf: string,
  template: DayTemplate,
  logs: readonly SessionLog[],
): DayTemplate {
  const ctx = blockWeekContext(asOf);
  if (!ctx || !blockBVariationWeek(ctx.block, ctx.weekIndex)) return template;
  const targets = variationTargets(day);
  if (targets.length === 0) return template;
  const weekStarts = blockBWeekStarts(asOf, ctx);
  let slots = template.slots;
  for (const target of targets) {
    let kg = target.baseKg;
    let note: string | undefined;
    let decided = false;
    for (let index = 1; index < weekStarts.length; index += 1) {
      const bounds = weekBounds(weekStarts[index - 1]);
      const log = bounds
        ? variationLogInWeek(logs, target.day, target.exerciseId, target.slotId, bounds.start, bounds.end)
        : { rpes: [], lastRpe: null };
      const cited = variationCitedRpe(log);
      if (target.steps(log) && cited != null) {
        kg += VARIATION_STEP_KG;
        note = variationStepNote(cited);
        decided = true;
      } else if (cited != null) {
        note = variationHeldNote(cited, false);
        decided = true;
      } else {
        note = undefined;
        decided = false;
      }
    }
    slots = slots.map((slot) => {
      if (slot.slot_id !== target.slotId) return slot;
      return {
        ...slot,
        sets: slot.sets.map((set) => ({ ...set, weight_kg: kg })),
        note: decided && note ? note : slot.note,
      };
    });
  }
  return { ...template, slots };
}

function variationTargets(day: CanonicalTemplateDay): VariationTarget[] {
  if (day === 'A') {
    return [
      {
        day: 'A',
        slotId: PAUSED_DEADLIFT_SLOT,
        exerciseId: 'deadlift_paused',
        baseKg: PAUSED_DL_BASE_KG,
        steps: pausedDeadliftSteps,
      },
    ];
  }
  return [];
}

/**
 * Today only, B1–B3. Each accessory's next session follows Kraft's double
 * progression from the seed table. Block C keeps that seed (2 sets).
 * B4 is the recovery template and does not run this walk.
 * Block preview leaves `hold` off, so future weeks stay on the seed.
 */
function applyAccessoryProgress(
  day: CanonicalTemplateDay,
  asOf: string,
  template: DayTemplate,
  logs: readonly SessionLog[],
): DayTemplate {
  const ctx = blockWeekContext(asOf);
  if (!ctx || !blockBVariationWeek(ctx.block, ctx.weekIndex)) return template;
  const weekStarts = blockBWeekStarts(asOf, ctx);
  if (weekStarts.length < 2) return template;
  const slots = template.slots.map((slot) => {
    const sessions = weekStarts.slice(0, -1).map((start) => {
      const bounds = weekBounds(start);
      if (!bounds) return [];
      return accessorySetsInWeek(logs, day, slot.exercise_id, slot.slot_id, bounds.start, bounds.end);
    });
    return progressAccessorySlot(slot, sessions);
  });
  return { ...template, slots };
}

function blockBWeekStarts(asOf: string, ctx: { block: MesocycleBlock; weekIndex: number }): string[] {
  const starts: string[] = [];
  let cursor = productWeekStart(asOf.slice(0, 10), ctx);
  starts.push(cursor);
  for (let i = 0; i < 6; i += 1) {
    const prevDay = addDays(cursor, -1);
    const prevCtx = blockWeekContext(prevDay);
    if (!prevCtx || prevCtx.block !== 'B') break;
    cursor = productWeekStart(prevDay, prevCtx);
    starts.push(cursor);
  }
  return starts.reverse();
}

function insertAfterTopSet(slots: TemplateSlot[], extras: TemplateSlot[]): TemplateSlot[] {
  if (extras.length === 0) return slots;
  const index = slots.findIndex((slot) => slot.role === 'T1' && !slot.volumeKind);
  if (index < 0) return [...extras, ...slots];
  return [...slots.slice(0, index + 1), ...extras, ...slots.slice(index + 1)];
}

function productWeekStart(day: string, ctx: { block: MesocycleBlock; weekIndex: number }): string {
  let cursor = day.slice(0, 10);
  for (let i = 0; i < 8; i += 1) {
    const prev = addDays(cursor, -1);
    const prevCtx = blockWeekContext(prev);
    if (!prevCtx || prevCtx.block !== ctx.block || prevCtx.weekIndex !== ctx.weekIndex) return cursor;
    cursor = prev;
  }
  return cursor;
}

function weekBounds(anchor: string): { start: string; end: string } | null {
  const ctx = blockWeekContext(anchor);
  if (!ctx) return null;
  const start = productWeekStart(anchor, ctx);
  let end = anchor.slice(0, 10);
  for (let i = 0; i < 8; i += 1) {
    const next = addDays(end, 1);
    const nextCtx = blockWeekContext(next);
    if (!nextCtx || nextCtx.block !== ctx.block || nextCtx.weekIndex !== ctx.weekIndex) break;
    end = next;
  }
  return { start, end };
}

function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const date = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function utcMs(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}
