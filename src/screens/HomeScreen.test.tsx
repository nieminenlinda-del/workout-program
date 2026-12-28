import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { RESTORE_MON14_BUTTON, RESTORE_WEEK1_BUTTON, RESTORE_WEEK1_TITLE_EMPTY, RESTORE_WEEK1_TITLE_MISSING_LAST, IMPORT_SESSION_JSON_BUTTON } from '../components/SessionBackupCard';
import { A2HS_EMPTY_STORE_LINE, mon14DayAReferenceSession, week1LastReferenceSessions } from '../domain/sessionBackup';
import { createDraftSession } from '../domain/sessionFactory';
import { nov23DayASession } from '../domain/nov23Session';
import { isWarmupSet } from '../domain/sets';
import { HomeScreen } from './HomeScreen';

function mount(ui: ReactElement) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(ui);
  });
  return { container, root };
}

function unmount(root: Root, container: HTMLDivElement) {
  act(() => {
    root.unmount();
  });
  container.remove();
}

function noopAsync() {
  return Promise.resolve(0);
}

function homeProps(overrides: Partial<Parameters<typeof HomeScreen>[0]> = {}) {
  return {
    date: '2026-09-14',
    templateDay: 'A' as const,
    onTemplateDay: () => undefined,
    draft: null,
    history: [],
    historyCount: 0,
    onStart: () => undefined,
    onResume: () => undefined,
    onHistory: () => undefined,
    onBlockPreview: () => undefined,
    onInterval: () => undefined,
    onHealth: () => undefined,
    onImportSessions: async () => 0,
    onSeedWeek1: noopAsync,
    onSeedMon14: noopAsync,
    ...overrides,
  };
}

