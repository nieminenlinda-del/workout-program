import { SAMPLE_TYPE, SHORTCUT_SCHEMA, SHORTCUT_SCHEMA_VERSION } from '../constants';
import { endOfHelsinkiDayIso, startOfHelsinkiDayIso } from '../dates';
import { buildSample } from '../dedupe';
import { roundKcal, toKcal } from '../rollup';
import type { DailyActiveEnergy, HealthSample } from '../types';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ParsedShortcutFile {
  exportedAt?: string;
  timezone?: string;
  source?: string;
  days: DailyActiveEnergy[];
  /** Optional OS metrics from a newer Shortcut. Empty when the file only has active energy. */
  samples: HealthSample[];
}

export function looksLikeShortcutJsonFile(file: File): boolean {
  const name = file.name.toLowerCase();
  if (name.endsWith('.json')) return true;
  const type = file.type.toLowerCase();
  return type.includes('json');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function uniqueSources(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function kcalFromSummary(summary: unknown): number | undefined {
  const record = asRecord(summary);
  if (!record) return undefined;
  const burned = finiteNumber(record.activeEnergyBurned);
  if (burned === undefined) return undefined;
  const unit = typeof record.unit === 'string' && record.unit.trim() ? record.unit : 'kcal';
  return roundKcal(toKcal(burned, unit));
}

function sourcesForDay(day: Record<string, unknown>, usedSummary: boolean): string[] {
  const raw = Array.isArray(day.sources)
    ? uniqueSources(day.sources.filter((item): item is string => typeof item === 'string'))
    : [];
  if (usedSummary && !raw.includes('ActivitySummary')) raw.unshift('ActivitySummary');
  if (raw.length > 0) return raw;
  return usedSummary ? ['ActivitySummary'] : ['iOS Shortcuts'];
}

function shortcutSample(
  type: string,
  date: string,
  value: number,
  unit: string,
): HealthSample {
  return buildSample({
    type,
    sourceName: 'iOS Shortcuts',
    unit,
    value,
    startDate: startOfHelsinkiDayIso(date),
    endDate: endOfHelsinkiDayIso(date),
    day: date,
  });
}

function extraSamplesForDay(item: unknown): HealthSample[] {
  const day = asRecord(item);
  if (!day || typeof day.date !== 'string' || !DATE_RE.test(day.date)) return [];
  const out: HealthSample[] = [];
  const resting = finiteNumber(day.resting_hr);
  if (resting !== undefined) out.push(shortcutSample(SAMPLE_TYPE.RestingHeartRate, day.date, resting, 'count/min'));
  const hrv = finiteNumber(day.hrv_ms);
  if (hrv !== undefined) out.push(shortcutSample(SAMPLE_TYPE.HeartRateVariability, day.date, hrv, 'ms'));
  const sleepHours = finiteNumber(day.sleep_hours);
  if (sleepHours !== undefined) {
    out.push(shortcutSample(SAMPLE_TYPE.SleepAnalysis, day.date, Math.round(sleepHours * 60 * 10) / 10, 'min'));
  }
  const steps = finiteNumber(day.steps);
  if (steps !== undefined) out.push(shortcutSample(SAMPLE_TYPE.StepCount, day.date, steps, 'count'));
  const weight = finiteNumber(day.weight_kg);
  if (weight !== undefined) out.push(shortcutSample(SAMPLE_TYPE.BodyMass, day.date, weight, 'kg'));
  const kcal = finiteNumber(day.dietary_kcal);
  if (kcal !== undefined) {
    out.push(shortcutSample(SAMPLE_TYPE.DietaryEnergyConsumed, day.date, kcal, 'kcal'));
  }
  const protein = finiteNumber(day.protein_g);
  if (protein !== undefined) out.push(shortcutSample(SAMPLE_TYPE.DietaryProtein, day.date, protein, 'g'));
  return out;
}

function dayToDaily(item: unknown): DailyActiveEnergy | null {
  const day = asRecord(item);
  if (!day) return null;
  if (typeof day.date !== 'string' || !DATE_RE.test(day.date)) return null;

  const fromSummary = kcalFromSummary(day.activity_summary);
  const usedSummary = fromSummary !== undefined;
  const fromField = finiteNumber(day.active_kcal);
  const kcal = fromSummary ?? (fromField !== undefined ? roundKcal(fromField) : undefined);
  if (kcal === undefined) return null;

  return {
    date: day.date,
    active_kcal: kcal,
    sources: sourcesForDay(day, usedSummary),
  };
}

function exportedAtIso(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

export function parseShortcutPayload(raw: unknown): ParsedShortcutFile {
  const obj = asRecord(raw);
  if (!obj) {
    throw new Error('Shortcuts file must be a JSON object.');
  }
  if (obj.schema !== SHORTCUT_SCHEMA) {
    throw new Error(`Unknown Health JSON schema (expected ${SHORTCUT_SCHEMA}).`);
  }
  if (obj.schema_version !== SHORTCUT_SCHEMA_VERSION) {
    throw new Error(`Unsupported Shortcuts schema_version (expected ${SHORTCUT_SCHEMA_VERSION}).`);
  }
  if (!Array.isArray(obj.days)) {
    throw new Error('Shortcuts file is missing a days array.');
  }

  const rows: DailyActiveEnergy[] = [];
  const samples: HealthSample[] = [];
  for (const item of obj.days) {
    const row = dayToDaily(item);
    if (row) rows.push(row);
    samples.push(...extraSamplesForDay(item));
  }
  if (rows.length === 0 && samples.length === 0) {
    throw new Error('No usable days in this Shortcuts file.');
  }

  const byDate = new Map<string, DailyActiveEnergy>();
  for (const row of rows) byDate.set(row.date, row);

  const parsed: ParsedShortcutFile = {
    days: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
    samples,
  };
  const exportedAt = exportedAtIso(obj.exported_at);
  if (exportedAt) parsed.exportedAt = exportedAt;
  if (typeof obj.timezone === 'string' && obj.timezone.trim()) parsed.timezone = obj.timezone;
  if (typeof obj.source === 'string' && obj.source.trim()) parsed.source = obj.source;
  return parsed;
}

export function parseShortcutJsonText(text: string): ParsedShortcutFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text) as unknown;
  } catch {
    throw new Error(
      'This file is not valid JSON. Export linda-health-shortcut.json from the Linda Health Sync Shortcut.',
    );
  }
  return parseShortcutPayload(raw);
}
