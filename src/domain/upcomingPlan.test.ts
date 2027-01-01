import { describe, expect, it } from 'vitest';
import { OS_DEMO_SESSIONS } from '../os/demoFixture';
import {
  isProgrammedDate,
  programWindows,
  upcomingAgenda,
  upcomingLine,
} from './upcomingPlan';

describe('upcoming agenda', () => {
  it('lists Bridge Day 2 with planned loads and marks a logged day done', () => {
    const days = upcomingAgenda('2026-12-29', OS_DEMO_SESSIONS, 14);
    const today = days.find((day) => day.date === '2026-12-29');
    expect(today?.isToday).toBe(true);
    expect(today?.title).toBe('Bridge Day 2');
    expect(today?.canPreview).toBe(true);
    expect(upcomingLine(today!)).toMatch(/Tue 29 Dec · Bridge Day 2/);
    expect(upcomingLine(today!)).toMatch(/Dead-stop deadlift/);
    expect(upcomingLine(today!)).toMatch(/65 kg/);
    expect(upcomingLine(today!)).toMatch(/2×5/);
    expect(upcomingLine(today!)).not.toMatch(/3 × 8 3×8/);
    expect(upcomingLine(today!)).toMatch(/RPE ~6/);

    const logged = upcomingAgenda('2026-12-28', OS_DEMO_SESSIONS, 1)[0];
    expect(logged?.done).toBe(true);
    expect(logged?.title).toBe('Bridge Day 1');
  });

  it('shows rest days compactly and Block 1 sessions from 4 Jan', () => {
    const days = upcomingAgenda('2026-12-29', [], 14);
    expect(days.find((day) => day.date === '2026-12-30')).toMatchObject({
      kind: 'rest',
      title: 'Rest',
      canPreview: false,
    });
    const blockStart = days.find((day) => day.date === '2027-01-04');
    expect(blockStart?.kind).toBe('train');
    expect(blockStart?.title).toBe('Block 1 · Squat');
    expect(blockStart?.lines.some((line) => line.name === 'Back squat')).toBe(true);
    expect(days.find((day) => day.date === '2027-01-05')?.title).toBe('Block 1 · Bench groove');
  });

  it('picks up a future program window automatically when one is added to the calendar data', () => {
    const windows = [...programWindows(), { start: '2027-01-04', end: '2027-01-10' }];
    expect(isProgrammedDate('2027-01-04', windows)).toBe(true);
    const days = upcomingAgenda('2027-01-04', [], 2, windows, []);
    expect(days[0]?.kind).toBe('train');
    expect(days[0]?.lines.length).toBeGreaterThan(0);
    expect(days[0]?.canPreview).toBe(true);
  });
});