describe('HomeScreen Restore Week 1 weights', () => {
  const nodes: { root: Root; container: HTMLDivElement }[] = [];

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    while (nodes.length) {
      const node = nodes.pop();
      if (node) unmount(node.root, node.container);
    }
  });

  it('on an empty install shows Restore Week 1, Mon 14 Day A, and JSON import above Start', () => {
    const { container, root } = mount(<HomeScreen {...homeProps()} />);
    nodes.push({ container, root });

    expect(container.textContent).toContain(RESTORE_WEEK1_TITLE_EMPTY);
    expect(container.textContent).toContain(RESTORE_WEEK1_BUTTON);
    expect(container.textContent).toContain(RESTORE_MON14_BUTTON);
    expect(container.textContent).toContain(IMPORT_SESSION_JSON_BUTTON);
    expect(container.textContent).toContain(A2HS_EMPTY_STORE_LINE);
    expect(container.textContent).toMatch(/Session log \(0\)/);
    expect(container.textContent).toContain('57.5 kg · 3 × 4');

    const start = [...container.querySelectorAll('button')].find(
      (el) => el.textContent === 'Start session',
    );
    const week1 = [...container.querySelectorAll('button')].find(
      (el) => el.textContent === RESTORE_WEEK1_BUTTON,
    );
    expect(start).toBeTruthy();
    expect(week1).toBeTruthy();
    const startPos = start && week1 ? start.compareDocumentPosition(week1) : 0;
    expect(startPos & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('still offers Restore on home when Session log (1) leaves T1 at No prior log', () => {
    const otherDay = createDraftSession('B', '2026-09-08');
    otherDay.status = 'complete';
    for (const lift of otherDay.lifts) {
      lift.sets = lift.sets.map((set) => (isWarmupSet(set) ? set : { ...set, completed: true }));
    }

    const { container, root } = mount(
      <HomeScreen {...homeProps({ history: [otherDay], historyCount: 1 })} />,
    );
    nodes.push({ container, root });

    expect(container.textContent).toMatch(/Session log \(1\)/);
    expect(container.textContent).toContain('No prior log');
    expect(container.textContent).toContain(RESTORE_WEEK1_BUTTON);
    expect(container.textContent).toContain(RESTORE_WEEK1_TITLE_MISSING_LAST);
    expect(container.textContent).not.toContain('Session log empty');
    expect(container.textContent).toContain('57.5 kg · 3 × 4');
    expect(container.textContent).toMatch(/Last: needs logged work sets/);
  });

  it('after Mon 14 Day A restore, Session log is not empty and W2 squat stays 57.5', () => {
    const history = [mon14DayAReferenceSession()];
    const { container, root } = mount(
      <HomeScreen {...homeProps({ history, historyCount: history.length })} />,
    );
    nodes.push({ container, root });

    expect(container.textContent).toMatch(/Session log \(1\)/);
    expect(container.textContent).not.toContain('Session log empty');
    expect(container.textContent).toContain('57.5 kg · 3 × 4');
    expect(container.textContent).toContain(RESTORE_WEEK1_BUTTON);
    expect(container.textContent).toContain(RESTORE_MON14_BUTTON);
    expect(container.textContent).toContain('No prior log');
  });

  it('hides the home restore card once T1 Last: is present', () => {
    const history = week1LastReferenceSessions();
    const { container, root } = mount(
      <HomeScreen {...homeProps({ history, historyCount: history.length })} />,
    );
    nodes.push({ container, root });

    expect(container.textContent).toContain('Last: 47.5 kg × 5');
    expect(container.textContent).not.toContain(RESTORE_WEEK1_BUTTON);
    expect(container.textContent).toMatch(/Session log \(4\)/);
  });
});

describe('HomeScreen Block A week chip and T1 preview', () => {
  const nodes: { root: Root; container: HTMLDivElement }[] = [];

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    while (nodes.length) {
      const node = nodes.pop();
      if (node) unmount(node.root, node.container);
    }
  });

  it('on Sun 20 Sep shows week 3 and squat 60 × 3×3', () => {
    const { container, root } = mount(
      <HomeScreen {...homeProps({ date: '2026-09-20', templateDay: 'A' })} />,
    );
    nodes.push({ container, root });
    expect(container.textContent).toMatch(/week 3/i);
    expect(container.textContent).toContain('60 kg · 3 × 3');
    expect(container.textContent).toMatch(/Soft-cap ≤8/);
  });

  it('on Sun 20 Sep Day B shows bench 42.5 × 3×4', () => {
    const { container, root } = mount(
      <HomeScreen {...homeProps({ date: '2026-09-20', templateDay: 'B' })} />,
    );
    nodes.push({ container, root });
    expect(container.textContent).toMatch(/week 3/i);
    expect(container.textContent).toContain('42.5 kg · 3 × 4');
  });

  it('on Sat 19 Sep still shows week 2 squat 57.5', () => {
    const { container, root } = mount(
      <HomeScreen {...homeProps({ date: '2026-09-19', templateDay: 'A' })} />,
    );
    nodes.push({ container, root });
    expect(container.textContent).toMatch(/week 2/i);
    expect(container.textContent).toContain('57.5 kg · 3 × 4');
  });

  it('on Wed 23 Sep Day C shows deadlift 72.5 × 3×3', () => {
    const { container, root } = mount(
      <HomeScreen {...homeProps({ date: '2026-09-23', templateDay: 'C' })} />,
    );
    nodes.push({ container, root });
    expect(container.textContent).toMatch(/week 3/i);
    expect(container.textContent).toContain('72.5 kg · 3 × 3');
  });

  it('on Tue 27 Oct shows recovery Day B, and Day D is the empty-bar session', () => {
    const today = mount(<HomeScreen {...homeProps({ date: '2026-10-27', templateDay: 'B' })} />);
    nodes.push(today);
    expect(today.container.textContent).toContain('Recovery · press and pull');
    expect(today.container.textContent).toContain('Seated single-arm DB press');
    expect(today.container.textContent).toContain('Chest-supported single-arm DB row');
    expect(today.container.textContent).toContain('15–20 kg assist · 3 × 6–8');
    expect(today.container.textContent).toContain('Bird dog');
    expect(today.container.textContent).toContain(
      'Recovery week: pain-free only, RPE ≤6. No squats, RDLs, hip thrusts, planks or barbell bench this week.',
    );
    expect(today.container.textContent).toContain('Walk + 5–10 min mobility.');
    expect(today.container.textContent).toMatch(/week 4/);
    expect(today.container.textContent).toMatch(/recovery/);
    expect(today.container.textContent).not.toMatch(/deload/i);
    expect(today.container.textContent).not.toContain('Low-bar squat');
    expect(today.container.textContent).not.toContain(RESTORE_WEEK1_TITLE_EMPTY);

    const friday = mount(<HomeScreen {...homeProps({ date: '2026-10-27', templateDay: 'D' })} />);
    nodes.push(friday);
    expect(friday.container.textContent).toContain('Empty-bar deadlift');
    expect(friday.container.textContent).toContain('20 kg · 3 × 5');
    expect(friday.container.textContent).toContain('slow 3 s up, soft lockout, 360° brace, no belt, film side-on, only if bending is near normal');
    expect(friday.container.textContent).toContain("If bending isn't OK: repeat Tuesday's session instead.");
  });

  it('on Mon 28 Sep shows the week 4 deload squat 45 × 2×5 @ RPE 5–6', () => {
    const { container, root } = mount(
      <HomeScreen {...homeProps({ date: '2026-09-28', templateDay: 'A' })} />,
    );
    nodes.push({ container, root });
    expect(container.textContent).toMatch(/week 4/i);
    expect(container.textContent).toMatch(/deload/i);
    expect(container.textContent).toContain('45 kg · 2 × 5');
    expect(container.textContent).toContain('Deload. RPE 5–6.');

    const squat = [...container.querySelectorAll('button.preview-lift')].find((el) =>
      el.textContent?.includes('Low-bar squat'),
    );
    act(() => {
      squat?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.textContent).toContain('@ 5–6 RPE');
  });

  it('on Wed 30 Sep and Thu 1 Oct Day C shows the deload deadlift', () => {
    for (const date of ['2026-09-30', '2026-10-01']) {
      const { container, root } = mount(
        <HomeScreen {...homeProps({ date, templateDay: 'C' })} />,
      );
      nodes.push({ container, root });
      expect(container.textContent).toMatch(/week 4/i);
      expect(container.textContent).toMatch(/deload/i);
      expect(container.textContent).toContain('55 kg · 2 × 5');
      expect(container.textContent).toContain('Deload. RPE 5–6.');
    }
  });

  it('on Sun 4 Oct still shows the deload, and the chip is not a deload the next block', () => {
    const { container, root } = mount(
      <HomeScreen {...homeProps({ date: '2026-10-04', templateDay: 'A' })} />,
    );
    nodes.push({ container, root });
    expect(container.textContent).toMatch(/week 4/i);
    expect(container.textContent).toMatch(/deload/i);
    expect(container.textContent).toContain('45 kg · 2 × 5');

    const next = mount(<HomeScreen {...homeProps({ date: '2026-10-05', templateDay: 'A' })} />);
    nodes.push(next);
    expect(next.container.textContent).not.toMatch(/deload/i);
    expect(next.container.textContent).toContain('60 kg · 3 × 4');
    expect(next.container.textContent).toContain('squat 75');
  });

  it('on Thu 24 Sep Day D shows bench volume 42.5 × 2×4', () => {
    const { container, root } = mount(
      <HomeScreen {...homeProps({ date: '2026-09-24', templateDay: 'D' })} />,
    );
    nodes.push({ container, root });
    expect(container.textContent).toMatch(/week 3/i);
    expect(container.textContent).toContain('42.5 kg · 2 × 4');
  });
});

