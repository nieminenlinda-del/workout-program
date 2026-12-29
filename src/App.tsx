import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { HomeScreen } from './screens/HomeScreen';
import { ReadinessScreen } from './screens/ReadinessScreen';
import { WorkoutScreen } from './screens/WorkoutScreen';
import { SaveScreen } from './screens/SaveScreen';
import { DetailScreen, HistoryScreen } from './screens/HistoryScreen';
import { IntervalTimerScreen } from './screens/IntervalTimerScreen';
import { HealthScreen } from './screens/HealthScreen';
import { BlockPreviewScreen } from './screens/BlockPreviewScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { WorkoutOsScreen } from './screens/WorkoutOsScreen';
import { TimerCueFlash } from './components/TimerCueFlash';
import { UpdateBanner } from './components/UpdateBanner';
import { APP_BUILD_LABEL } from './pwaCache';
import { useRepository, useSessionFlow, type AppView } from './hooks/useSessionFlow';
import { DEFAULT_TEMPLATE_DAY } from './data/templates';
import {
  canonicalTemplateDay,
  defaultTemplateDayForDate,
  todayIsoDate,
} from './domain/templateDay';
import type { CanonicalTemplateDay } from './types/session';
import {
  buildSessionBackup,
  downloadJson,
  sessionBackupFilename,
} from './domain/sessionBackup';

export default function App() {
  const repo = useRepository();
  const flow = useSessionFlow(repo);
  const [templateDay, setTemplateDay] = useState<CanonicalTemplateDay>(
    () => defaultTemplateDayForDate(todayIsoDate()) ?? DEFAULT_TEMPLATE_DAY,
  );
  const [intervalBack, setIntervalBack] = useState<Extract<AppView, 'home' | 'workout'>>('home');
  const date = todayIsoDate();
  const [planDate, setPlanDate] = useState(date);
  const demoOs =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === 'os';
  const wideShell = viewWide(flow.view);

  const openInterval = (from: 'home' | 'workout') => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    flushSync(() => {
      setIntervalBack(from);
      flow.setView('interval');
    });
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  const needsDraft = flow.view === 'readiness' || flow.view === 'workout' || flow.view === 'save';
  const view = needsDraft && !flow.draft ? 'os' : flow.view;

  useLayoutEffect(() => {
    const reset = () => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const shell = document.querySelector('.shell');
      if (shell instanceof HTMLElement) shell.scrollTop = 0;
    };
    reset();
    const id = window.requestAnimationFrame(reset);
    return () => window.cancelAnimationFrame(id);
  }, [view]);

  if (!flow.booted) {
    return (
      <div className="shell">
        <main className="screen">
          <p className="brand">Linda Lift</p>
          <p className="muted">Loading local log…</p>
          <p className="build-stamp">{APP_BUILD_LABEL}</p>
        </main>
      </div>
    );
  }

  return (
    <div className={`shell ${wideShell || view === 'os' || view === 'dashboard' ? 'shell-wide' : ''}`}>
      <UpdateBanner />
      <TimerCueFlash />
      {view === 'home' ? (
        <HomeScreen
          date={planDate}
          allowStart={planDate === date}
          templateDay={templateDay}
          onTemplateDay={setTemplateDay}
          draft={flow.draft}
          history={flow.history}
          historyCount={flow.history.length}
          onStart={() => {
            if (planDate !== date) return;
            void flow.startSession(templateDay);
          }}
          onResume={() => {
            if (flow.draft) {
              setTemplateDay(canonicalTemplateDay(flow.draft.template_day));
            }
            flow.resumeSession();
          }}
          onHistory={() => flow.setView('history')}
          onDashboard={() => flow.setView('os')}
          onBlockPreview={() => flow.setView('blockPreview')}
          onInterval={() => openInterval('home')}
          onHealth={() => flow.setView('health')}
          onImportSessions={(text, mode) => flow.importSessions(text, mode)}
          onSeedWeek1={() => flow.seedWeek1()}
          onSeedMon14={() => flow.seedMon14()}
          onSeedNov23={() => flow.seedNov23()}
          onCopyNov23={() => flow.copyNov23Diagnostics()}
          onSaveDraft={() => flow.saveDraftToLog()}
        />
      ) : null}

      {flow.view === 'readiness' && flow.draft ? (
        <ReadinessScreen
          draft={flow.draft}
          onChange={(next) => void flow.persistDraft(next)}
          onBack={() => flow.setView('home')}
          onContinue={() => flow.setView('workout')}
        />
      ) : null}

      {flow.view === 'workout' && flow.draft ? (
        <WorkoutScreen
          draft={flow.draft}
          history={flow.history}
          onChange={(next) => void flow.persistDraft(next)}
          onBack={() => flow.setView('readiness')}
          onInterval={() => openInterval('workout')}
          onFinish={() => flow.setView('save')}
        />
      ) : null}

      {flow.view === 'save' && flow.draft ? (
        <SaveScreen
          draft={flow.draft}
          error={flow.saveError}
          onChange={(next) => void flow.persistDraft(next)}
          onBack={() => flow.setView('workout')}
          onSave={() => void flow.completeSession()}
        />
      ) : null}

      {view === 'os' ? (
        <WorkoutOsScreen
          repo={repo}
          date={date}
          demo={demoOs}
          onToday={() => {
            setPlanDate(date);
            flow.setView('home');
          }}
          onLog={() => flow.setView('history')}
          onHealth={() => flow.setView('health')}
          onPlan={() => flow.setView('dashboard')}
          onOpenDay={(nextDate) => {
            setPlanDate(nextDate);
            const letter = defaultTemplateDayForDate(nextDate);
            if (letter) setTemplateDay(letter);
            flow.setView('home');
          }}
        />
      ) : null}

      {view === 'dashboard' ? (
        <DashboardScreen
          repo={repo}
          date={date}
          onToday={() => flow.setView('home')}
          onLog={() => flow.setView('history')}
        />
      ) : null}

      {flow.view === 'history' ? (
        <HistoryScreen
          sessions={flow.history}
          onBack={() => flow.setView('home')}
          onDashboard={() => flow.setView('os')}
          onOpen={flow.openDetail}
          onExport={() => {
            void (async () => {
              const [sessions, bodyweight] = await Promise.all([
                repo.listAllComplete(),
                repo.listBodyweight(),
              ]);
              downloadJson(
                sessionBackupFilename(date),
                buildSessionBackup(sessions, new Date().toISOString(), bodyweight),
              );
            })();
          }}
          onImportSessions={(text, mode) => flow.importSessions(text, mode)}
          onSeedWeek1={() => flow.seedWeek1()}
          onSeedMon14={() => flow.seedMon14()}
        />
      ) : null}

      {flow.view === 'detail' && flow.detail ? (
        <DetailScreen
          session={flow.detail}
          onBack={() => flow.setView('history')}
          onRepairNov23={() => flow.repairOpenNov23()}
          onCopyNov23={() => flow.copyNov23Diagnostics()}
        />
      ) : null}

      {flow.view === 'interval' ? (
        <IntervalTimerScreen
          backLabel={intervalBack === 'workout' ? 'Workout' : 'Today'}
          onBack={() => flow.setView(intervalBack)}
        />
      ) : null}

      {flow.view === 'health' ? (
        <HealthScreen onBack={() => flow.setView('os')} />
      ) : null}

      {view === 'blockPreview' ? (
        <BlockPreviewScreen
          asOf={date}
          history={flow.history}
          onBack={() => flow.setView('os')}
        />
      ) : null}
    </div>
  );
}

function viewWide(view: AppView): boolean {
  return view === 'os' || view === 'dashboard';
}
