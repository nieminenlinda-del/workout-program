import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppTabs } from '../components/AppTabs';
import { BodyMap } from '../components/os/BodyMap';
import { BarChart, Heatmap, LineChart, Sparkline, metricPoints, weightPoints } from '../components/os/Charts';
import type { SessionRepository } from '../db/repository';
import type { BodyweightEntry } from '../domain/bodyweight';
import {
  DEC18_TEST,
  NUTRITION_TARGETS,
  OS_IMPORT_HINT,
  buildWorkoutOsModel,
  type TrendWindow,
} from '../domain/workoutOs';
import { formatDisplayDate } from '../domain/templateDay';
import { createHealthIndexedDbRepository } from '../health/indexedDbRepository';
import { emptyHealthOsSnapshot, loadHealthOsSnapshot, type HealthOsSnapshot } from '../health/osMetrics';
import {
  decryptHealthSnapshot,
  fetchEncryptedSnapshot,
  forgetPassphrase,
  readStoredPassphrase,
  SnapshotDecryptError,
  storePassphrase,
} from '../health/snapshotCrypto';
import {
  healthWorkoutDates,
  mergeHealthOs,
  relativeUpdatedLabel,
  snapshotToHealthOs,
  workoutMetaForDay,
} from '../health/snapshotMerge';
import type { HealthSnapshotPlaintext } from '../health/snapshotSchema';
import { OS_DEMO_BANNER, OS_DEMO_SESSIONS, OS_DEMO_WEIGHTS, demoHealthSnapshot } from '../os/demoFixture';
import { APP_BUILD_LABEL } from '../pwaCache';
import type { SessionLog } from '../types/session';

