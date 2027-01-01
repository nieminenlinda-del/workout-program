import type { DayTemplate, SeedSet, TemplateSlot } from '../data/templates';
import type { CanonicalTemplateDay } from '../types/session';
import { addCalendarDays, mondayOnOrBefore } from './testWeek';

/**
 * 2027 Block 1 (Build), Mon 4 Jan–Sun 31 Jan. Pre-op taper Mon 1–Sat 6 Feb.
 * From Sun 7 Feb: no lifting. Logged sessions are not rewritten.
 */
export const BLOCK1_2027_START = '2027-01-04';
export const BLOCK1_2027_END = '2027-01-31';
export const PREOP_TAPER_START = '2027-02-01';
export const PREOP_TAPER_END = '2027-02-06';
export const PREOP_TAPER_MON = '2027-02-01';
export const PREOP_TAPER_WED = '2027-02-03';
export const PREOP_TAPER_FRI = '2027-02-05';
export const POST_OP_START = '2027-02-07';
export const SURGERY_DATE = '2027-02-09';

export const BLOCK1_MAIN_NOTE =
  'RPE cap 8, no singles or max attempts. Breathe out on the effort, no hard breath-holding.';
export const PREOP_TAPER_NOTE =
  'Everything RPE 5–6. No heavy squats or deadlifts, no belt or big bracing.';
export const PREOP_LAST_LIFT_NOTE = 'Last lift before surgery.';
export const POST_OP_LABEL =
  'Pre-op rest / post-op recovery (surgery Tue 9 Feb). Resume only per hospital and physio instructions.';
export const POST_OP_WALK = 'Walking only';

const T1_REST = 180;
const ACC_REST = 90;
const CORE_REST = 60;

const BLOCK1_LETTER: Record<number, CanonicalTemplateDay | 'rest'> = {
  1: 'A',
  2: 'B',
  3: 'rest',
  4: 'C',
  5: 'D',
  6: 'rest',
  0: 'rest',
};

const TAPER_LETTER: Record<string, CanonicalTemplateDay | 'rest'> = {
  [PREOP_TAPER_MON]: 'A',
  '2027-02-02': 'rest',
  [PREOP_TAPER_WED]: 'C',
  '2027-02-04': 'rest',
  [PREOP_TAPER_FRI]: 'D',
  '2027-02-06': 'rest',
};

export function isBlock2027(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day >= BLOCK1_2027_START && day <= BLOCK1_2027_END;
}

export function isPreopTaper(asOf: string): boolean {
  const day = asOf.slice(0, 10);
  return day >= PREOP_TAPER_START && day <= PREOP_TAPER_END;
}

export function isPostOpRecovery(asOf: string): boolean {
  return asOf.slice(0, 10) >= POST_OP_START;
}

export function isBlock2027PlanDate(asOf: string): boolean {
  return isBlock2027(asOf) || isPreopTaper(asOf) || isPostOpRecovery(asOf);
}

