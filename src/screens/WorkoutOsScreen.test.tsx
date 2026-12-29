import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryRepository } from '../db/memoryRepository';
import { APP_BUILD_LABEL } from '../pwaCache';
import { WorkoutOsScreen } from './WorkoutOsScreen';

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

describe('WorkoutOsScreen', () => {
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

  it('renders the command center with demo data, tested maxes, and import empty-state copy on a blank store', async () => {
    const demo = mount(
      <WorkoutOsScreen
        repo={createMemoryRepository()}
        date="2026-12-29"
        demo
        onToday={() => undefined}
        onLog={() => undefined}
        onHealth={() => undefined}
        onPlan={() => undefined}
        onOpenDay={() => undefined}
      />,
    );
    nodes.push(demo);
    expect(demo.container.textContent).toContain('Workout OS');
    expect(demo.container.textContent).toContain('Holiday Bridge Week');
    expect(demo.container.textContent).toContain('240 kg total');
    expect(demo.container.textContent).toContain('All-time bench PR 57.5');
    expect(demo.container.textContent).toContain('Demo data for screenshots');
    expect(demo.container.textContent).toContain(APP_BUILD_LABEL);
    expect(demo.container.querySelector('[data-screen="workout-os"]')).not.toBeNull();
    expect(demo.container.querySelector('#os-muscles svg')).not.toBeNull();
    expect(demo.container.querySelector('.build-stamp-flow')).not.toBeNull();
    expect(demo.container.querySelectorAll('#os-strength .os-chart').length).toBe(3);
    expect(demo.container.querySelector('#os-recent')?.textContent).toMatch(/55 kg × 5 · RPE 6/);
    expect(demo.container.querySelector('#os-recent')?.textContent).toMatch(/RPE 6/);
    expect(demo.container.querySelector('#os-upcoming')?.textContent).toMatch(/Bridge Day 2/);
    expect(demo.container.querySelector('#os-upcoming')?.textContent).toMatch(/Dead-stop deadlift/);
    expect(demo.container.querySelector('#os-upcoming')?.textContent).toMatch(
      /2027 Block 1 starts \(plan pending review\)/,
    );
    expect(demo.container.querySelector('#os-heat')?.textContent).toContain('December 2026');
    expect(demo.container.querySelector('#os-heat')?.textContent).toMatch(/Mon/);
    expect(demo.container.querySelector('#os-heat')?.textContent).toMatch(/Sun/);
    expect(
      [...demo.container.querySelectorAll('#os-heat .os-heat button')].some((el) => el.textContent === '29'),
    ).toBe(true);

    const empty = mount(
      <WorkoutOsScreen
        repo={createMemoryRepository()}
        date="2026-12-29"
        onToday={() => undefined}
        onLog={() => undefined}
        onHealth={() => undefined}
        onPlan={() => undefined}
      />,
    );
    nodes.push(empty);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(empty.container.textContent).toMatch(/Health snapshot|encrypted snapshot|Health sync passphrase/);
    expect(empty.container.textContent).toMatch(/No resting HR or HRV/);
    expect(empty.container.textContent).not.toContain('Demo data for screenshots');
  });
});
