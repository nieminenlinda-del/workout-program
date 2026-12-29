export interface HealthSnapshotDay {
  date: string;
  restingHr: number | null;
  hrvMs: number | null;
  steps: number | null;
  activeKcal: number | null;
  exerciseMin: number | null;
  distanceKm: number | null;
  sleepMin: number | null;
  sleepAwakeMin: number | null;
  weightKg: number | null;
  vo2max: number | null;
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}

export interface HealthSnapshotWorkout {
  start: string;
  end: string;
  type: string;
  durationMin: number;
  kcal: number | null;
  avgHr: number | null;
  source: string | null;
}

export interface HealthSnapshotPlaintext {
  generatedAt: string;
  timeZone: string;
  from: string;
  to: string;
  days: HealthSnapshotDay[];
  workouts: HealthSnapshotWorkout[];
}

export interface EncryptedHealthSnapshot {
  v: 1;
  kdf: 'PBKDF2-SHA256';
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function asNumberOrNull(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asDate(value: unknown): string | null {
  const text = asString(value);
  return text && DATE_RE.test(text) ? text : null;
}

export function isEncryptedHealthSnapshot(value: unknown): value is EncryptedHealthSnapshot {
  const row = asRecord(value);
  if (!row) return false;
  return (
    row.v === 1 &&
    row.kdf === 'PBKDF2-SHA256' &&
    typeof row.iter === 'number' &&
    Number.isFinite(row.iter) &&
    row.iter >= 100000 &&
    typeof row.salt === 'string' &&
    row.salt.length > 0 &&
    typeof row.iv === 'string' &&
    row.iv.length > 0 &&
    typeof row.ct === 'string' &&
    row.ct.length > 0
  );
}

function parseDay(value: unknown): HealthSnapshotDay | null {
  const row = asRecord(value);
  if (!row) return null;
  const date = asDate(row.date);
  if (!date) return null;
  return {
    date,
    restingHr: asNumberOrNull(row.restingHr),
    hrvMs: asNumberOrNull(row.hrvMs),
    steps: asNumberOrNull(row.steps),
    activeKcal: asNumberOrNull(row.activeKcal),
    exerciseMin: asNumberOrNull(row.exerciseMin),
    distanceKm: asNumberOrNull(row.distanceKm),
    sleepMin: asNumberOrNull(row.sleepMin),
    sleepAwakeMin: asNumberOrNull(row.sleepAwakeMin),
    weightKg: asNumberOrNull(row.weightKg),
    vo2max: asNumberOrNull(row.vo2max),
    kcal: asNumberOrNull(row.kcal),
    proteinG: asNumberOrNull(row.proteinG),
    carbsG: asNumberOrNull(row.carbsG),
    fatG: asNumberOrNull(row.fatG),
  };
}

function parseWorkout(value: unknown): HealthSnapshotWorkout | null {
  const row = asRecord(value);
  if (!row) return null;
  const start = asString(row.start);
  const end = asString(row.end);
  if (!start || !end) return null;
  const duration = asNumberOrNull(row.durationMin);
  return {
    start,
    end,
    type: asString(row.type) ?? 'Workout',
    durationMin: duration ?? 0,
    kcal: asNumberOrNull(row.kcal),
    avgHr: asNumberOrNull(row.avgHr),
    source: asString(row.source),
  };
}

/** Runtime guard. Missing fields become null / empty arrays. */
export function parseHealthSnapshotPlaintext(value: unknown): HealthSnapshotPlaintext | null {
  const row = asRecord(value);
  if (!row) return null;
  const generatedAt = asString(row.generatedAt);
  if (!generatedAt || Number.isNaN(Date.parse(generatedAt))) return null;
  const days = Array.isArray(row.days) ? row.days.map(parseDay).filter((day): day is HealthSnapshotDay => day != null) : [];
  const workouts = Array.isArray(row.workouts)
    ? row.workouts.map(parseWorkout).filter((workout): workout is HealthSnapshotWorkout => workout != null)
    : [];
  const dates = days.map((day) => day.date).sort();
  return {
    generatedAt,
    timeZone: asString(row.timeZone) ?? 'Europe/Helsinki',
    from: asDate(row.from) ?? dates[0] ?? '',
    to: asDate(row.to) ?? dates.at(-1) ?? '',
    days,
    workouts,
  };
}

export function parseHealthSnapshotJson(text: string): HealthSnapshotPlaintext | null {
  try {
    return parseHealthSnapshotPlaintext(JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}
