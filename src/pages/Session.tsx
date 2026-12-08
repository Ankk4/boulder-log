import { useEffect, useState } from 'react';
import { Button, Paper, Stack, Chip } from '@mui/material';
import PageHeader from '../components/PageHeader';
import QuickLog from '../components/QuickLog';
import PreSessionForm from '../components/PreSessionForm';
import BackupReminder from '../components/BackupReminder';
import InlineNotice from '../components/InlineNotice';
import type { Notice } from '../components/InlineNotice';
import SessionWrapUp from '../components/SessionWrapUp';
import type { Session, SessionProblem, PreSessionData, PostSessionReview } from '../types';
import { AttemptType } from '../types';
import { db, useCurrentSession, useLatestEndedSession, useProjects } from '../db';
import { requestPersistentStorage } from '../utils/storage';
import { useWakeLock } from '../hooks/useWakeLock';
import { useKeepAwake } from '../utils/keepAwake';
import { markBusy } from '../utils/appUpdate';
import { insertProblem, removeProblem, replaceProblem } from '../utils/undo';
import { newId } from '../utils/id';
import { UNDO_WINDOW_MS, useUndoWindow } from '../hooks/useUndoWindow';
import { removeGoalAt } from '../utils/sessions';
import { formatNewBest, newBests, personalBests } from '../utils/personalBests';
import { defaultSessionType } from '../utils/sessionTypes';
import type { SessionTypeId } from '../utils/sessionTypes';
import {
  sanitizeGoals,
  sanitizeGrade,
  sanitizeNotes,
  sanitizePostSessionReview,
  sanitizeProblemName,
  LIMITS,
} from '../utils/validation';

type SessionView = 'live' | 'checkin' | 'wrapup';

const defaultPreSessionData: PreSessionData = {
  goals: [],
  additionalNotes: '',
};

const emptyReview: PostSessionReview = {
  rpe: null,
  energyAfter: null,
  accomplishments: [],
  workOn: [],
  achievedGoals: [],
};

type FeedbackTarget =
  | { kind: 'problem'; id: string }
  | { kind: 'deleted'; problem: SessionProblem }
  | { kind: 'add' | 'top' | 'wrapup' };

interface Feedback {
  target: FeedbackTarget;
  message: string;
  severity: 'info' | 'error';
  undo?: () => Promise<void>;
  /** Counts down and expires (info + undo, except "Session ended"). */
  windowed: boolean;
  leaving: boolean;
}

const SAVE_ERROR_MESSAGE = "Couldn't save. Try again.";