describe('HomeScreen Mon 23 Nov fix', () => {
  const nodes: { root: Root; container: HTMLDivElement }[] = [];

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    while (nodes.length) {
      const node = nodes.pop();
      if (node) unmount(node.root, node.container);
    }
  });

  it('offers the Monday fix on Tuesday until the full session is stored', () => {
    const today = mount(<HomeScreen {...homeProps({ date: '2026-11-24', templateDay: 'B' })} />);
    nodes.push(today);
    expect(today.container.textContent).toContain('47.5 kg · 3 × 4');
    expect(today.container.textContent).toContain('Paused bench (2 s pause)');
    expect(today.container.textContent).toContain('Pin press');
    expect(today.container.textContent).toContain('3 × 10 each side @ 7 RPE');
    expect(today.container.textContent).toContain('One-arm DB press');
    expect(today.container.textContent).toContain('2–3 sets each side');
    expect(today.container.textContent).toContain('Build v17 · 28 Dec');
    expect(today.container.querySelector('[data-testid="seed-nov23"]')?.textContent).toBe(
      'Add Mon 23 Nov to the log',
    );

    const partial = nov23DayASession();
    partial.lifts = partial.lifts.slice(0, 1);
    const pending = mount(
      <HomeScreen
        {...homeProps({ date: '2026-11-24', templateDay: 'B', history: [partial], historyCount: 1 })}
      />,
    );
    nodes.push(pending);
    expect(pending.container.querySelector('[data-testid="seed-nov23"]')?.textContent).toBe(
      'Repair Mon 23 Nov',
    );

    const done = mount(
      <HomeScreen
        {...homeProps({
          date: '2026-11-24',
          templateDay: 'B',
          history: [nov23DayASession()],
          historyCount: 1,
        })}
      />,
    );
    nodes.push(done);
    expect(done.container.querySelector('[data-testid="seed-nov23"]')).toBeNull();
  });
});

