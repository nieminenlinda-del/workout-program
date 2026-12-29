import { describe, expect, it } from 'vitest';
import { decryptHealthSnapshot, SnapshotDecryptError } from './snapshotCrypto';
import { mergeHealthOs, snapshotToHealthOs } from './snapshotMerge';
import { emptyHealthOsSnapshot } from './osMetrics';
import {
  isEncryptedHealthSnapshot,
  parseHealthSnapshotPlaintext,
} from './snapshotSchema';
import { workoutHeatmap } from '../domain/workoutOs';
import { OS_DEMO_SESSIONS } from '../os/demoFixture';
import envelopeRaw from './fixtures/demo-snapshot.enc.json?raw';

const envelope = JSON.parse(envelopeRaw) as unknown;

const DEMO_PASSPHRASE = 'linda-lift-demo-passphrase';

describe('encrypted Health snapshot', () => {
  it('decrypts the demo fixture with the known demo passphrase', async () => {
    expect(isEncryptedHealthSnapshot(envelope)).toBe(true);
    const plain = await decryptHealthSnapshot(envelope, DEMO_PASSPHRASE);
    expect(plain.timeZone).toBe('Europe/Helsinki');
    expect(plain.days.some((day) => day.date === '2026-12-28' && day.hrvMs === 64)).toBe(true);
    expect(plain.workouts[0]?.avgHr).toBe(118);
  });

  it('rejects a wrong passphrase with a friendly decrypt error', async () => {
    await expect(decryptHealthSnapshot(envelope, 'not-the-passphrase')).rejects.toMatchObject({
      kind: 'passphrase',
    });
    await expect(decryptHealthSnapshot(envelope, 'not-the-passphrase')).rejects.toBeInstanceOf(
      SnapshotDecryptError,
    );
  });

  it('guards the plaintext schema and tolerates missing fields', () => {
    expect(parseHealthSnapshotPlaintext(null)).toBeNull();
    expect(parseHealthSnapshotPlaintext({ generatedAt: 'nope' })).toBeNull();
    const parsed = parseHealthSnapshotPlaintext({
      generatedAt: '2026-12-29T06:00:00+02:00',
      days: [{ date: '2026-12-29', restingHr: 56 }, { date: 'bad' }],
      workouts: [{ start: '2026-12-28T16:00:00+02:00', end: '2026-12-28T17:00:00+02:00' }],
    });
    expect(parsed?.days).toHaveLength(1);
    expect(parsed?.days[0]?.hrvMs).toBeNull();
    expect(parsed?.workouts[0]?.type).toBe('Workout');
    expect(parsed?.from).toBe('2026-12-29');
  });

  it('prefers snapshot metrics and merges Health workouts onto logged session days', async () => {
    const plain = await decryptHealthSnapshot(envelope, DEMO_PASSPHRASE);
    const merged = mergeHealthOs(snapshotToHealthOs(plain), emptyHealthOsSnapshot());
    expect(merged.hrv.find((row) => row.date === '2026-12-28')?.value).toBe(64);
    const heat = workoutHeatmap(OS_DEMO_SESSIONS, '2026-12-29', 2, new Set(['2026-12-28']));
    const day = heat.find((row) => row.date === '2026-12-28');
    expect(day?.logged).toBe(true);
    expect(day?.healthWorkout).toBe(true);
    expect(heat.filter((row) => row.date === '2026-12-28')).toHaveLength(1);
  });
});
