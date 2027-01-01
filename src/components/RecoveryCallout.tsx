import { C1_RETURN_RULE } from '../domain/c1ReturnWeek';
import { C2_STOP_RULE } from '../domain/c2Week';
import { TEST_DAY_NOTES } from '../domain/cyclePlan';
import { isC1ReturnWeek, isC2Week, isRecoveryWeek } from '../domain/programWeek';
import { recoveryNoteLines } from '../domain/recoveryWeek';
import { testWeekRole } from '../domain/testWeek';
import { taperCalloutLines } from '../domain/taperWeek';
import { postTestRecoveryCalloutLines } from '../domain/postTestRecoveryWeek';
import { holidayBridgeCalloutLines } from '../domain/holidayBridgeWeek';
import { block2027CalloutLines } from '../domain/block2027';
import { TEST_DAY } from '../types/phase2';
import type { CanonicalTemplateDay } from '../types/session';

/**
 * Recovery week, the C1 return rule, or the bench-only test note.
 * Hidden on ordinary training days.
 */
export function RecoveryCallout({
  date,
  day,
}: {
  date: string;
  day: CanonicalTemplateDay;
}) {
  const lines = noteLines(date, day);
  if (lines.length === 0) return null;
  return (
    <div className="recovery-callout">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

function noteLines(date: string, day: CanonicalTemplateDay): string[] {
  if (isRecoveryWeek(date)) return recoveryNoteLines(day);
  if (isC1ReturnWeek(date)) return [C1_RETURN_RULE];
  if (isC2Week(date)) return [C2_STOP_RULE];
  const role = testWeekRole(date);
  if (role === 'opener' || role === 'pull') return [C2_STOP_RULE];
  if (date.slice(0, 10) === TEST_DAY) return [C2_STOP_RULE, ...TEST_DAY_NOTES];
  const taper = taperCalloutLines(date, day);
  if (taper.length > 0) return taper;
  const recovery = postTestRecoveryCalloutLines(date, day);
  if (recovery.length > 0) return recovery;
  const bridge = holidayBridgeCalloutLines(date, day);
  if (bridge.length > 0) return bridge;
  return block2027CalloutLines(date, day);
}
