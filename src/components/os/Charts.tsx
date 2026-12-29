import { useMemo, useState } from 'react';
import type { DailyMetric } from '../../health/osMetrics';
import {
  calendarMonth,
  shiftMonth,
  type CalendarCell,
  type HeatDay,
  type WeekVolume,
  type WeightPoint,
} from '../../domain/workoutOs';
import type { SessionLog } from '../../types/session';

export function Sparkline({
  points,
  stroke = '#e8a04a',
  ariaLabel,
  height = 56,
}: {
  points: readonly { value: number }[];
  stroke?: string;
  ariaLabel: string;
  height?: number;
}) {
  const width = 220;
  if (points.length === 0) return null;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = points.map((point, index) => {
    const x = points.length === 1 ? width / 2 : (index / (points.length - 1)) * width;
    const y = 6 + ((max - point.value) / span) * (height - 12);
    return `${x},${y}`;
  });
  return (
    <svg className="os-spark" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
      <polyline points={coords.join(' ')} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

export function LineChart({
  points,
  ariaLabel,
  stroke = '#e8a04a',
  secondary,
  height = 140,
}: {
  points: readonly { label: string; value: number }[];
  ariaLabel: string;
  stroke?: string;
  secondary?: readonly { value: number }[];
  height?: number;
}) {
  const width = 320;
  const left = 28;
  const right = 8;
  const top = 10;
  const bottom = 22;
  if (points.length === 0) return null;
  const values = [...points.map((point) => point.value), ...(secondary?.map((point) => point.value) ?? [])];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max(0.4, (max - min) * 0.15);
  const yMin = min - pad;
  const yMax = max + pad;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const xOf = (index: number) => left + (points.length <= 1 ? plotW / 2 : (index / (points.length - 1)) * plotW);
  const yOf = (value: number) => top + ((yMax - value) / (yMax - yMin || 1)) * plotH;
  const line = (rows: readonly { value: number }[]) =>
    rows.map((point, index) => `${xOf(index)},${yOf(point.value)}`).join(' ');
  return (
    <svg
      className="os-chart"
      viewBox={`0 0 ${width} ${height}`}
      overflow="visible"
      role="img"
      aria-label={ariaLabel}
    >
      <line x1={left} x2={width - right} y1={top + plotH} y2={top + plotH} stroke="#323744" />
      {secondary && secondary.length > 1 ? (
        <polyline points={line(secondary)} fill="none" stroke="#f4f0e6" strokeWidth="1.6" strokeDasharray="4 3" />
      ) : null}
      {points.length > 1 ? (
        <polyline points={line(points)} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
      ) : null}
      {points.map((point, index) => (
        <circle key={`${point.label}-${index}`} cx={xOf(index)} cy={yOf(point.value)} r="2.6" fill={stroke} />
      ))}
    </svg>
  );
}

export function BarChart({ weeks, ariaLabel }: { weeks: readonly WeekVolume[]; ariaLabel: string }) {
  const width = 320;
  const height = 140;
  const max = Math.max(1, ...weeks.map((week) => week.tonnage));
  const gap = 8;
  const barW = (width - gap * (weeks.length + 1)) / Math.max(weeks.length, 1);
  return (
    <svg className="os-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
      {weeks.map((week, index) => {
        const h = (week.tonnage / max) * 96;
        const x = gap + index * (barW + gap);
        const y = 108 - h;
        return (
          <g key={week.week}>
            <rect x={x} y={y} width={barW} height={Math.max(h, week.tonnage > 0 ? 3 : 0)} rx="4" fill="#e8a04a" />
            <text x={x + barW / 2} y={124} textAnchor="middle" fontSize="9" fill="#9a9488">
              {week.week.slice(8)}
            </text>
            <text x={x + barW / 2} y={136} textAnchor="middle" fontSize="8" fill="#9a9488">
              {week.hardSets}h
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Heatmap({
  days,
  asOf,
  logs = [],
  healthDates,
}: {
  days: readonly HeatDay[];
  asOf: string;
  logs?: readonly SessionLog[];
  healthDates?: ReadonlySet<string>;
}) {
  const initialYear = Number(asOf.slice(0, 4));
  const initialMonth = Number(asOf.slice(5, 7));
  const [cursor, setCursor] = useState({ year: initialYear, month: initialMonth });
  const [picked, setPicked] = useState<CalendarCell | null>(null);
  const health = healthDates ?? new Set(days.filter((day) => day.healthWorkout).map((day) => day.date));
  const month = useMemo(
    () => calendarMonth(cursor.year, cursor.month, asOf, logs, health),
    [cursor.year, cursor.month, asOf, logs, health],
  );

  return (
    <div className="os-cal">
      <div className="os-cal-nav">
        <button
          type="button"
          className="btn btn-ghost btn-slim"
          onClick={() => setCursor((current) => shiftMonth(current.year, current.month, -1))}
        >
          Prev
        </button>
        <h3 className="os-cal-month">{month.label}</h3>
        <button
          type="button"
          className="btn btn-ghost btn-slim"
          onClick={() => setCursor((current) => shiftMonth(current.year, current.month, 1))}
        >
          Next
        </button>
      </div>
      <div className="os-cal-weekdays" aria-hidden="true">
        {month.weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="os-heat" role="grid" aria-label={`${month.label} workout calendar`}>
        {month.cells.map((cell) => (
          <button
            key={cell.date + String(cell.inMonth)}
            type="button"
            role="gridcell"
            title={cell.inMonth ? `${cell.date} · ${cell.label}` : undefined}
            disabled={!cell.inMonth}
            className={[
              cell.inMonth ? '' : 'out',
              cell.logged ? 'logged' : cell.scheduled ? 'miss' : 'rest',
              cell.isToday ? 'today' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => cell.inMonth && setPicked(cell)}
          >
            {cell.inMonth ? cell.day : ''}
          </button>
        ))}
      </div>
      {picked ? (
        <p className="dash-note">
          {picked.date} · {picked.label}
        </p>
      ) : (
        <p className="dash-note">Tap a day for the date and workout name.</p>
      )}
    </div>
  );
}

export function metricPoints(series: readonly DailyMetric[]): { label: string; value: number }[] {
  return series.map((row) => ({ label: row.date, value: row.value }));
}

export function weightPoints(series: readonly WeightPoint[]): { label: string; value: number }[] {
  return series.map((row) => ({ label: row.date, value: row.kg }));
}