function kg1(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

function n0(value: number): string {
  return String(Math.round(value));
}

function arrowGlyph(arrow: 'up' | 'down' | 'flat' | 'none'): string {
  if (arrow === 'up') return '↑';
  if (arrow === 'down') return '↓';
  if (arrow === 'flat') return '→';
  return '·';
}

function AgendaDay({
  day,
}: {
  day: {
    heading: string;
    title: string;
    kind: string;
    isToday: boolean;
    done: boolean;
    lines: { name: string; detail: string }[];
  };
}) {
  return (
    <>
      <div className="os-agenda-top">
        <strong>
          {day.heading} · {day.title}
        </strong>
        <span>
          {day.isToday ? 'Today' : ''}
          {day.done ? `${day.isToday ? ' · ' : ''}Done` : ''}
        </span>
      </div>
      {day.kind === 'train'
        ? day.lines.map((line) => (
            <p key={line.name + line.detail} className="dash-load">
              <strong>{line.name}</strong> {line.detail}
            </p>
          ))
        : null}
    </>
  );
}

function EmptyImport({ metric }: { metric: string }) {
  return (
    <p className="os-empty">
      No {metric} in the Health snapshot yet. {OS_IMPORT_HINT}
    </p>
  );
}

export function WorkoutOsScreen({
  repo,
  date,
  demo = false,
  onToday,
  onLog,
  onHealth,
  onPlan,
  onOpenDay = () => undefined,
}: {
  repo: SessionRepository;
  date: string;
  demo?: boolean;
  onToday: () => void;
  onLog: () => void;
  onHealth: () => void;
  onPlan: () => void;
  onOpenDay?: (date: string) => void;
}) {
  const [sessions, setSessions] = useState<SessionLog[]>([]);
  const [weights, setWeights] = useState<BodyweightEntry[]>([]);
  const [health, setHealth] = useState<HealthOsSnapshot>(emptyHealthOsSnapshot());
  const [ready, setReady] = useState(demo);
  const [heartWindow, setHeartWindow] = useState<TrendWindow>(30);
  const [generatedAt, setGeneratedAt] = useState<string | null>(demo ? '2026-12-29T06:00:00.000Z' : null);
  const [needsPassphrase, setNeedsPassphrase] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [snapshotMissing, setSnapshotMissing] = useState(false);
  const pullStart = useRef<number | null>(null);

  const applySnapshot = useCallback((plain: HealthSnapshotPlaintext | null, indexed: HealthOsSnapshot) => {
    const merged = mergeHealthOs(plain ? snapshotToHealthOs(plain) : null, indexed);
    setHealth(merged);
    setGeneratedAt(plain?.generatedAt ?? null);
  }, []);

  const load = useCallback(
    async (opts?: { passphrase?: string; persist?: boolean }) => {
      if (demo) {
        setSessions(OS_DEMO_SESSIONS);
        setWeights(OS_DEMO_WEIGHTS);
        setHealth(demoHealthSnapshot(date));
        setGeneratedAt('2026-12-29T06:00:00.000Z');
        setReady(true);
        return;
      }
      setRefreshing(true);
      const healthRepo = createHealthIndexedDbRepository();
      try {
        const [logged, body, indexed] = await Promise.all([
          repo.listAllComplete(),
          repo.listBodyweight(),
          loadHealthOsSnapshot(healthRepo, date, 90),
        ]);
        setSessions(logged);
        setWeights(body);

        let envelope = null;
        try {
          envelope = await fetchEncryptedSnapshot();
        } catch {
          envelope = null;
        }
        if (!envelope) {
          setSnapshotMissing(true);
          setNeedsPassphrase(false);
          applySnapshot(null, indexed);
          setReady(true);
          return;
        }
        setSnapshotMissing(false);
        const secret = opts?.passphrase ?? readStoredPassphrase();
        if (!secret) {
          setNeedsPassphrase(true);
          applySnapshot(null, indexed);
          setReady(true);
          return;
        }
        try {
          const plain = await decryptHealthSnapshot(envelope, secret);
          if (opts?.persist) storePassphrase(secret);
          setNeedsPassphrase(false);
          setPassError(null);
          applySnapshot(plain, indexed);
        } catch (err) {
          setNeedsPassphrase(true);
          setPassError(
            err instanceof SnapshotDecryptError && err.kind === 'passphrase'
              ? 'That passphrase did not unlock the Health snapshot. Try again.'
              : err instanceof Error
                ? err.message
                : 'Could not unlock the Health snapshot.',
          );
          applySnapshot(null, indexed);
        }
        setReady(true);
      } finally {
        setRefreshing(false);
      }
    },
    [applySnapshot, date, demo, repo],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const healthDates = useMemo(() => healthWorkoutDates(health.workouts), [health.workouts]);
  const healthByDay = useMemo(() => {
    const map = new Map<string, { kcal: number | null; source: string | null }>();
    for (const day of healthDates) {
      const meta = workoutMetaForDay(health.workouts, day);
      if (meta) map.set(day, meta);
    }
    return map;
  }, [health.workouts, healthDates]);

  const model = useMemo(
    () =>
      buildWorkoutOsModel({
        asOf: date,
        logs: sessions,
        health,
        weeklyWeight: weights,
        heartWindow,
        healthWorkoutDates: healthDates,
        healthByDay,
      }),
    [date, sessions, health, weights, heartWindow, healthDates, healthByDay],
  );

  const latestLife = model.lifestyle.days.at(-1);

  return (
    <main
      className="screen os-screen"
      data-screen="workout-os"
      onTouchStart={(event) => {
        if (window.scrollY <= 0) pullStart.current = event.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(event) => {
        const start = pullStart.current;
        pullStart.current = null;
        const end = event.changedTouches[0]?.clientY;
        if (start != null && end != null && end - start > 72) void load();
      }}
    >
      <header className="hero os-hero">
        <p className="brand">Linda Lift</p>
        <div className="os-hero-row">
          <div>
            <h1>Workout OS</h1>
            <p className="muted">{formatDisplayDate(date)}</p>
          </div>
          <div className="os-hero-score">
            <strong>{model.readiness.score ?? '—'}</strong>
            <p className="muted">{model.readiness.label}</p>
          </div>
        </div>
        <p className="phase-chip">{model.program.label}</p>
        {generatedAt ? <p className="muted">{relativeUpdatedLabel(generatedAt)}</p> : null}
        {demo ? (
          <p className="os-demo" data-testid="os-demo-banner">
            {OS_DEMO_BANNER}
          </p>
        ) : null}
        <div className="row-actions">
          <button type="button" className="btn btn-ghost" onClick={() => void load()} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          {readStoredPassphrase() && !demo ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                forgetPassphrase();
                setNeedsPassphrase(true);
                setPassphrase('');
                void load();
              }}
            >
              Forget passphrase
            </button>
          ) : null}
        </div>
      </header>

      <AppTabs current="os" onToday={onToday} onDashboard={() => undefined} onLog={onLog} />

      {needsPassphrase ? (
        <section className="card" id="os-passphrase">
          <p className="kicker">Health sync</p>
          <h2>Health sync passphrase</h2>
          <p className="lede">
            The daily Apple Health snapshot is encrypted. The passphrase stays on this phone only.
          </p>
          <form
            className="os-pass-form"
            onSubmit={(event) => {
              event.preventDefault();
              const next = passphrase.trim();
              if (!next) return;
              void load({ passphrase: next, persist: true });
            }}
          >
            <label>
              Passphrase
              <input
                type="password"
                autoComplete="off"
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-primary">
              Unlock snapshot
            </button>
          </form>
          {passError ? <p className="error">{passError}</p> : null}
        </section>
      ) : null}

      {snapshotMissing && !demo ? (
        <p className="os-empty">No encrypted Health snapshot is published yet. Cards stay empty until the daily sync lands.</p>
      ) : null}

      {!ready ? <p className="muted">Loading the command center…</p> : null}

      <div className="os-grid">
        <section className="card os-card os-span-all" id="os-upcoming">
          <p className="kicker">Upcoming</p>
          <h2>Next 14 days</h2>
          <ol className="os-agenda">
            {model.upcoming.map((day) => (
              <li
                key={day.date}
                className={`os-agenda-day ${day.kind} ${day.isToday ? 'today' : ''} ${day.done ? 'done' : ''}`}
              >
                {day.canPreview ? (
                  <button type="button" className="os-agenda-btn" onClick={() => onOpenDay(day.date)}>
                    <AgendaDay day={day} />
                  </button>
                ) : (
                  <div className="os-agenda-btn">
                    <AgendaDay day={day} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="card os-card os-span-2" id="os-today">
          <p className="kicker">Readiness / today</p>
          <h2>{model.today.title}</h2>
          <p className="lede">{model.today.focus}</p>
          <div className="os-stat-row">
            <div>
              <b>{model.readiness.score ?? '—'}</b>
              <span>Readiness</span>
            </div>
            <div>
              <b>{model.today.daysUntilNext ?? '—'}</b>
              <span>{model.today.countdownLabel}</span>
            </div>
            <div>
              <b>{DEC18_TEST.total_kg}</b>
              <span>kg tested total</span>
            </div>
          </div>
          {model.readiness.missing.length > 0 && model.readiness.score == null ? (
            <EmptyImport metric="HRV, resting HR, or sleep" />
          ) : model.readiness.missing.length > 0 ? (
            <p className="dash-note">Score uses available signals. Missing: {model.readiness.missing.join(', ')}.</p>
          ) : (
            <p className="dash-note">
              HRV {model.readiness.parts.hrv != null ? `${n0(model.readiness.parts.hrv)} ms` : '—'} · resting HR{' '}
              {model.readiness.parts.restingHr != null ? `${n0(model.readiness.parts.restingHr)} bpm` : '—'} · sleep{' '}
              {model.readiness.parts.sleepHours != null ? `${kg1(model.readiness.parts.sleepHours)} h` : '—'}
            </p>
          )}
          <div className="row-actions">
            <button type="button" className="btn btn-primary" onClick={onToday}>
              Today’s session
            </button>
            <button type="button" className="btn btn-ghost" onClick={onHealth}>
              Apple Health
            </button>
          </div>
        </section>

        <section className="card os-card" id="os-heart">
          <p className="kicker">Heart</p>
          <div className="os-toggle" role="group" aria-label="Heart trend window">
            {([7, 30, 90] as const).map((days) => (
              <button
                key={days}
                type="button"
                className={`os-toggle-btn ${heartWindow === days ? 'on' : ''}`}
                onClick={() => setHeartWindow(days)}
              >
                {days}d
              </button>
            ))}
          </div>
          {model.heart.restingHr.series.length === 0 && model.heart.hrv.series.length === 0 ? (
            <EmptyImport metric="resting HR or HRV" />
          ) : (
            <>
              <div className="os-metric">
                <div>
                  <b>{model.heart.restingHr.latest != null ? n0(model.heart.restingHr.latest) : '—'}</b>
                  <span>Resting HR {arrowGlyph(model.heart.restingHr.arrow)}</span>
                </div>
                <Sparkline points={model.heart.restingHr.series} ariaLabel="Resting heart rate sparkline" stroke="#e85d4c" />
              </div>
              <div className="os-metric">
                <div>
                  <b>{model.heart.hrv.latest != null ? n0(model.heart.hrv.latest) : '—'}</b>
                  <span>HRV ms {arrowGlyph(model.heart.hrv.arrow)}</span>
                </div>
                <Sparkline points={model.heart.hrv.series} ariaLabel="HRV sparkline" />
              </div>
            </>
          )}
        </section>

        <section className="card os-card" id="os-weight">
          <p className="kicker">Body weight</p>
          {model.weight.empty ? (
            <EmptyImport metric="body weight" />
          ) : (
            <>
              <div className="dash-chart-head">
                <h2>{model.weight.latest != null ? kg1(model.weight.latest) : '—'} kg</h2>
                <span className="muted">7-day average</span>
              </div>
              <LineChart
                ariaLabel="Body weight trend with 7-day average"
                points={weightPoints(model.weight.points)}
                secondary={model.weight.points.map((point) => ({ value: point.average7 ?? point.kg }))}
              />
            </>
          )}
        </section>

        <section className="card os-card os-span-2" id="os-strength">
          <p className="kicker">Strength</p>
          <h2>{DEC18_TEST.total_kg} kg total</h2>
          <p className="lede">
            18 Dec tested squat {DEC18_TEST.squat_kg} · bench {DEC18_TEST.bench_kg} · deadlift {DEC18_TEST.deadlift_kg}.
            All-time bench PR {DEC18_TEST.bench_all_time_pr_kg} kg.
          </p>
          <div className="os-lifts">
            {model.strength.lifts.map((lift) => (
              <article key={lift.lift} className="os-lift">
                <div className="dash-chart-head">
                  <h2>{lift.label}</h2>
                  {lift.pr ? <span className="os-pr">PR</span> : null}
                </div>
                <p className="os-big">
                  {lift.displayTestedKg}
                  <small> kg tested</small>
                </p>
                {lift.latestEstimate != null ? (
                  <p className="muted">Est. {kg1(lift.latestEstimate)} kg</p>
                ) : (
                  <p className="dash-empty">No estimated 1RM from logged top sets yet.</p>
                )}
                <LineChart
                  ariaLabel={`${lift.label} estimated and tested 1RM`}
                  points={lift.series.map((point) => ({ label: point.date, value: point.estimate }))}
                  height={112}
                />
              </article>
            ))}
          </div>
        </section>

        <section className="card os-card" id="os-volume">
          <p className="kicker">Training volume</p>
          <h2>Weekly tonnage</h2>
          {model.volume.every((week) => week.workSets === 0) ? (
            <p className="dash-empty">No work sets logged in the last 8 weeks.</p>
          ) : (
            <BarChart weeks={model.volume} ariaLabel="Weekly tonnage and hard sets" />
          )}
          <p className="dash-note">Bars are tonnage. Labels show hard sets (RPE 7+).</p>
        </section>

        <section className="card os-card" id="os-muscles">
          <p className="kicker">Targeted muscles</p>
          <h2>Last 7 days</h2>
          {Object.values(model.muscles).every((count) => count === 0) ? (
            <p className="dash-empty">No work sets in the last 7 days to map.</p>
          ) : (
            <BodyMap counts={model.muscles} />
          )}
        </section>

        <section className="card os-card" id="os-heat">
          <p className="kicker">Consistency</p>
          <h2>Workout calendar</h2>
          <Heatmap days={model.heatmap} asOf={date} logs={sessions} healthDates={healthDates} />
          <p className="dash-note">
            Amber days are a logged Linda Lift session, an Apple Health workout, or both on the same day.
          </p>
        </section>

        <section className="card os-card" id="os-recent">
          <p className="kicker">Recent workouts</p>
          <h2>Last sessions</h2>
          {model.recent.length === 0 ? (
            <p className="dash-empty">No saved sessions yet. Start from Today.</p>
          ) : (
            <ul className="os-recent">
              {model.recent.map((row) => (
                <li key={row.session_id}>
                  <div className="dash-week-top">
                    <strong>
                      {row.title} · {formatDisplayDate(row.date)}
                      {row.sessionRpe != null ? ` · RPE ${row.sessionRpe}` : ''}
                    </strong>
                  </div>
                  {row.topSets.map((set) => (
                    <p key={set.name + set.label} className="dash-load">
                      <strong>{set.name}</strong> {set.label}
                    </p>
                  ))}
                  {row.healthKcal != null ? (
                    <p className="dash-note">
                      Health {Math.round(row.healthKcal)} kcal
                      {row.healthSource ? ` · ${row.healthSource}` : ''}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="btn btn-ghost btn-block" onClick={onLog}>
            Session log
          </button>
        </section>

        <section className="card os-card os-span-2" id="os-life">
          <p className="kicker">Recovery & lifestyle</p>
          <h2>Sleep, steps, energy, food</h2>
          {model.lifestyle.empty ? (
            <EmptyImport metric="sleep, steps, active energy, or nutrition" />
          ) : (
            <div className="os-life-grid">
              <div>
                <b>{latestLife?.sleepHours != null ? kg1(latestLife.sleepHours) : '—'}</b>
                <span>Sleep h</span>
              </div>
              <div>
                <b>{latestLife?.steps != null ? n0(latestLife.steps) : '—'}</b>
                <span>Steps</span>
              </div>
              <div>
                <b>{latestLife?.activeKcal != null ? n0(latestLife.activeKcal) : '—'}</b>
                <span>Active kcal</span>
              </div>
              <div>
                <b>{latestLife?.dietaryKcal != null ? n0(latestLife.dietaryKcal) : '—'}</b>
                <span>
                  Food / {latestLife?.kcalTarget ?? NUTRITION_TARGETS.restKcal} kcal
                </span>
              </div>
              <div>
                <b>{latestLife?.proteinG != null ? n0(latestLife.proteinG) : '—'}</b>
                <span>
                  Protein / {NUTRITION_TARGETS.proteinLow}–{NUTRITION_TARGETS.proteinHigh} g
                </span>
              </div>
            </div>
          )}
          {!model.lifestyle.empty ? (
            <LineChart ariaLabel="Steps over the last week" points={metricPoints(health.steps.slice(-7))} />
          ) : null}
        </section>

        <section className="card os-card" id="os-program">
          <p className="kicker">Program block</p>
          <h2>{model.program.label}</h2>
          {model.program.lines.map((line) => (
            <p key={line} className="dash-sub">
              {line}
            </p>
          ))}
          <button type="button" className="btn btn-ghost btn-block" onClick={onPlan}>
            Plan details
          </button>
        </section>
      </div>

      <p className="build-stamp build-stamp-flow" data-testid="build-stamp">
        {APP_BUILD_LABEL}
      </p>
    </main>
  );
}
