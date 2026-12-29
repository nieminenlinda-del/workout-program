import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SessionDraft } from '../types/session';
import type { SessionRepository } from '../db/repository';
import { createIndexedDbRepository } from '../db/indexedDbRepository';
import { createDraftSession } from '../domain/sessionFactory';
import type { TemplateDay } from '../types/session';
import { todayIsoDate } from '../domain/templateDay';
import { refreshDraftWarmups } from '../domain/warmupLadder';
import {
  importSessionBackupText,
  seedMon14DayAReference,
  seedWeek1LastReference,
  type ImportMode,
} from '../domain/sessionBackup';
import { nov23DiagnosticsJson, nov23SessionIsComplete, repairNov23Session, seedNov23Session } from '../domain/nov23Session';

export type AppView =
  | 'os'
  | 'home'
  | 'dashboard'
  | 'readiness'
  | 'workout'
  | 'save'
  | 'history'
  | 'detail'
  | 'interval'
  | 'health'
  | 'blockPreview';

export function useRepository(): SessionRepository {
  return useMemo(() => createIndexedDbRepository(), []);
}

export function useSessionFlow(repo: SessionRepository) {
  const [view, setView] = useState<AppView>('os');
  const [draft, setDraft] = useState<SessionDraft | null>(null);
  const [history, setHistory] = useState<SessionDraft[]>([]);
  const [detail, setDetail] = useState<SessionDraft | null>(null);
  const [booted, setBooted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const refreshHistory = useCallback(async () => {
    const rows = await repo.listComplete(60);
    setHistory(rows);
  }, [repo]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await seedNov23Session(repo);
      const existing = await repo.getDraft();
      if (!cancelled && existing) {
        const next = { ...existing, lifts: refreshDraftWarmups(existing.lifts) };
        setDraft(next);
        if (JSON.stringify(next.lifts) !== JSON.stringify(existing.lifts)) {
          void repo.saveDraft(next);
        }
      } else if (!cancelled) {
        setDraft(null);
      }
      await refreshHistory();
      if (!cancelled) setBooted(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, refreshHistory]);

  const persistDraft = useCallback(
    async (next: SessionDraft) => {
      setDraft(next);
      try {
        await repo.saveDraft(next);
      } catch (err) {
        console.warn('draft persist failed', err);
      }
    },
    [repo],
  );

  const patchDraft = useCallback(
    (updater: (current: SessionDraft) => SessionDraft) => {
      setDraft((current) => {
        if (!current) return current;
        const next = updater(current);
        void repo.saveDraft(next);
        return next;
      });
    },
    [repo],
  );

  const startSession = useCallback(
    async (templateDay: TemplateDay) => {
      const next = createDraftSession(templateDay, todayIsoDate(), history);
      await persistDraft(next);
      setView('readiness');
    },
    [history, persistDraft],
  );

  const resumeSession = useCallback(() => {
    if (draft) setView('readiness');
  }, [draft]);

  const abandonDraft = useCallback(async () => {
    await repo.clearDraft();
    setDraft(null);
    setView('home');
  }, [repo]);

  const completeSession = useCallback(async () => {
    if (!draft) return;
    setSaveError(null);
    const complete: SessionDraft = {
      ...draft,
      status: 'complete',
      updated_at: new Date().toISOString(),
    };
    try {
      await repo.save(complete);
      await repo.clearDraft();
      setDraft(null);
      await refreshHistory();
      setView('os');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save session');
    }
  }, [draft, repo, refreshHistory]);

  const openDetail = useCallback((session: SessionDraft) => {
    setDetail(session);
    setView('detail');
  }, []);

  const importSessions = useCallback(
    async (text: string, mode: ImportMode = 'merge') => {
      const result = await importSessionBackupText(repo, text, mode);
      await refreshHistory();
      return result.sessions;
    },
    [repo, refreshHistory],
  );

  const seedWeek1 = useCallback(async () => {
    const count = await seedWeek1LastReference(repo);
    await refreshHistory();
    return count;
  }, [repo, refreshHistory]);

  const seedMon14 = useCallback(async () => {
    const count = await seedMon14DayAReference(repo);
    await refreshHistory();
    return count;
  }, [repo, refreshHistory]);

  const seedNov23 = useCallback(async () => {
    const result = await seedNov23Session(repo);
    const existing = await repo.getDraft();
    setDraft(existing ?? null);
    await refreshHistory();
    return result;
  }, [repo, refreshHistory]);

  const repairOpenNov23 = useCallback(async () => {
    const result = await repairNov23Session(repo, { include: detail });
    const existing = await repo.getDraft();
    setDraft(existing ?? null);
    await refreshHistory();
    const rows = await repo.listAllComplete();
    const fixed = rows.find((row) => nov23SessionIsComplete(row));
    if (fixed) setDetail(fixed);
    return result;
  }, [detail, repo, refreshHistory]);

  const copyNov23Diagnostics = useCallback(async () => {
    return nov23DiagnosticsJson(repo, detail);
  }, [detail, repo]);

  const saveDraftToLog = useCallback(async () => {
    if (!draft) return;
    const complete: SessionDraft = {
      ...draft,
      status: 'complete',
      updated_at: new Date().toISOString(),
    };
    await repo.save(complete);
    await repo.clearDraft();
    setDraft(null);
    await refreshHistory();
  }, [draft, repo, refreshHistory]);

  return {
    view,
    setView,
    draft,
    patchDraft,
    persistDraft,
    history,
    detail,
    booted,
    saveError,
    startSession,
    resumeSession,
    abandonDraft,
    completeSession,
    openDetail,
    refreshHistory,
    importSessions,
    seedWeek1,
    seedMon14,
    seedNov23,
    repairOpenNov23,
    copyNov23Diagnostics,
    saveDraftToLog,
  };
}