describe('HomeScreen taper and 1RM week', () => {
  const nodes: { root: Root; container: HTMLDivElement }[] = [];

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    while (nodes.length) {
      const node = nodes.pop();
      if (node) unmount(node.root, node.container);
    }
  });

  it('shows Mon 14 taper work and Fri 18 attempts', () => {
    const monday = mount(<HomeScreen {...homeProps({ date: '2026-12-14', templateDay: 'A' })} />);
    nodes.push(monday);
    expect(monday.container.textContent).toContain('Squat + paused bench');
    expect(monday.container.textContent).toContain('Taper week');
    expect(monday.container.textContent).toContain('52.5 kg · 2 × 3');
    expect(monday.container.textContent).toContain('45 kg × 1 then 42.5 kg × 2 × 2');
    expect(monday.container.textContent).toContain('About RPE 6. No accessories.');
    expect(monday.container.textContent).toContain('No weight cut.');
    expect(monday.container.textContent).toContain('plate depth cue');
    expect(monday.container.textContent).toContain('Build v17 · 28 Dec');

    const friday = mount(<HomeScreen {...homeProps({ date: '2026-12-18', templateDay: 'D' })} />);
    nodes.push(friday);
    expect(friday.container.textContent).toContain('3-lift 1RM');
    expect(friday.container.textContent).toContain('60 / 65–67.5 / 70–72.5 kg');
    expect(friday.container.textContent).toContain('52.5 / 55–57.5 / 57.5–60 kg');
    expect(friday.container.textContent).toContain('70 / 75–77.5 / 80–85 kg');
    expect(friday.container.textContent).toContain('3–5 min rest between attempts.');
    expect(friday.container.textContent).toContain('pain goes above 2/10');
    expect(friday.container.textContent).toContain('Sat 19 Dec is the backup.');

    const thursday = mount(<HomeScreen {...homeProps({ date: '2026-12-17', templateDay: 'C' })} />);
    nodes.push(thursday);
    expect(thursday.container.textContent).toContain('Rest day. Nothing to log.');
    expect(
      [...thursday.container.querySelectorAll('button')].some((el) => el.textContent === 'Start session'),
    ).toBe(false);
  });
});

