import { describe, expect, it } from 'vitest';
import { DAY_TEMPLATES } from '../data/templates';
import { createDraftSession } from './sessionFactory';
import { dayTemplateForDate } from './programWeek';
import { sessionCompletion, thisWeekTargets, dashboardTimeline } from './dashboard';
import { calendarTemplateDay, defaultTemplateDayForDate } from './templateDay';
import { TESTED_1RM } from '../types/phase2';
import { POST_TEST_RECOVERY_CHRISTMAS, POST_TEST_RECOVERY_EASY } from './postTestRecoveryWeek';

describe('21–27 Dec post-test recovery week', () => {
  it('prescribes Mon 21 squat, tempo paused bench, pulldowns, and bird dogs', () => {
    const monday = dayTemplateForDate('A', '2026-12-21');
    expect(monday.title).toBe('Recovery Day 1');
    expect(monday.focus).toBe('Recovery week');
    expect(monday.slots.map((slot) => slot.displayName)).toEqual([
      'Squat',
      'Tempo paused bench',
      'Pulldowns',
      'Bird dogs',
    ]);
    expect(monday.slots[0]?.sets.filter((set) => !set.warmup).map((set) => [set.weight_kg, set.reps, set.rpe_label])).toEqual([
      [52.5, 5, '5–6'],
      [52.5, 5, '5–6'],
      [52.5, 5, '5–6'],
    ]);
    expect(monday.slots[0]?.note).toMatch(/50 kg/);
    expect(monday.slots[0]?.note).toMatch(/sluggish/);
    expect(monday.slots[1]?.exercise_id).toBe('bench_paused');
    expect(monday.slots[1]?.sets.map((set) => [set.weight_kg, set.reps])).toEqual([
      [37.5, 5],
      [37.5, 5],
      [37.5, 5],
    ]);
    expect(monday.slots[1]?.note).toMatch(/3 s lowering/);
    expect(monday.slots[1]?.note).toMatch(/1 s pause/);
    expect(monday.slots[1]?.note).toMatch(/forearms vertical/);
    expect(monday.slots[2]?.plan_label).toBe('2–3 easy sets');
    expect(monday.slots[3]?.plan_label).toBe('2–3 easy sets');

    expect(dayTemplateForDate('B', '2026-12-21').focus).not.toBe('Recovery week');
    expect(dayTemplateForDate('B', '2026-12-21').title).toBe(DAY_TEMPLATES.B.title);
    expect(dayTemplateForDate('A', '2026-12-14').focus).toBe('Taper week');
    expect(dayTemplateForDate('A', '2026-12-07').focus).toBe('Build week');
  });

  it('prescribes Tue 22 RDL, a light press, and rows or face pulls', () => {
    const tuesday = dayTemplateForDate('B', '2026-12-22');
    expect(tuesday.title).toBe('Recovery Day 2');
    expect(tuesday.slots.map((slot) => slot.displayName)).toEqual([
      'RDL',
      'Light dumbbell bench or overhead press',
      'Cable rows or face pulls',
    ]);
    expect(tuesday.slots[0]?.sets.map((set) => [set.weight_kg, set.reps, set.rpe_label])).toEqual([
      [45, 8, '5–6'],
      [45, 8, '5–6'],
      [45, 8, '5–6'],
    ]);
    expect(tuesday.slots[0]?.note).toMatch(/lower back/i);
    expect(tuesday.slots[1]?.plan_label).toBe('3 × 8');
    expect(tuesday.slots[1]?.sets.every((set) => set.reps === 8 && set.rpe_label === '5–6')).toBe(true);
    expect(tuesday.slots[2]?.plan_label).toBe('2–3 easy sets');
    expect(dayTemplateForDate('A', '2026-12-22').focus).not.toBe('Recovery week');

    const draft = createDraftSession('B', '2026-12-22');
    expect(draft.counts_toward_tm).toBe(false);
    expect(draft.lifts.map((lift) => lift.exercise_id)).toEqual(['rdl', 'overhead_press', 'row_db']);
    const monday = createDraftSession('A', '2026-12-21');
    expect(monday.counts_toward_tm).toBe(false);
    expect(monday.lifts.map((lift) => lift.exercise_id)).toEqual([
      'squat_low_bar',
      'bench_paused',
      'lat_pulldown_band',
      'bird_dog',
    ]);
    expect(monday.lifts[0]?.sets.filter((set) => !set.warmup).every((set) => set.weight_kg === 52.5)).toBe(true);
  });

  it('makes Wed 23 through Sun 27 Christmas rest without rewriting earlier weeks', () => {
    for (const date of ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']) {
      expect(calendarTemplateDay(date)).toBe('rest');
      expect(defaultTemplateDayForDate(date)).toBeNull();
      for (const day of ['A', 'B', 'C', 'D'] as const) {
        expect(dayTemplateForDate(day, date).slots).toEqual([]);
        expect(dayTemplateForDate(day, date).title).toBe('Rest');
        expect(dayTemplateForDate(day, date).focus).toBe('Recovery week');
      }
    }
    expect(calendarTemplateDay('2026-12-21')).toBe('A');
    expect(calendarTemplateDay('2026-12-22')).toBe('B');
    expect(defaultTemplateDayForDate('2026-12-21')).toBe('A');
    expect(defaultTemplateDayForDate('2026-12-22')).toBe('B');
    expect(dayTemplateForDate('D', '2026-12-18').focus).toBe('1RM test');
    expect(sessionCompletion([], '2026-12-21')).toMatchObject({
      total: 2,
      rest: { A: false, B: false, C: true, D: true },
    });
  });

  it('does not rewrite an earlier logged session when the recovery template is built', () => {
    const logged = createDraftSession('A', '2026-12-14');
    logged.status = 'complete';
    const snapshot = JSON.stringify(logged);
    dayTemplateForDate('A', '2026-12-21', { logs: [logged], hold: true });
    createDraftSession('B', '2026-12-22', [logged]);
    expect(JSON.stringify(logged)).toBe(snapshot);
    expect(logged.date).toBe('2026-12-14');
    expect(logged.lifts[0]?.sets.filter((set) => !set.warmup)[0]?.weight_kg).toBe(52.5);
  });

  it('lists the recovery week on the plan, the day targets, and the 18 Dec maxes', () => {
    const weeks = dashboardTimeline('2026-12-21');
    const recovery = weeks.find((week) => week.id === 'RW');
    expect(recovery?.title).toBe('21–27 Dec');
    expect(recovery?.badge).toBe('This week');
    expect(recovery?.lines.join(' ')).toMatch(/Mon 21 Dec/);
    expect(recovery?.lines.join(' ')).toMatch(/52\.5 × 3 × 5/);
    expect(recovery?.lines.join(' ')).toMatch(/Tue 22 Dec/);
    expect(recovery?.lines.join(' ')).toMatch(/45 × 3 × 8/);
    expect(recovery?.lines.join(' ')).toMatch(/Wed 23 Dec–Sun 27 Dec/);
    expect(recovery?.note).toMatch(/RPE 5–6/);
    expect(weeks.map((week) => week.id)).toContain('Taper');
    expect(weeks.at(-1)?.id).toBe('Next');

    const days = thisWeekTargets('2026-12-21');
    expect(days.map((day) => day.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(days[0]?.lines.map((line) => line.name)).toEqual([
      'Squat',
      'Tempo paused bench',
      'Pulldowns',
      'Bird dogs',
    ]);
    expect(days[0]?.lines.map((line) => line.load).join(' ')).toMatch(/52\.5 kg · 3 × 5/);
    expect(days[0]?.lines.map((line) => line.load).join(' ')).toMatch(/37\.5 kg · 3 × 5/);
    expect(days[0]?.note).toMatch(/RPE 5–6/);
    expect(days[1]?.lines.map((line) => line.name)).toEqual([
      'RDL',
      'Light dumbbell bench or overhead press',
      'Cable rows or face pulls',
    ]);
    expect(days[1]?.lines.map((line) => line.load).join(' ')).toMatch(/45 kg · 3 × 8/);
    expect(days[2]?.heading).toMatch(/rest/);
    expect(days[2]?.note).toMatch(/Christmas rest/);
    expect(days[6]?.note).toMatch(/Christmas rest/);
    expect(thisWeekTargets('2026-12-14').some((day) => day.date === '2026-12-21')).toBe(false);

    expect(TESTED_1RM).toEqual({ squat_kg: 85, bench_kg: 57.5, deadlift_kg: 100 });
    expect(POST_TEST_RECOVERY_EASY).toMatch(/RPE 5–6/);
    expect(POST_TEST_RECOVERY_CHRISTMAS).toMatch(/Christmas rest/);
  });
});
