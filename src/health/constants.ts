/** Shared IndexedDB for Linda Lift and Ravinto (calorie-tracker) on the same origin. */
export const HEALTH_DB_NAME = 'linda-health';
export const HEALTH_DB_VERSION = 1;
export const HEALTH_TZ = 'Europe/Helsinki';

export const IMPORT_META_KEY = 'current';

export const SAMPLE_TYPE = {
  ActiveEnergyBurned: 'HKQuantityTypeIdentifierActiveEnergyBurned',
  BasalEnergyBurned: 'HKQuantityTypeIdentifierBasalEnergyBurned',
  HeartRate: 'HKQuantityTypeIdentifierHeartRate',
  RestingHeartRate: 'HKQuantityTypeIdentifierRestingHeartRate',
  HeartRateVariability: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
  StepCount: 'HKQuantityTypeIdentifierStepCount',
  BodyMass: 'HKQuantityTypeIdentifierBodyMass',
  DietaryEnergyConsumed: 'HKQuantityTypeIdentifierDietaryEnergyConsumed',
  DietaryProtein: 'HKQuantityTypeIdentifierDietaryProtein',
  SleepAnalysis: 'HKCategoryTypeIdentifierSleepAnalysis',
  Workout: 'HKWorkout',
  ActivitySummary: 'HKActivitySummary',
} as const;

export const INGEST_RECORD_TYPES = new Set<string>([
  SAMPLE_TYPE.ActiveEnergyBurned,
  SAMPLE_TYPE.BasalEnergyBurned,
  SAMPLE_TYPE.HeartRate,
  SAMPLE_TYPE.RestingHeartRate,
  SAMPLE_TYPE.HeartRateVariability,
  SAMPLE_TYPE.StepCount,
  SAMPLE_TYPE.BodyMass,
  SAMPLE_TYPE.DietaryEnergyConsumed,
  SAMPLE_TYPE.DietaryProtein,
]);

/** Category records (sleep) store a duration, not the HealthKit enum string. */
export const INGEST_CATEGORY_TYPES = new Set<string>([SAMPLE_TYPE.SleepAnalysis]);

export const OS_HEALTH_TYPES = [
  SAMPLE_TYPE.HeartRate,
  SAMPLE_TYPE.RestingHeartRate,
  SAMPLE_TYPE.HeartRateVariability,
  SAMPLE_TYPE.StepCount,
  SAMPLE_TYPE.BodyMass,
  SAMPLE_TYPE.DietaryEnergyConsumed,
  SAMPLE_TYPE.DietaryProtein,
  SAMPLE_TYPE.SleepAnalysis,
  SAMPLE_TYPE.Workout,
  SAMPLE_TYPE.ActiveEnergyBurned,
] as const;

export const HEALTH_LOOKBACK_DAYS = 14;
export const SAMPLE_WRITE_BATCH = 250;

/** Canonical iOS Shortcuts JSON handoff — identical in Ravinto (calorie-tracker). */
export const SHORTCUT_SCHEMA = 'linda-health-shortcut';
export const SHORTCUT_SCHEMA_VERSION = 1;
export const SHORTCUT_FILE_NAME = 'linda-health-shortcut.json';