export function block2027WeekIndex(asOf: string): number | null {
  if (!isBlock2027(asOf)) return null;
  const monday = mondayOnOrBefore(asOf.slice(0, 10));
  const start = mondayOnOrBefore(BLOCK1_2027_START);
  const days = Math.round((Date.parse(`${monday}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86_400_000);
  return Math.min(4, Math.max(1, Math.floor(days / 7) + 1));
}

function utcWeekday(ymd: string): number {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Date(Date.UTC(year ?? 2027, (month ?? 1) - 1, day ?? 1, 12)).getUTCDay();
}

export function block2027Letter(asOf: string): CanonicalTemplateDay | 'rest' | null {
  const day = asOf.slice(0, 10);
  if (isPostOpRecovery(day)) return 'rest';
  if (isPreopTaper(day)) return TAPER_LETTER[day] ?? 'rest';
  if (isBlock2027(day)) return BLOCK1_LETTER[utcWeekday(day)] ?? 'rest';
  return null;
}

export function isBlock2027Day(asOf: string, day: CanonicalTemplateDay): boolean {
  const role = block2027Letter(asOf);
  if (!role) return false;
  if (role === 'rest') return true;
  return role === day;
}

export function isBlock2027LoadDay(asOf: string): boolean {
  const role = block2027Letter(asOf);
  return role != null && role !== 'rest';
}

export function block2027Template(template: DayTemplate, asOf: string): DayTemplate {
  const day = asOf.slice(0, 10);
  if (isPostOpRecovery(day)) return postOpDay(template);
  if (isPreopTaper(day)) {
    const role = TAPER_LETTER[day];
    if (role === 'A') return taperMonday(template);
    if (role === 'C') return taperWednesday(template);
    if (role === 'D') return taperFriday(template);
    return restDay(template, 'Pre-op taper');
  }
  const week = block2027WeekIndex(day) ?? 1;
  const role = BLOCK1_LETTER[utcWeekday(day)];
  if (role === 'A') return squatDay(template, week);
  if (role === 'B') return benchGrooveDay(template, week);
  if (role === 'C') return deadliftDay(template, week);
  if (role === 'D') return benchVolumeDay(template, week);
  return restDay(template, 'Block 1 · Build');
}

export function block2027CalloutLines(date: string, day: CanonicalTemplateDay): string[] {
  const ymd = date.slice(0, 10);
  if (isPostOpRecovery(ymd)) return [POST_OP_LABEL, POST_OP_WALK];
  if (isPreopTaper(ymd)) {
    const role = TAPER_LETTER[ymd];
    if (role === 'rest') return ['Pre-op taper rest.'];
    if (role === day) {
      return ymd === PREOP_TAPER_FRI ? [PREOP_TAPER_NOTE, PREOP_LAST_LIFT_NOTE] : [PREOP_TAPER_NOTE];
    }
    return [];
  }
  if (isBlock2027(ymd) && isBlock2027Day(ymd, day)) {
    return block2027Letter(ymd) === 'rest' ? ['Block 1 rest.'] : [BLOCK1_MAIN_NOTE];
  }
  return [];
}

const SQUAT_KG = [57.5, 60, 62.5, 62.5] as const;
const TEMPO_BENCH_KG = [40, 40, 42.5, 42.5] as const;
const DEADLIFT_KG = [70, 72.5, 75, 75] as const;
const PAUSED_BENCH_KG = [37.5, 40, 40, 42.5] as const;

function weekLoad(table: readonly number[], week: number): number {
  return table[week - 1] ?? table[table.length - 1] ?? 0;
}

function squatDay(template: DayTemplate, week: number): DayTemplate {
  const kg = weekLoad(SQUAT_KG, week);
  return {
    ...template,
    title: 'Block 1 · Squat',
    focus: 'Block 1 · Build',
    slots: [
      mainLift({
        slot_id: 'b1-a-squat',
        exercise_id: 'squat_low_bar',
        displayName: 'Back squat',
        note: `Plate depth. ${BLOCK1_MAIN_NOTE}`,
        sets: loadSets(4, kg, 6, 8, T1_REST),
      }),
      accessory({
        slot_id: 'b1-a-rdl',
        exercise_id: 'rdl',
        displayName: 'RDL',
        alternatives: ['split_squat_db'],
        note: 'Starting at 45 kg. About RPE 7. Alt: split squats.',
        sets: 3,
        reps: 8,
        weight_kg: 45,
        plan_label: '3 × 8–10',
      }),
      accessory({
        slot_id: 'b1-a-pull',
        exercise_id: 'lat_pulldown_band',
        displayName: 'Pulldowns or pull-ups',
        alternatives: ['pull_up', 'pull_up_cable', 'pull_up_band'],
        note: 'About RPE 7. Enter the load.',
        sets: 3,
        reps: 8,
        weight_kg: 0,
        open_load: true,
        plan_label: '3 × 8–10',
      }),
      accessory({
        slot_id: 'b1-a-core',
        role: 'core',
        exercise_id: 'side_plank',
        displayName: 'Side plank or dead bug',
        alternatives: ['dead_bug'],
        note: '3 sets.',
        sets: 3,
        reps: 30,
        weight_kg: 0,
        rest_sec: CORE_REST,
        plan_label: '3 sets',
      }),
    ],
  };
}

function benchGrooveDay(template: DayTemplate, week: number): DayTemplate {
  const kg = weekLoad(TEMPO_BENCH_KG, week);
  return {
    ...template,
    title: 'Block 1 · Bench groove',
    focus: 'Block 1 · Build',
    slots: [
      mainLift({
        slot_id: 'b1-b-bench',
        exercise_id: 'bench_paused',
        displayName: 'Tempo paused bench',
        note: `3 s down, 1 s pause on lower chest, forearms vertical. ${BLOCK1_MAIN_NOTE}`,
        sets: loadSets(4, kg, 5, 8, T1_REST),
      }),
      accessory({
        slot_id: 'b1-b-press',
        exercise_id: 'bench_db_single',
        displayName: 'Incline DB press or OHP',
        alternatives: ['overhead_press', 'press_db_seated_single'],
        note: 'About RPE 7. Enter the load.',
        sets: 3,
        reps: 8,
        weight_kg: 0,
        open_load: true,
        plan_label: '3 × 8–10',
      }),
      accessory({
        slot_id: 'b1-b-row',
        exercise_id: 'row_db_chest_single',
        displayName: 'Chest-supported or cable row',
        alternatives: ['row_db', 'row_barbell'],
        note: 'About RPE 7. Enter the load.',
        sets: 3,
        reps: 10,
        weight_kg: 0,
        open_load: true,
        plan_label: '3 × 10–12',
      }),
      accessory({
        slot_id: 'b1-b-arms',
        exercise_id: 'cable_rope_pushdown',
        displayName: 'Triceps pushdowns + face pulls',
        alternatives: ['tricep_pushdown_band', 'face_pull_band'],
        note: 'About RPE 7.',
        sets: 3,
        reps: 12,
        weight_kg: 0,
        open_load: true,
        plan_label: '3 × 12',
      }),
    ],
  };
}

function deadliftDay(template: DayTemplate, week: number): DayTemplate {
  const kg = weekLoad(DEADLIFT_KG, week);
  return {
    ...template,
    title: 'Block 1 · Deadlift',
    focus: 'Block 1 · Build',
    slots: [
      mainLift({
        slot_id: 'b1-c-dl',
        exercise_id: 'deadlift_conventional',
        displayName: 'Dead-stop deadlift',
        note: `Neutral back. ${BLOCK1_MAIN_NOTE}`,
        sets: loadSets(3, kg, 5, 8, T1_REST),
      }),
      accessory({
        slot_id: 'b1-c-hip',
        exercise_id: 'hip_thrust',
        displayName: 'Hip thrust',
        note: 'Starting at 45–50 kg. About RPE 7.',
        sets: 3,
        reps: 10,
        weight_kg: 45,
        plan_label: '3 × 10–12',
      }),
      accessory({
        slot_id: 'b1-c-front',
        exercise_id: 'front_squat_light',
        displayName: 'Front squat',
        alternatives: ['split_squat_db'],
        note: '30–35 kg. About RPE 7. Alt: Bulgarian split squats.',
        sets: 3,
        reps: 8,
        weight_kg: 30,
        plan_label: '3 × 8',
      }),
      accessory({
        slot_id: 'b1-c-core',
        role: 'core',
        exercise_id: 'bird_dog',
        displayName: 'Bird dogs or plank',
        alternatives: ['plank'],
        note: '3 sets.',
        sets: 3,
        reps: 8,
        weight_kg: 0,
        rest_sec: CORE_REST,
        plan_label: '3 sets',
      }),
    ],
  };
}

function benchVolumeDay(template: DayTemplate, week: number): DayTemplate {
  const kg = weekLoad(PAUSED_BENCH_KG, week);
  return {
    ...template,
    title: 'Block 1 · Bench volume',
    focus: 'Block 1 · Build',
    slots: [
      mainLift({
        slot_id: 'b1-d-bench',
        exercise_id: 'bench_paused',
        displayName: 'Paused bench',
        note: BLOCK1_MAIN_NOTE,
        sets: loadSets(4, kg, 6, 8, T1_REST),
        plan_label: `${kg} kg · 4 × 6–8`,
      }),
      accessory({
        slot_id: 'b1-d-db',
        exercise_id: 'bench_db_single',
        displayName: 'DB bench or close-grip bench',
        alternatives: ['bench_close_grip', 'bench_regular'],
        note: 'About RPE 7. Enter the load.',
        sets: 3,
        reps: 8,
        weight_kg: 0,
        open_load: true,
        plan_label: '3 × 8–10',
      }),
      accessory({
        slot_id: 'b1-d-row',
        exercise_id: 'row_db',
        displayName: 'Rows or pulldowns',
        alternatives: ['lat_pulldown_band', 'row_barbell'],
        note: 'About RPE 7. Enter the load.',
        sets: 3,
        reps: 8,
        weight_kg: 0,
        open_load: true,
        plan_label: '3 × 8–10',
      }),
      accessory({
        slot_id: 'b1-d-arms',
        exercise_id: 'curl_db',
        displayName: 'Curls + triceps extensions',
        alternatives: ['cable_rope_pushdown', 'tricep_pushdown_band'],
        note: 'About RPE 7.',
        sets: 2,
        reps: 10,
        weight_kg: 0,
        open_load: true,
        plan_label: '2–3 × 10–12',
      }),
    ],
  };
}

function taperMonday(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Pre-op taper · Mon',
    focus: 'Pre-op taper',
    slots: [
      accessory({
        slot_id: 'tp-a-squat',
        role: 'T1',
        exercise_id: 'goblet_squat',
        displayName: 'Goblet squat or leg press',
        note: PREOP_TAPER_NOTE,
        sets: 3,
        reps: 8,
        weight_kg: 0,
        open_load: true,
        rpe: 6,
        rpe_label: '5–6',
        plan_label: '3 × 8',
      }),
      accessory({
        slot_id: 'tp-a-bench',
        exercise_id: 'bench_db_single',
        displayName: 'DB bench',
        note: PREOP_TAPER_NOTE,
        sets: 3,
        reps: 8,
        weight_kg: 0,
        open_load: true,
        rpe: 6,
        rpe_label: '5–6',
      }),
      accessory({
        slot_id: 'tp-a-row',
        exercise_id: 'row_db',
        displayName: 'Cable row',
        note: PREOP_TAPER_NOTE,
        sets: 3,
        reps: 10,
        weight_kg: 0,
        open_load: true,
        rpe: 6,
        rpe_label: '5–6',
      }),
    ],
  };
}

function taperWednesday(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Pre-op taper · Wed',
    focus: 'Pre-op taper',
    slots: [
      accessory({
        slot_id: 'tp-c-rdl',
        role: 'T1',
        exercise_id: 'rdl',
        displayName: 'Light DB RDL',
        note: PREOP_TAPER_NOTE,
        sets: 3,
        reps: 8,
        weight_kg: 0,
        open_load: true,
        rpe: 6,
        rpe_label: '5–6',
      }),
      accessory({
        slot_id: 'tp-c-press',
        exercise_id: 'bench_db_single',
        displayName: 'Machine chest press',
        note: PREOP_TAPER_NOTE,
        sets: 3,
        reps: 8,
        weight_kg: 0,
        open_load: true,
        rpe: 6,
        rpe_label: '5–6',
      }),
      accessory({
        slot_id: 'tp-c-pull',
        exercise_id: 'lat_pulldown_band',
        displayName: 'Lat pulldown',
        note: PREOP_TAPER_NOTE,
        sets: 3,
        reps: 10,
        weight_kg: 0,
        open_load: true,
        rpe: 6,
        rpe_label: '5–6',
      }),
    ],
  };
}

function taperFriday(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: 'Pre-op taper · technique',
    focus: 'Pre-op taper',
    slots: [
      mainLift({
        slot_id: 'tp-d-squat',
        exercise_id: 'squat_low_bar',
        displayName: 'Light technique squat',
        note: `${PREOP_TAPER_NOTE} ${PREOP_LAST_LIFT_NOTE} Sat 6 Feb is the backup day.`,
        sets: loadSets(3, 30, 5, 6, T1_REST, '5–6'),
        plan_label: '30–40 kg · 3 × 5',
      }),
      mainLift({
        slot_id: 'tp-d-bench',
        exercise_id: 'bench_paused',
        displayName: 'Paused bench',
        note: PREOP_LAST_LIFT_NOTE,
        sets: loadSets(3, 30, 5, 6, T1_REST, '5–6'),
        plan_label: '30–35 kg · 3 × 5',
      }),
      accessory({
        slot_id: 'tp-d-face',
        exercise_id: 'face_pull_band',
        displayName: 'Face pulls',
        note: PREOP_LAST_LIFT_NOTE,
        sets: 2,
        reps: 12,
        weight_kg: 0,
        open_load: true,
        rpe: 6,
        rpe_label: '5–6',
        plan_label: '2 × 12',
      }),
    ],
  };
}

function postOpDay(template: DayTemplate): DayTemplate {
  return {
    ...template,
    title: POST_OP_LABEL,
    focus: POST_OP_WALK,
    slots: [],
  };
}

function restDay(template: DayTemplate, focus: string): DayTemplate {
  return { ...template, title: 'Rest', focus, slots: [] };
}

function loadSets(
  count: number,
  weight_kg: number,
  reps: number,
  rpe: number,
  rest_sec: number,
  rpe_label?: string,
): SeedSet[] {
  return Array.from({ length: count }, () => ({
    weight_kg,
    reps,
    rpe,
    ...(rpe_label ? { rpe_label } : {}),
    rest_sec,
  }));
}

function mainLift(options: {
  slot_id: string;
  exercise_id: TemplateSlot['exercise_id'];
  displayName: string;
  note: string;
  sets: SeedSet[];
  plan_label?: string;
}): TemplateSlot {
  return {
    slot_id: options.slot_id,
    role: 'T1',
    exercise_id: options.exercise_id,
    alternatives: [],
    displayName: options.displayName,
    note: options.note,
    ...(options.plan_label ? { plan_label: options.plan_label } : {}),
    sets: options.sets,
  };
}

function accessory(options: {
  slot_id: string;
  role?: TemplateSlot['role'];
  exercise_id: TemplateSlot['exercise_id'];
  displayName: string;
  note: string;
  sets: number;
  reps: number;
  weight_kg: number;
  alternatives?: TemplateSlot['alternatives'];
  open_load?: boolean;
  rest_sec?: number;
  rpe?: number;
  rpe_label?: string;
  plan_label?: string;
}): TemplateSlot {
  const rpe = options.rpe ?? 7;
  return {
    slot_id: options.slot_id,
    role: options.role ?? 'accessory',
    exercise_id: options.exercise_id,
    alternatives: options.alternatives ?? [],
    displayName: options.displayName,
    note: options.note,
    skipWarmup: true,
    counts_toward_tm: false,
    ...(options.plan_label ? { plan_label: options.plan_label } : {}),
    sets: loadSets(options.sets, options.weight_kg, options.reps, rpe, options.rest_sec ?? ACC_REST, options.rpe_label).map(
      (set) => (options.open_load ? { ...set, open_load: true } : set),
    ),
  };
}

export function block2027WeekStart(week: number): string {
  return addCalendarDays(BLOCK1_2027_START, (week - 1) * 7);
}