const SessionPage = () => {
  const currentSession = useCurrentSession();
  const latestEnded = useLatestEndedSession();
  const projects = useProjects();
  const openProjects = (projects ?? []).filter(
    (p) => p.status === 'wishlist' || p.status === 'projecting',
  );
  const [preSessionData, setPreSessionData] = useState<PreSessionData>(defaultPreSessionData);
  const [chosenType, setChosenType] = useState<SessionTypeId | null>(null);
  const sessionType = chosenType ?? defaultSessionType(latestEnded ? [latestEnded] : []);
  const [postSessionNotes, setPostSessionNotes] = useState('');
  const [review, setReview] = useState<PostSessionReview>(emptyReview);
  const [durationOverride, setDurationOverride] = useState<number | undefined>(undefined);
  const [view, setView] = useState<SessionView>('live');
  const [liveCheckIn, setLiveCheckIn] = useState<PreSessionData>(defaultPreSessionData);
  const [loadedId, setLoadedId] = useState<string | undefined>(undefined);
  const prefs = useKeepAwake();
  useWakeLock(Boolean(currentSession) && prefs.session);
  useEffect(() => (view === 'wrapup' ? markBusy() : undefined), [view]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [heldKey, setHeldKey] = useState<string | null>(null);
  // Bumped on every showFeedback so each notice gets a fresh countdown key.
  const [feedbackSeq, setFeedbackSeq] = useState(0);
  const currentKey = `feedback-${String(feedbackSeq)}`;
  const windowKey = feedback?.windowed && !feedback.leaving ? currentKey : null;
  const { pause, resume } = useUndoWindow(windowKey, () => {
    setFeedback((current) => (current ? { ...current, leaving: true } : current));
  });

  // A held notice that closes or is replaced may never fire pointer-leave or
  // blur, so release the hold whenever the notice changes.
  const feedbackLeaving = feedback?.leaving;
  useEffect(() => {
    resume();
  }, [feedbackSeq, feedbackLeaving, resume]);

  const showFeedback = (
    target: FeedbackTarget,
    message: string,
    severity: 'info' | 'error',
    undo?: () => Promise<void>,
  ) => {
    setFeedbackSeq((n) => n + 1);
    setFeedback({
      target,
      message,
      severity,
      undo,
      windowed: severity === 'info' && undo !== undefined && target.kind !== 'top',
      leaving: false,
    });
  };

  const showSaveError = (target: FeedbackTarget) => {
    showFeedback(target, SAVE_ERROR_MESSAGE, 'error');
  };

  const runUndo = async (action: Feedback) => {
    if (!action.undo) return;
    const undo = action.undo;
    setFeedback({ ...action, undo: undefined });
    try {
      await undo();
      setFeedback(null);
    } catch (error) {
      console.error('Error undoing action:', error);
      showSaveError(action.target);
    }
  };

  const noticeFor = (match: (target: FeedbackTarget) => boolean): Notice | undefined => {
    if (!feedback || !match(feedback.target)) return undefined;
    const key = currentKey;
    return {
      message: feedback.message,
      severity: feedback.severity,
      ...(feedback.windowed
        ? {
            open: !feedback.leaving,
            onExited: () => {
              setFeedback((current) => (current?.leaving ? null : current));
            },
            drain: { key, durationMs: UNDO_WINDOW_MS, paused: heldKey === key },
            onHoldChange: (held: boolean) => {
              setHeldKey(held ? key : null);
              if (held) pause();
              else resume();
            },
          }
        : {}),
      onUndo: feedback.undo
        ? () => {
            void runUndo(feedback);
          }
        : undefined,
    };
  };

  const topNotice = noticeFor((t) => t.kind === 'top');
  const addNotice = noticeFor((t) => t.kind === 'add');
  const wrapUpNotice = noticeFor((t) => t.kind === 'wrapup');
  const problemTarget = feedback?.target.kind === 'problem' ? feedback.target.id : undefined;
  const baseProblemNotice = noticeFor((t) => t.kind === 'problem');
  const problemNotice =
    problemTarget !== undefined && baseProblemNotice
      ? { ...baseProblemNotice, problemId: problemTarget }
      : undefined;
  const deletedProblem = feedback?.target.kind === 'deleted' ? feedback.target.problem : undefined;
  const baseDeletedNotice = noticeFor((t) => t.kind === 'deleted');
  const deletedNotice =
    deletedProblem !== undefined && baseDeletedNotice
      ? { ...baseDeletedNotice, problem: deletedProblem }
      : undefined;

  if (currentSession?.id !== loadedId) {
    setLoadedId(currentSession?.id);
    setView('live');
    setReview(currentSession?.postSessionReview ?? emptyReview);
    setPostSessionNotes(currentSession?.postSessionNotes ?? '');
  }

  const saveDraft = async (nextReview: PostSessionReview, nextNotes: string) => {
    if (!currentSession) return;
    try {
      await db.sessions.update(currentSession.id, {
        postSessionReview: nextReview,
        postSessionNotes: nextNotes,
      });
    } catch (error) {
      console.error('Error saving review draft:', error);
    }
  };

  const changeReview = (next: PostSessionReview) => {
    setReview(next);
    void saveDraft(next, postSessionNotes);
  };

  const changeNotes = (next: string) => {
    setPostSessionNotes(next);
    void saveDraft(review, next);
  };

  const changeLiveCheckIn = (next: PreSessionData) => {
    if (!currentSession) return;
    const prevGoals = liveCheckIn.goals;
    setLiveCheckIn(next);
    const sanitized: PreSessionData = {
      ...next,
      goals: sanitizeGoals(next.goals),
      additionalNotes: sanitizeNotes(next.additionalNotes),
    };
    const changes: Partial<Session> = { preSessionData: sanitized };
    if (next.goals.length < prevGoals.length) {
      let removed = next.goals.findIndex((goal, i) => goal !== prevGoals[i]);
      if (removed === -1) removed = prevGoals.length - 1;
      const nextReview: PostSessionReview = {
        ...review,
        achievedGoals: removeGoalAt(review.achievedGoals, removed),
      };
      setReview(nextReview);
      changes.postSessionReview = nextReview;
    }
    void (async () => {
      try {
        await db.sessions.update(currentSession.id, changes);
      } catch (error) {
        console.error('Error saving check-in:', error);
      }
    })();
  };

  const startSession = async () => {
    setFeedback(null);
    const sanitizedPreSession: PreSessionData = {
      ...preSessionData,
      goals: sanitizeGoals(preSessionData.goals),
      additionalNotes: sanitizeNotes(preSessionData.additionalNotes),
    };
    const newSession: Session = {
      id: newId(),
      startTime: new Date().toISOString(),
      endTime: null,
      type: sessionType,
      preSessionData: sanitizedPreSession,
      problems: [],
    };
    try {
      await db.sessions.add(newSession);
    } catch (error) {
      console.error('Error starting session:', error);
    }
  };

  const endSession = async () => {
    if (currentSession) {
      const savedNotes = sanitizeNotes(postSessionNotes, LIMITS.postSessionNotes);
      const savedReview = sanitizePostSessionReview(
        review,
        currentSession.preSessionData.goals.length,
      );
      const updatedSession: Session = {
        ...currentSession,
        endTime: new Date().toISOString(),
        postSessionNotes: savedNotes,
        postSessionReview: savedReview,
        duration:
          durationOverride ??
          Math.round(
            (new Date().getTime() - new Date(currentSession.startTime).getTime()) / (1000 * 60),
          ),
      };
      const sessionId = currentSession.id;
      let bestLines: string[] = [];
      try {
        const all = await db.problems.toArray();
        bestLines = newBests(
          personalBests(all.filter((p) => p.sessionId !== sessionId)),
          personalBests(all),
        ).map(formatNewBest);
      } catch (error) {
        console.error('Error reading personal bests:', error);
      }
      try {
        await db.sessions.put(updatedSession);
        setPreSessionData(defaultPreSessionData);
        setView('live');
        setPostSessionNotes('');
        setReview(emptyReview);
        setDurationOverride(undefined);
        void requestPersistentStorage();
        showFeedback(
          { kind: 'top' },
          ['Session ended', ...bestLines].join('. '),
          'info',
          async () => {
            await db.sessions.update(sessionId, { endTime: null, duration: undefined });
            setPostSessionNotes(savedNotes);
            setReview(savedReview);
          },
        );
      } catch (error) {
        console.error('Error ending session:', error);
        showSaveError({ kind: 'wrapup' });
      }
    }
  };

  const handleAddProblem = async (problemData: Omit<SessionProblem, 'id' | 'attempts'>) => {
    if (currentSession) {
      if (import.meta.env.DEV) {
        console.log('Adding problem to session:', currentSession.id);
        console.log('Problem data:', problemData);
      }

      const newProblem: SessionProblem = {
        ...problemData,
        name: sanitizeProblemName(problemData.name),
        frenchGrade: sanitizeGrade(problemData.frenchGrade),
        colorGrade: sanitizeGrade(problemData.colorGrade),
        id: newId(),
        attempts: [],
      };
      if (import.meta.env.DEV) {
        console.log('New problem object:', newProblem);
      }

      try {
        await db.problems.add(newProblem);

        const updatedSession: Session = {
          ...currentSession,
          problems: [...currentSession.problems, newProblem],
        };
        await db.sessions.put(updatedSession);
        const sessionId = currentSession.id;
        const wishlisted = newProblem.projectId
          ? projects?.find((p) => p.id === newProblem.projectId && p.status === 'wishlist')
          : undefined;
        if (wishlisted) {
          await db.projects.update(wishlisted.id, {
            status: 'projecting',
            updatedAt: new Date().toISOString(),
          });
        }
        showFeedback({ kind: 'problem', id: newProblem.id }, 'Problem added', 'info', async () => {
          if (wishlisted) {
            await db.projects.update(wishlisted.id, {
              status: 'wishlist',
              updatedAt: wishlisted.updatedAt,
            });
          }
          await db.problems.delete(newProblem.id);
          const current = await db.sessions.get(sessionId);
          if (current) {
            await db.sessions.update(sessionId, {
              problems: removeProblem(current.problems, newProblem.id),
            });
          }
        });
      } catch (error) {
        console.error('Error adding problem:', error);
        showSaveError({ kind: 'add' });
      }
    } else {
      console.error('No active session found');
    }
  };

  const handleAddAttempt = async (problemId: string, type: AttemptType) => {
    if (currentSession) {
      if (import.meta.env.DEV) {
        console.log('Adding attempt to problem:', problemId);
        console.log('Attempt type:', type);
      }

      const newAttempt = {
        id: newId(),
        problemId,
        sessionId: currentSession.id,
        timestamp: new Date().toISOString(),
        type,
      };

      try {
        const prevProblem = await db.problems.get(problemId);
        await db.attempts.add(newAttempt);

        const problem = await db.problems.get(problemId);
        if (problem) {
          const attempts = await db.attempts.where('problemId').equals(problemId).toArray();

          const updatedProblem = {
            ...problem,
            flash: problem.flash || (type === AttemptType.FLASH && attempts.length === 1),
            send: problem.send || type === AttemptType.SEND,
            attempts: [...problem.attempts, newAttempt],
          };

          await db.problems.put(updatedProblem);

          const updatedSession: Session = {
            ...currentSession,
            problems: currentSession.problems.map((p) => (p.id === problemId ? updatedProblem : p)),
          };

          await db.sessions.put(updatedSession);

          const sessionId = currentSession.id;
          const labels: Record<AttemptType, string> = {
            [AttemptType.ATTEMPT]: 'Attempt logged',
            [AttemptType.FLASH]: 'Flash logged',
            [AttemptType.SEND]: 'Send logged',
          };
          showFeedback({ kind: 'problem', id: problemId }, labels[type], 'info', async () => {
            await db.attempts.delete(newAttempt.id);
            if (prevProblem) {
              await db.problems.put(prevProblem);
              const current = await db.sessions.get(sessionId);
              if (current) {
                await db.sessions.update(sessionId, {
                  problems: replaceProblem(current.problems, prevProblem),
                });
              }
            }
          });
        }
      } catch (error) {
        console.error('Error adding attempt:', error);
        showSaveError({ kind: 'problem', id: problemId });
      }
    } else {
      console.error('No active session found');
    }
  };

  const handleMarkProjectSent = async (projectId: string) => {
    const project = projects?.find((p) => p.id === projectId);
    const row = currentSession?.problems.find((p) => p.projectId === projectId);
    if (!project || !row) return;
    const target: FeedbackTarget = { kind: 'problem', id: row.id };
    try {
      await db.projects.update(projectId, { status: 'sent', updatedAt: new Date().toISOString() });
      showFeedback(target, 'Project marked sent', 'info', async () => {
        await db.projects.update(projectId, {
          status: project.status,
          updatedAt: project.updatedAt,
        });
      });
    } catch (error) {
      console.error('Error marking project sent:', error);
      showSaveError(target);
    }
  };

  const handleDeleteProblem = async (problemId: string) => {
    if (!currentSession) {
      console.error('No active session found');
      return;
    }
    const index = currentSession.problems.findIndex((p) => p.id === problemId);
    const problem = currentSession.problems[index];
    if (!problem) return;
    const sessionId = currentSession.id;

    try {
      const attempts = await db.attempts.where('problemId').equals(problemId).toArray();
      for (const attempt of attempts) {
        await db.attempts.delete(attempt.id);
      }
      await db.problems.delete(problemId);
      await db.sessions.put({
        ...currentSession,
        problems: removeProblem(currentSession.problems, problemId),
      });
      showFeedback({ kind: 'deleted', problem }, 'Problem deleted', 'info', async () => {
        await db.problems.add(problem);
        for (const attempt of attempts) {
          await db.attempts.add(attempt);
        }
        const current = await db.sessions.get(sessionId);
        if (current) {
          await db.sessions.update(sessionId, {
            problems: insertProblem(current.problems, problem, index),
          });
        }
      });
    } catch (error) {
      console.error('Error deleting problem:', error);
      showSaveError({ kind: 'add' });
    }
  };

  return (
    <>
      {currentSession === undefined ? null : currentSession === null ? (
        <>
          <PageHeader title="New session" />
          {topNotice && <InlineNotice {...topNotice} />}
          <Paper sx={{ p: 2, mb: 2 }}>
            <Button
              variant="contained"
              color="primary"
              fullWidth
              onClick={() => {
                void startSession();
              }}
              sx={{ mb: 2 }}
            >
              Start session
            </Button>
            <PreSessionForm
              value={preSessionData}
              onChange={setPreSessionData}
              sessionType={sessionType}
              onSessionTypeChange={setChosenType}
              lastWorkOn={latestEnded?.postSessionReview?.workOn}
            />
            <BackupReminder />
          </Paper>
        </>
      ) : (
        <>
          <PageHeader title="Session" />
          {topNotice && <InlineNotice {...topNotice} />}
          <Paper sx={{ p: 2, mb: 2 }}>
            {view === 'checkin' ? (
              <>
                <PreSessionForm
                  value={liveCheckIn}
                  onChange={changeLiveCheckIn}
                  lastWorkOn={latestEnded?.postSessionReview?.workOn}
                />
                <Button
                  variant="contained"
                  fullWidth
                  sx={{ mt: 2 }}
                  onClick={() => {
                    setView('live');
                  }}
                >
                  Done
                </Button>
              </>
            ) : view === 'wrapup' ? (
              <SessionWrapUp
                session={currentSession}
                review={review}
                notes={postSessionNotes}
                onReviewChange={changeReview}
                onNotesChange={changeNotes}
                durationOverride={durationOverride}
                onDurationOverrideChange={setDurationOverride}
                onSave={() => {
                  void endSession();
                }}
                onBack={() => {
                  setView('live');
                }}
                notice={wrapUpNotice}
              />
            ) : (
              <>
                {currentSession.preSessionData.goals.length > 0 && (
                  <Stack direction="row" sx={{ mb: 2, flexWrap: 'wrap', gap: 0.5 }}>
                    {currentSession.preSessionData.goals.map((goal, index) => (
                      <Chip key={index} size="small" label={goal} />
                    ))}
                  </Stack>
                )}
                <QuickLog
                  sessionId={currentSession.id}
                  problems={currentSession.problems}
                  onAddProblem={(problem) => {
                    void handleAddProblem(problem);
                  }}
                  onAddAttempt={(problemId, type) => {
                    void handleAddAttempt(problemId, type);
                  }}
                  onDeleteProblem={(problemId) => {
                    void handleDeleteProblem(problemId);
                  }}
                  problemNotice={problemNotice}
                  addNotice={addNotice}
                  deletedNotice={deletedNotice}
                  projects={openProjects}
                  onMarkProjectSent={(projectId) => {
                    void handleMarkProjectSent(projectId);
                  }}
                />
                <Stack direction="row" sx={{ mt: 2, gap: 1 }}>
                  <Button
                    variant="outlined"
                    fullWidth
                    onClick={() => {
                      setLiveCheckIn(currentSession.preSessionData);
                      setView('checkin');
                    }}
                  >
                    Check-in
                  </Button>
                  <Button
                    variant="contained"
                    color="secondary"
                    fullWidth
                    onClick={() => {
                      setView('wrapup');
                    }}
                  >
                    Finish session
                  </Button>
                </Stack>
              </>
            )}
          </Paper>
        </>
      )}
    </>
  );
};

export default SessionPage;
