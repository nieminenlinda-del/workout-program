import { describe, expect, it } from 'vitest';
import { dayTemplateForDate } from './programWeek';
import { calendarTemplateDay, defaultTemplateDayForDate } from './templateDay';
import { upcomingAgenda } from './upcomingPlan';
import { dashboardTimeline, thisWeekTargets } from './dashboard';
import { createDraftSession } from './sessionFactory';
import {
  BLOCK1_MAIN_NOTE,
  POST_OP_LABEL,
  block2027WeekIndex,
} from './block2027';
import { TESTED_1RM } from '../types/phase2';

function workKg(date: string, day: 'A' | 'B' | 'C' | 'D', slot = 0): number[] {
  return dayTemplateForDate(day, date)
    .slots[slot]?.sets.filter((set) => !set.warmup)
    .map((set) => set.weight_kg) ?? [];
}

describe('2027 Block 1, pre-op taper, and post-op rest', () => {
  it('starts Block 1 on Mon 4 Jan with week 1 squat loads and the main-lift note', () => {
    expect(calendarTemplateDay('2027-01-04')).toBe('A');
    expect(defaultTemplateDayForDate('2027-01-04')).toBe('A');
    expect(block2027WeekIndex('2027-01-04')).toBe(1);
    const monday = dayTemplateForDate('A', '2027-01-04');
    expect(monday.title).toBe('Block 1 · Squat');
    expect(monday.slots.map((slot) => slot.displayName)).toEqual([
      'Back squat',
      'RDL',
      'Pulldowns or pull-ups',
      'Side plank or dead bug',
    ]);
    expect(workKg('2027-01-04', 'A')).toEqual([57.5, 57.5, 57.5, 57.5]);
    expect(monday.slots[0]?.note).toContain(BLOCK1_MAIN_NOTE);
    expect(monday.slots[0]?.note).toMatch(/plate depth/i);
    expect(dayTemplateForDate('B', '2027-01-05').slots[0]?.displayName).toBe('Tempo paused bench');
    expect(workKg('2027-01-05', 'B')).toEqual([40, 40, 40, 40]);
    expect(calendarTemplateDay('2027-01-06')).toBe('rest');
    expect(dayTemplateForDate('C', '2027-01-07').slots[0]?.displayName).toBe('Dead-stop deadlift');
    expect(workKg('2027-01-07', 'C')).toEqual([70, 70, 70]);
    expect(workKg('2027-01-08', 'D')).toEqual([37.5, 37.5, 37.5, 37.5]);
  });

  it('steps weekly main-lift loads through week 3 and holds week 4', () => {
    expect(workKg('2027-01-11', 'A')[0]).toBe(60);
    expect(workKg('2027-01-18', 'A')[0]).toBe(62.5);
    expect(workKg('2027-01-25', 'A')[0]).toBe(62.5);
    expect(workKg('2027-01-12', 'B')[0]).toBe(40);
    expect(workKg('2027-01-19', 'B')[0]).toBe(42.5);
    expect(workKg('2027-01-14', 'C')[0]).toBe(72.5);
    expect(workKg('2027-01-21', 'C')[0]).toBe(75);
    expect(workKg('2027-01-28', 'C')[0]).toBe(75);
    expect(workKg('2027-01-15', 'D')[0]).toBe(40);
    expect(workKg('2027-01-22', 'D')[0]).toBe(40);
    expect(workKg('2027-01-29', 'D')[0]).toBe(42.5);
    expect(block2027WeekIndex('2027-01-18')).toBe(3);
  });

  it('prescribes the pre-op taper and schedules nothing from 7 Feb', () => {
    expect(dayTemplateForDate('A', '2027-02-01').slots.map((slot) => slot.displayName)).toEqual([
      'Goblet squat or leg press',
      'DB bench',
      'Cable row',
    ]);
    expect(calendarTemplateDay('2027-02-02')).toBe('rest');
    expect(calendarTemplateDay('2027-02-03')).toBe('C');
    expect(dayTemplateForDate('C', '2027-02-03').slots[0]?.displayName).toBe('Light DB RDL');
    expect(calendarTemplateDay('2027-02-05')).toBe('D');
    expect(dayTemplateForDate('D', '2027-02-05').slots[0]?.note).toMatch(/last lift before surgery/i);
    expect(calendarTemplateDay('2027-02-06')).toBe('rest');

    for (const date of ['2027-02-07', '2027-02-08', '2027-02-09', '2027-02-12', '2027-03-01']) {
      expect(calendarTemplateDay(date)).toBe('rest');
      expect(defaultTemplateDayForDate(date)).toBeNull();
      for (const day of ['A', 'B', 'C', 'D'] as const) {
        expect(dayTemplateForDate(day, date).slots).toEqual([]);
        expect(dayTemplateForDate(day, date).title).toBe(POST_OP_LABEL);
      }
    }

    const upcoming = upcomingAgenda('2027-02-07', [], 10);
    expect(upcoming.every((day) => day.kind !== 'train' && day.lines.length === 0)).toBe(true);
    expect(upcoming[0]?.title).toMatch(/Pre-op rest \/ post-op recovery/);
    expect(upcoming[0]?.title).toMatch(/Walking only/);
  });

  it('lists Block 1 on the program view and keeps the 18 Dec maxes', () => {
    const weeks = dashboardTimeline('2027-01-04');
    expect(weeks.find((week) => week.id === 'Y1')?.badge).toBe('This week');
    expect(weeks.find((week) => week.id === 'Y3')?.lines.join(' ')).toMatch(/62\.5/);
    expect(thisWeekTargets('2027-01-04')[0]?.lines[0]?.name).toBe('Back squat');
    expect(TESTED_1RM).toEqual({ squat_kg: 85, bench_kg: 57.5, deadlift_kg: 100 });
  });

  it('does not rewrite an earlier logged session when Block 1 templates are built', () => {
    const logged = createDraftSession('A', '2026-12-28');
    const snapshot = JSON.stringify(logged);
    dayTemplateForDate('A', '2027-01-04', { logs: [logged], hold: true });
    createDraftSession('A', '2027-01-04', [logged]);
    expect(JSON.stringify(logged)).toBe(snapshot);
  });
});
