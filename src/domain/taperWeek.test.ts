import { describe, expect, it } from 'vitest';
import { DAY_TEMPLATES } from '../data/templates';
import { createDraftSession } from './sessionFactory';
import { dayTemplateForDate } from './programWeek';
import { sessionCompletion, thisWeekTargets, dashboardTimeline } from './dashboard';
import { calendarTemplateDay, defaultTemplateDayForDate } from './templateDay';
import { testWeekRole } from './testWeek';
import { refreshDraftWarmups } from './warmupLadder';
import { TAPER_NO_CUT, TAPER_STOP_RULE } from './taperWeek';

describe('14 Dec taper and 1RM test week', () => {
  it('prescribes Mon 14 squat and paused bench and leaves the build weeks alone', () => {
    const monday = dayTemplateForDate('A', '2026-12-14');
    const squat = monday.slots[0];
    const bench = monday.slots[1];
    expect(monday.title).toBe('Squat + paused bench');
    expect(monday.focus).toBe('Taper week');
    expect(monday.slots).toHaveLength(2);
    expect(squat?.sets.filter((set) => set.warmup).map((set) => [set.weight_kg, set.reps])).toEqual([
      [20, 5],
      [30, 4],
      [40, 3],
      [47.5, 2],
    ]);
    expect(squat?.sets.filter((set) => !set.warmup).map((set) => [set.weight_kg, set.reps, set.rpe])).toEqual([
      [52.5, 3, 6],
      [52.5, 3, 6],
    ]);
    expect(squat?.note).toMatch(/knee sleeves/i);
    expect(squat?.note).toMatch(/plate depth/i);
    expect(squat?.note).toMatch(/belt/i);
    expect(bench?.displayName).toBe('Paused bench');
    expect(bench?.sets.map((set) => [set.weight_kg, set.reps])).toEqual([
      [45, 1],
      [42.5, 2],
      [42.5, 2],
    ]);
    expect(bench?.note).toMatch(/wider grip/i);
    expect(bench?.note).toMatch(/safety pins/i);
    expect(bench?.sets.every((set) => set.rpe === 6)).toBe(true);

    expect(dayTemplateForDate('B', '2026-12-14').focus).not.toBe('Taper week');
    expect(dayTemplateForDate('B', '2026-12-14').title).toBe(DAY_TEMPLATES.B.title);
    expect(dayTemplateForDate('A', '2026-12-07').focus).toBe('Build week');
    expect(dayTemplateForDate('A', '2026-11-30').slots[0]?.sets.filter((set) => !set.warmup)[0]?.weight_kg).toBe(55);
    expect(dayTemplateForDate('D', '2026-12-11').focus).toBe('Build week');
  });

  it('prescribes Tue 15 deadlift and a paused bench single, with the warm-ups kept on reload', () => {
    const tuesday = dayTemplateForDate('B', '2026-12-15');
    const deadlift = tuesday.slots[0];
    expect(tuesday.title).toBe('Deadlift + paused bench');
    expect(tuesday.slots.map((slot) => slot.displayName)).toEqual(['Conventional deadlift', 'Paused bench']);
    expect(deadlift?.sets.filter((set) => set.warmup).map((set) => [set.weight_kg, set.reps])).toEqual([
      [20, 5],
      [40, 3],
      [50, 2],
    ]);
    expect(deadlift?.sets.filter((set) => !set.warmup).every((set) => set.weight_kg === 60 && set.reps === 3)).toBe(
      true,
    );
    expect(deadlift?.note).toMatch(/dead-stop/i);
    expect(deadlift?.note).toMatch(/belt optional/i);
    expect(tuesday.slots[1]?.plan_label).toBe('42.5 kg × 1');
    expect(tuesday.slots[1]?.note).toMatch(/safety pins/i);
    expect(dayTemplateForDate('A', '2026-12-15').focus).not.toBe('Taper week');

    const draft = createDraftSession('B', '2026-12-15');
    expect(draft.counts_toward_tm).toBe(false);
    expect(draft.lifts[0]?.keep_warmups).toBe(true);
    const reloaded = refreshDraftWarmups(draft.lifts);
    expect(reloaded[0]?.sets.filter((set) => set.warmup).map((set) => [set.weight_kg, set.reps])).toEqual([
      [20, 5],
      [40, 3],
      [50, 2],
    ]);
    const monday = createDraftSession('A', '2026-12-14');
    expect(monday.counts_toward_tm).toBe(false);
    expect(monday.lifts.map((lift) => lift.exercise_id)).toEqual(['squat_low_bar', 'bench_paused']);
    expect(monday.lifts[0]?.sets.filter((set) => !set.warmup).every((set) => set.rpe === 6)).toBe(true);
  });

  it('makes Wed 16 and Thu 17 rest without turning Friday into a build day', () => {
    expect(calendarTemplateDay('2026-12-16')).toBe('rest');
    expect(calendarTemplateDay('2026-12-17')).toBe('rest');
    expect(defaultTemplateDayForDate('2026-12-16')).toBeNull();
    expect(defaultTemplateDayForDate('2026-12-17')).toBeNull();
    for (const day of ['A', 'B', 'C', 'D'] as const) {
      expect(dayTemplateForDate(day, '2026-12-16').slots).toEqual([]);
      expect(dayTemplateForDate(day, '2026-12-17').title).toBe('Rest');
    }
    expect(dayTemplateForDate('C', '2026-12-10').focus).toBe('Build week');
    expect(sessionCompletion([], '2026-12-14')).toMatchObject({
      total: 3,
      rest: { A: false, B: false, C: true, D: false },
    });
  });

  it('prescribes the Fri 18 three-lift test and the Sat 19 backup without a weight cut', () => {
    const friday = dayTemplateForDate('D', '2026-12-18');
    expect(friday.title).toBe('3-lift 1RM');
    expect(friday.focus).toBe('1RM test');
    expect(dayTemplateForDate('A', '2026-12-18').slots.map((slot) => slot.plan_label)).toEqual(
      friday.slots.map((slot) => slot.plan_label),
    );
    const [squat, bench, deadlift] = friday.slots;
    expect(squat?.sets.filter((set) => set.warmup).map((set) => [set.weight_kg, set.reps])).toEqual([
      [20, 5],
      [30, 4],
      [40, 3],
      [50, 2],
      [55, 1],
    ]);
    expect(squat?.sets.filter((set) => !set.warmup).map((set) => [set.weight_kg, set.weight_label ?? null])).toEqual([
      [60, null],
      [65, '65–67.5'],
      [70, '70–72.5'],
    ]);
    expect(squat?.note).toMatch(/plate depth/i);
    expect(squat?.sets.filter((set) => !set.warmup).every((set) => set.reps === 1 && set.rest_sec === 180)).toBe(true);

    expect(bench?.exercise_id).toBe('bench_paused');
    expect(bench?.sets.filter((set) => set.warmup).map((set) => [set.weight_kg, set.reps])).toEqual([
      [20, 8],
      [30, 5],
      [40, 3],
      [45, 1],
      [47.5, 1],
    ]);
    expect(bench?.plan_label).toBe('52.5 / 55–57.5 / 57.5–60 kg');
    expect(bench?.note).toMatch(/safety pins/i);
    expect(bench?.note).toMatch(/wider grip/i);

    expect(deadlift?.sets.filter((set) => set.warmup).map((set) => [set.weight_kg, set.reps])).toEqual([
      [20, 5],
      [40, 3],
      [50, 2],
      [60, 1],
      [65, 1],
    ]);
    expect(deadlift?.sets.filter((set) => !set.warmup).map((set) => set.weight_label ?? String(set.weight_kg))).toEqual([
      '70',
      '75–77.5',
      '80–85',
    ]);
    expect(deadlift?.note).toMatch(/Attempt 3 only if Attempt 2 stays neutral and pain-free/);

    const draft = createDraftSession('D', '2026-12-18');
    expect(draft.counts_toward_tm).toBeUndefined();
    expect(draft.lifts[0]?.keep_warmups).toBe(true);
    expect(draft.lifts[2]?.sets.filter((set) => set.warmup).map((set) => set.weight_kg)).toEqual([20, 40, 50, 60, 65]);
    expect(draft.lifts[1]?.sets.filter((set) => !set.warmup).every((set) => set.rpe == null)).toBe(true);
    const reloaded = refreshDraftWarmups(draft.lifts);
    expect(reloaded[0]?.sets.filter((set) => set.warmup).map((set) => set.weight_kg)).toEqual([20, 30, 40, 50, 55]);

    const saturday = dayTemplateForDate('A', '2026-12-19');
    expect(saturday.title).toBe('3-lift 1RM · backup');
    expect(saturday.focus).toBe('1RM test backup');
    expect(saturday.slots.map((slot) => slot.plan_label)).toEqual(friday.slots.map((slot) => slot.plan_label));
    expect(calendarTemplateDay('2026-12-19')).toBe('rest');
    expect(defaultTemplateDayForDate('2026-12-18')).toBe('D');
    expect(testWeekRole('2026-12-18')).toBeNull();
    expect(testWeekRole('2026-12-19')).toBeNull();
    expect(dayTemplateForDate('A', '2026-11-20').focus).toMatch(/mid-December/);
    expect(dayTemplateForDate('D', '2026-12-04').focus).toBe('Build week');
    expect(TAPER_NO_CUT).toMatch(/No weight cut/);
    expect(TAPER_STOP_RULE).toMatch(/2\/10/);
  });

  it('does not rewrite an earlier logged session when the taper template is built', () => {
    const logged = createDraftSession('A', '2026-12-07');
    logged.status = 'complete';
    const snapshot = JSON.stringify(logged);
    dayTemplateForDate('A', '2026-12-14', { logs: [logged], hold: true });
    createDraftSession('D', '2026-12-18', [logged]);
    expect(JSON.stringify(logged)).toBe(snapshot);
    expect(logged.date).toBe('2026-12-07');
    expect(logged.lifts[0]?.sets.filter((set) => !set.warmup)[0]?.weight_kg).toBe(52.5);
  });

  it('lists the taper week on the plan and the day targets', () => {
    const weeks = dashboardTimeline('2026-12-11');
    const taper = weeks.find((week) => week.id === 'Taper');
    expect(taper?.title).toBe('14–18 Dec');
    expect(taper?.badge).toBe('Taper');
    expect(taper?.lines.join(' ')).toMatch(/Mon 14 Dec/);
    expect(taper?.lines.join(' ')).toMatch(/52\.5 × 2 × 3/);
    expect(taper?.lines.join(' ')).toMatch(/Fri 18 Dec/);
    expect(taper?.lines.join(' ')).toMatch(/65–67\.5/);
    expect(taper?.lines.join(' ')).toMatch(/80–85/);
    expect(taper?.lines.join(' ')).toMatch(/Sat 19 Dec backup/);
    expect(taper?.note).toMatch(/No weight cut/);
    expect(taper?.note).toMatch(/2\/10/);
    expect(weeks.map((week) => week.id)).toContain('Test');
    expect(weeks.at(-1)?.id).toBe('Next');

    const days = thisWeekTargets('2026-12-14');
    expect(days.map((day) => day.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
    expect(days[0]?.lines.map((line) => line.load).join(' ')).toMatch(/52\.5 kg · 2 × 3/);
    expect(days[0]?.lines.map((line) => line.load).join(' ')).toMatch(/45 kg × 1 then 42\.5 kg × 2 × 2/);
    expect(days[0]?.note).toMatch(/RPE 6/);
    expect(days[1]?.lines.map((line) => line.name)).toEqual(['Conventional deadlift', 'Paused bench']);
    expect(days[2]?.heading).toMatch(/rest/);
    expect(days[3]?.lines).toEqual([]);
    expect(days[4]?.lines.map((line) => line.load)).toEqual([
      '60 / 65–67.5 / 70–72.5 kg',
      '52.5 / 55–57.5 / 57.5–60 kg',
      '70 / 75–77.5 / 80–85 kg',
    ]);
    expect(days[4]?.note).toMatch(/3–5 min/);
    expect(days[4]?.note).toMatch(/No weight cut/);
    expect(days.some((day) => day.date === '2026-12-19')).toBe(false);
    expect(thisWeekTargets('2026-12-07').some((day) => day.date === '2026-12-14')).toBe(false);
  });
});
