import { describe, expect, it } from 'vitest';
import { createDraftSession } from './sessionFactory';
import { dayTemplateForDate } from './programWeek';
import { refreshDraftWarmups } from './warmupLadder';

describe('30 Nov build week', () => {
  it('prescribes Mon 30 Day A and leaves a later Monday alone', () => {
    const monday = dayTemplateForDate('A', '2026-11-30');
    const squat = monday.slots[0];
    expect(monday.focus).toBe('Build week');
    expect(monday.slots.map((slot) => slot.displayName)).toEqual([
      'Low-bar squat',
      'Paused squat (2 s pause)',
      'Bench press',
      'Ab rollout from knees',
    ]);
    expect(squat?.sets.filter((set) => set.warmup).map((set) => [set.weight_kg, set.reps])).toEqual([
      [20, 5],
      [25, 5],
      [35, 3],
      [45, 2],
    ]);
    expect(squat?.sets.filter((set) => !set.warmup).map((set) => [set.weight_kg, set.reps])).toEqual([
      [55, 5],
      [55, 5],
      [55, 5],
    ]);
    expect(squat?.note).toMatch(/knee sleeves/i);
    expect(squat?.note).toMatch(/belt/i);
    expect(monday.slots[1]?.sets.map((set) => set.weight_kg)).toEqual([45, 45]);
    expect(monday.slots[2]?.sets).toHaveLength(3);
    expect(monday.slots[2]?.sets[0]?.weight_kg).toBe(45);
    expect(monday.slots[3]?.plan_label).toBe('3 × 8–10');

    const later = dayTemplateForDate('A', '2026-12-14');
    expect(later.focus).not.toBe('Build week');
    expect(later.slots[0]?.exercise_id).toBe('squat_low_bar');
    expect(dayTemplateForDate('B', '2026-11-30').focus).not.toBe('Build week');
  });

  it('prescribes Tue, Thu, and Fri and keeps the warm-ups when the draft reloads', () => {
    const tuesday = dayTemplateForDate('B', '2026-12-01');
    expect(tuesday.slots.map((slot) => [slot.displayName, slot.sets[0]?.weight_kg, slot.sets.length])).toEqual([
      ['Bench press', 47.5, 3],
      ['Paused bench (2 s pause)', 40, 3],
      ['Pin press', 45, 3],
    ]);
    expect(tuesday.slots[2]?.note).toMatch(/notch/i);

    const thursday = dayTemplateForDate('C', '2026-12-03');
    const deadlift = thursday.slots[0];
    expect(deadlift?.sets.filter((set) => set.warmup).map((set) => set.weight_kg)).toEqual([20, 40, 50, 60]);
    expect(deadlift?.sets.filter((set) => !set.warmup).every((set) => set.weight_kg === 62.5 && set.reps === 5)).toBe(
      true,
    );
    expect(thursday.slots.map((slot) => slot.displayName)).toEqual([
      'Conventional deadlift',
      'Hip thrust',
      'RDL',
      'Side plank',
    ]);
    expect(thursday.slots[1]?.sets[0]).toMatchObject({ weight_kg: 45, reps: 12 });
    expect(thursday.slots[2]?.sets[0]).toMatchObject({ weight_kg: 40, reps: 8 });
    expect(thursday.slots[3]?.sets.every((set) => set.reps === 20 && set.weight_kg === 0)).toBe(true);

    const friday = dayTemplateForDate('D', '2026-12-04');
    expect(friday.slots[0]?.sets).toHaveLength(5);
    expect(friday.slots[0]?.sets[0]).toMatchObject({ weight_kg: 37.5, reps: 8 });
    expect(friday.slots[1]?.sets[0]).toMatchObject({ weight_kg: 30, reps: 6 });
    expect(friday.slots[2]?.plan_label).toBe('3 × 6–8');
    expect(friday.slots[3]?.optional).toBe(true);
    expect(friday.slots[3]?.sets).toHaveLength(2);
    expect(friday.slots[3]?.sets[0]?.weight_kg).toBe(8);
    expect(friday.slots[4]?.optional).toBe(true);
    expect(friday.slots[4]?.sets.every((set) => set.open_load)).toBe(true);
    expect(dayTemplateForDate('D', '2026-12-18').focus).not.toBe('Build week');

    const draft = createDraftSession('A', '2026-11-30');
    const squat = draft.lifts[0];
    expect(squat?.keep_warmups).toBe(true);
    const reloaded = refreshDraftWarmups(draft.lifts);
    expect(reloaded[0]?.sets.filter((set) => set.warmup).map((set) => set.weight_kg)).toEqual([20, 25, 35, 45]);
  });

  it('prescribes 7–11 Dec and leaves the 30 Nov loads and the taper week alone', () => {
    const monday = dayTemplateForDate('A', '2026-12-07');
    const squat = monday.slots[0];
    expect(squat?.sets.filter((set) => !set.warmup).every((set) => set.weight_kg === 52.5 && set.reps === 5)).toBe(
      true,
    );
    expect(squat?.sets.filter((set) => set.warmup).map((set) => set.weight_kg)).toEqual([20, 25, 35, 45]);
    expect(squat?.note).toMatch(/narrower stance/i);
    expect(squat?.note).toMatch(/knee sleeves/i);
    expect(monday.slots[1]?.sets.map((set) => [set.weight_kg, set.reps])).toEqual([
      [45, 3],
      [45, 3],
    ]);
    expect(monday.slots[2]?.sets[0]).toMatchObject({ weight_kg: 45, reps: 4 });
    expect(monday.slots[3]?.plan_label).toBe('3 × 8–10');

    const tuesday = dayTemplateForDate('B', '2026-12-08');
    expect(tuesday.slots[0]?.sets[0]).toMatchObject({ weight_kg: 47.5, reps: 4 });
    expect(tuesday.slots[0]?.note).toMatch(/wider grip/i);
    expect(tuesday.slots[1]?.sets[0]).toMatchObject({ weight_kg: 40, reps: 3 });
    expect(tuesday.slots[2]?.sets.every((set) => set.weight_kg === 47.5 && set.reps === 3)).toBe(true);
    expect(tuesday.slots[2]?.note).toMatch(/15–20 cm/);

    const thursday = dayTemplateForDate('C', '2026-12-10');
    const deadlift = thursday.slots[0];
    expect(deadlift?.sets.filter((set) => set.warmup).map((set) => set.weight_kg)).toEqual([20, 40, 50, 60]);
    expect(deadlift?.sets.filter((set) => !set.warmup).every((set) => set.weight_kg === 65 && set.reps === 5)).toBe(
      true,
    );
    expect(deadlift?.note).toMatch(/62\.5/);
    expect(deadlift?.note).toMatch(/beltless/i);
    expect(thursday.slots[1]?.sets[0]).toMatchObject({ weight_kg: 45, reps: 12 });
    expect(thursday.slots[2]?.sets[0]).toMatchObject({ weight_kg: 40, reps: 8 });
    expect(thursday.slots[3]?.sets.every((set) => set.reps === 20)).toBe(true);

    const friday = dayTemplateForDate('D', '2026-12-11');
    expect(friday.focus).toBe('Build week');
    expect(friday.slots[0]?.sets).toHaveLength(5);
    expect(friday.slots[0]?.sets[0]).toMatchObject({ weight_kg: 37.5, reps: 8 });
    expect(dayTemplateForDate('A', '2026-12-14').focus).not.toBe('Build week');
    expect(dayTemplateForDate('A', '2026-11-30').slots[0]?.sets.filter((set) => !set.warmup)[0]?.weight_kg).toBe(55);
  });
});
