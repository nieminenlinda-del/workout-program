import { describe, expect, it } from 'vitest';
import { DAY_TEMPLATES } from '../data/templates';
import { createDraftSession } from './sessionFactory';
import { dayTemplateForDate } from './programWeek';
import { sessionCompletion, thisWeekTargets, dashboardTimeline } from './dashboard';
import { calendarTemplateDay, defaultTemplateDayForDate } from './templateDay';
import { TESTED_1RM } from '../types/phase2';
import { BAR_KG_PREF_KEY } from './equipment';
import { TIMER_VOICE_PREF_KEY } from './timerVoice';
import { HOLIDAY_BRIDGE_EASY, HOLIDAY_BRIDGE_REST } from './holidayBridgeWeek';
import { APP_BUILD_LABEL, PWA_CACHE_ID } from '../pwaCache';

describe('28 Dec 2026–3 Jan 2027 Holiday Bridge Week', () => {
  it('prescribes Mon 28 squat, tempo paused bench, pulldowns, and bird dogs', () => {
    const monday = dayTemplateForDate('A', '2026-12-28');
    expect(monday.title).toBe('Bridge Day 1');
    expect(monday.focus).toBe('Holiday Bridge Week');
    expect(monday.slots.map((slot) => slot.displayName)).toEqual([
      'Squat',
      'Tempo paused bench',
      'Pulldowns',
      'Bird dogs',
    ]);
    expect(monday.slots[0]?.sets.filter((set) => !set.warmup).map((set) => [set.weight_kg, set.reps, set.rpe_label])).toEqual([
      [55, 5, '~6'],
      [55, 5, '~6'],
      [55, 5, '~6'],
    ]);
    expect(monday.slots[0]?.note).toMatch(/smooth technique/i);
    expect(monday.slots[0]?.note).toMatch(/plate depth cue/i);
    expect(monday.slots[1]?.exercise_id).toBe('bench_paused');
    expect(monday.slots[1]?.sets.map((set) => [set.weight_kg, set.reps])).toEqual([
      [37.5, 5],
      [37.5, 5],
      [37.5, 5],
    ]);
    expect(monday.slots[1]?.note).toMatch(/37\.5–40 kg/);
    expect(monday.slots[1]?.note).toMatch(/3 s lowering/);
    expect(monday.slots[1]?.note).toMatch(/1 s pause/);
    expect(monday.slots[1]?.note).toMatch(/forearms vertical/);
    expect(monday.slots[2]?.plan_label).toBe('2–3 easy sets');
    expect(monday.slots[2]?.note).toMatch(/RPE 6/);
    expect(monday.slots[3]?.plan_label).toBe('2–3 easy sets');

    expect(dayTemplateForDate('B', '2026-12-28').focus).not.toBe('Holiday Bridge Week');
    expect(dayTemplateForDate('B', '2026-12-28').title).toBe(DAY_TEMPLATES.B.title);
    expect(dayTemplateForDate('A', '2026-12-21').focus).toBe('Recovery week');
    expect(dayTemplateForDate('A', '2026-12-14').focus).toBe('Taper week');
  });

  it('prescribes Tue 29 dead-stop deadlift, a light press, and rows or face pulls', () => {
    const tuesday = dayTemplateForDate('B', '2026-12-29');
    expect(tuesday.title).toBe('Bridge Day 2');
    expect(tuesday.slots.map((slot) => slot.displayName)).toEqual([
      'Dead-stop deadlift',
      'Light dumbbell bench or overhead press',
      'Cable rows or face pulls',
    ]);
    expect(tuesday.slots[0]?.sets.filter((set) => !set.warmup).map((set) => [set.weight_kg, set.reps, set.rpe_label])).toEqual([
      [65, 5, '~6'],
      [65, 5, '~6'],
    ]);
    expect(tuesday.slots[0]?.note).toMatch(/neutral back/i);
    expect(tuesday.slots[0]?.note).toMatch(/RDL 45–50 kg 3×8/);
    expect(tuesday.slots[0]?.alternatives).toContain('rdl');
    expect(tuesday.slots[1]?.plan_label).toBe('3 × 8');
    expect(tuesday.slots[1]?.sets.every((set) => set.reps === 8 && set.rpe_label === '~6')).toBe(true);
    expect(tuesday.slots[1]?.note).toMatch(/RPE 6/);
    expect(tuesday.slots[2]?.plan_label).toBe('2–3 easy sets');
    expect(dayTemplateForDate('A', '2026-12-29').focus).not.toBe('Holiday Bridge Week');

    const draft = createDraftSession('B', '2026-12-29');
    expect(draft.counts_toward_tm).toBe(false);
    expect(draft.lifts.map((lift) => lift.exercise_id)).toEqual([
      'deadlift_conventional',
      'overhead_press',
      'row_db',
    ]);
    const monday = createDraftSession('A', '2026-12-28');
    expect(monday.counts_toward_tm).toBe(false);
    expect(monday.lifts.map((lift) => lift.exercise_id)).toEqual([
      'squat_low_bar',
      'bench_paused',
      'lat_pulldown_band',
      'bird_dog',
    ]);
    expect(monday.lifts[0]?.sets.filter((set) => !set.warmup).every((set) => set.weight_kg === 55)).toBe(true);
  });

  it('makes Wed 30 Dec through Sun 3 Jan rest before Block 1 starts', () => {
    for (const date of ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']) {
      expect(calendarTemplateDay(date)).toBe('rest');
      expect(defaultTemplateDayForDate(date)).toBeNull();
      for (const day of ['A', 'B', 'C', 'D'] as const) {
        expect(dayTemplateForDate(day, date).slots).toEqual([]);
        expect(dayTemplateForDate(day, date).title).toBe('Rest');
        expect(dayTemplateForDate(day, date).focus).toBe('Holiday Bridge Week');
      }
    }
    expect(calendarTemplateDay('2026-12-28')).toBe('A');
    expect(calendarTemplateDay('2026-12-29')).toBe('B');
    expect(defaultTemplateDayForDate('2026-12-28')).toBe('A');
    expect(defaultTemplateDayForDate('2026-12-29')).toBe('B');
    expect(dayTemplateForDate('A', '2026-12-21').focus).toBe('Recovery week');
    expect(dayTemplateForDate('D', '2026-12-18').focus).toBe('1RM test');
    expect(dayTemplateForDate('A', '2027-01-04').focus).toBe('Block 1 · Build');
    expect(calendarTemplateDay('2027-01-04')).toBe('A');
    expect(sessionCompletion([], '2026-12-28')).toMatchObject({
      total: 2,
      rest: { A: false, B: false, C: true, D: true },
    });
  });

  it('does not rewrite an earlier logged session or storage keys when the bridge template is built', () => {
    const logged = createDraftSession('A', '2026-12-21');
    logged.status = 'complete';
    const snapshot = JSON.stringify(logged);
    const keysBefore = {
      bar: localStorage.getItem(BAR_KG_PREF_KEY),
      voice: localStorage.getItem(TIMER_VOICE_PREF_KEY),
    };
    localStorage.setItem(BAR_KG_PREF_KEY, '20');
    localStorage.setItem(TIMER_VOICE_PREF_KEY, '1');
    dayTemplateForDate('A', '2026-12-28', { logs: [logged], hold: true });
    createDraftSession('B', '2026-12-29', [logged]);
    expect(JSON.stringify(logged)).toBe(snapshot);
    expect(logged.date).toBe('2026-12-21');
    expect(logged.lifts[0]?.sets.filter((set) => !set.warmup)[0]?.weight_kg).toBe(52.5);
    expect(localStorage.getItem(BAR_KG_PREF_KEY)).toBe('20');
    expect(localStorage.getItem(TIMER_VOICE_PREF_KEY)).toBe('1');
    if (keysBefore.bar == null) localStorage.removeItem(BAR_KG_PREF_KEY);
    else localStorage.setItem(BAR_KG_PREF_KEY, keysBefore.bar);
    if (keysBefore.voice == null) localStorage.removeItem(TIMER_VOICE_PREF_KEY);
    else localStorage.setItem(TIMER_VOICE_PREF_KEY, keysBefore.voice);
  });

  it('lists Holiday Bridge Week on the plan, the day targets, and the 18 Dec maxes', () => {
    const weeks = dashboardTimeline('2026-12-28');
    const bridge = weeks.find((week) => week.id === 'BW');
    expect(bridge?.title).toBe('28 Dec–3 Jan');
    expect(bridge?.badge).toBe('This week');
    expect(bridge?.lines.join(' ')).toMatch(/Mon 28 Dec/);
    expect(bridge?.lines.join(' ')).toMatch(/55 × 3 × 5/);
    expect(bridge?.lines.join(' ')).toMatch(/Tue 29 Dec/);
    expect(bridge?.lines.join(' ')).toMatch(/65 × 2 × 5/);
    expect(bridge?.lines.join(' ')).toMatch(/Wed 30 Dec–Sun 3 Jan/);
    expect(bridge?.note).toMatch(/RPE 6/);
    expect(bridge?.note).toMatch(/Block 1 starts/);
    expect(weeks.map((week) => week.id)).toContain('RW');
    expect(weeks.find((week) => week.id === 'RW')?.badge).toBe('Recovery');
    expect(weeks.at(-1)?.id).toBe('Next');

    const days = thisWeekTargets('2026-12-28');
    expect(days.map((day) => day.date)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(days[0]?.lines.map((line) => line.name)).toEqual([
      'Squat',
      'Tempo paused bench',
      'Pulldowns',
      'Bird dogs',
    ]);
    expect(days[0]?.lines.map((line) => line.load).join(' ')).toMatch(/55 kg · 3 × 5/);
    expect(days[0]?.lines.map((line) => line.load).join(' ')).toMatch(/37\.5 kg · 3 × 5/);
    expect(days[0]?.note).toMatch(/RPE 6/);
    expect(days[1]?.lines.map((line) => line.name)).toEqual([
      'Dead-stop deadlift',
      'Light dumbbell bench or overhead press',
      'Cable rows or face pulls',
    ]);
    expect(days[1]?.lines.map((line) => line.load).join(' ')).toMatch(/65 kg · 2 × 5/);
    expect(days[2]?.heading).toMatch(/rest/);
    expect(days[2]?.note).toMatch(/Holiday rest/);
    expect(days[6]?.note).toMatch(/Holiday rest/);
    expect(thisWeekTargets('2026-12-21').some((day) => day.date === '2026-12-28')).toBe(false);

    expect(TESTED_1RM).toEqual({ squat_kg: 85, bench_kg: 57.5, deadlift_kg: 100 });
    expect(HOLIDAY_BRIDGE_EASY).toMatch(/RPE 6/);
    expect(HOLIDAY_BRIDGE_REST).toMatch(/Holiday rest/);
    expect(APP_BUILD_LABEL).toBe('Build v20 · 1 Jan');
    expect(PWA_CACHE_ID).toBe('linda-lift-v20');
  });
});