describe('HomeScreen post-test recovery week', () => {
  const nodes: { root: Root; container: HTMLDivElement }[] = [];

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    while (nodes.length) {
      const node = nodes.pop();
      if (node) unmount(node.root, node.container);
    }
  });

  it('shows Mon 21 and Tue 22 recovery work and Christmas rest', () => {
    const monday = mount(<HomeScreen {...homeProps({ date: '2026-12-21', templateDay: 'A' })} />);
    nodes.push(monday);
    expect(monday.container.textContent).toContain('Recovery Day 1');
    expect(monday.container.textContent).toContain('Recovery week');
    expect(monday.container.textContent).toContain('52.5 kg · 3 × 5');
    expect(monday.container.textContent).toContain('37.5 kg · 3 × 5');
    expect(monday.container.textContent).toContain('Tempo paused bench');
    expect(monday.container.textContent).toContain('Pulldowns');
    expect(monday.container.textContent).toContain('Bird dogs');
    expect(monday.container.textContent).toContain('All easy, RPE 5–6.');
    expect(monday.container.textContent).toContain('Drop to 50 kg if warm-ups feel sluggish');
    expect(monday.container.textContent).toContain('Build v17 · 28 Dec');

    const tuesday = mount(<HomeScreen {...homeProps({ date: '2026-12-22', templateDay: 'B' })} />);
    nodes.push(tuesday);
    expect(tuesday.container.textContent).toContain('Recovery Day 2');
    expect(tuesday.container.textContent).toContain('45 kg · 3 × 8');
    expect(tuesday.container.textContent).toContain('Light dumbbell bench or overhead press');
    expect(tuesday.container.textContent).toContain('Cable rows or face pulls');
    expect(tuesday.container.textContent).toContain('Gentle on lower back');

    const wednesday = mount(<HomeScreen {...homeProps({ date: '2026-12-23', templateDay: 'C' })} />);
    nodes.push(wednesday);
    expect(wednesday.container.textContent).toContain('Rest day. Nothing to log.');
    expect(wednesday.container.textContent).toContain('Christmas rest.');
    expect(
      [...wednesday.container.querySelectorAll('button')].some((el) => el.textContent === 'Start session'),
    ).toBe(false);
  });
});

describe('HomeScreen Holiday Bridge Week', () => {
  const nodes: { root: Root; container: HTMLDivElement }[] = [];

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    while (nodes.length) {
      const node = nodes.pop();
      if (node) unmount(node.root, node.container);
    }
  });

  it('shows Mon 28 and Tue 29 bridge work and holiday rest', () => {
    const monday = mount(<HomeScreen {...homeProps({ date: '2026-12-28', templateDay: 'A' })} />);
    nodes.push(monday);
    expect(monday.container.textContent).toContain('Bridge Day 1');
    expect(monday.container.textContent).toContain('Holiday Bridge Week');
    expect(monday.container.textContent).toContain('55 kg · 3 × 5');
    expect(monday.container.textContent).toContain('37.5 kg · 3 × 5');
    expect(monday.container.textContent).toContain('Tempo paused bench');
    expect(monday.container.textContent).toContain('Pulldowns');
    expect(monday.container.textContent).toContain('Bird dogs');
    expect(monday.container.textContent).toContain('All easy, ~RPE 6.');
    expect(monday.container.textContent).toContain('Smooth technique work. Plate depth cue.');
    expect(monday.container.textContent).toContain('37.5–40 kg');
    expect(monday.container.textContent).toContain('Build v17 · 28 Dec');

    const tuesday = mount(<HomeScreen {...homeProps({ date: '2026-12-29', templateDay: 'B' })} />);
    nodes.push(tuesday);
    expect(tuesday.container.textContent).toContain('Bridge Day 2');
    expect(tuesday.container.textContent).toContain('65 kg · 2 × 5');
    expect(tuesday.container.textContent).toContain('Dead-stop deadlift');
    expect(tuesday.container.textContent).toContain('Light dumbbell bench or overhead press');
    expect(tuesday.container.textContent).toContain('Cable rows or face pulls');
    expect(tuesday.container.textContent).toContain('Neutral back');
    expect(tuesday.container.textContent).toContain('RDL 45–50 kg 3×8');

    const wednesday = mount(<HomeScreen {...homeProps({ date: '2026-12-30', templateDay: 'C' })} />);
    nodes.push(wednesday);
    expect(wednesday.container.textContent).toContain('Rest day. Nothing to log.');
    expect(wednesday.container.textContent).toContain('Holiday rest.');
    expect(
      [...wednesday.container.querySelectorAll('button')].some((el) => el.textContent === 'Start session'),
    ).toBe(false);
  });
});
