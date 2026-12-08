import React from 'react';
import {
  render,
  renderHook,
  screen,
  fireEvent,
  waitFor,
  within,
  act,
} from '@testing-library/react';
import { useAppUpdate } from '../../utils/appUpdate';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import Session from '../Session';
import { Session as SessionType, SessionProblem, AttemptType } from '../../types';
import type { Project } from '../../types';
import {
  useCurrentSession,
  useLatestEndedSession,
  useProblemsAtGrade,
  useProjects,
} from '../../db/index';
import type { db } from '../../db/index';
import type { WhereClause } from 'dexie';
import { requestPersistentStorage } from '../../utils/storage';

// Mock database functions
const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    sessions: {
      add: vi.fn<typeof db.sessions.add>(),
      put: vi.fn<typeof db.sessions.put>(),
      update: vi.fn<typeof db.sessions.update>(),
      get: vi.fn<typeof db.sessions.get>(),
      orderBy: vi.fn<typeof db.sessions.orderBy>().mockReturnThis(),
      reverse: vi.fn<typeof db.sessions.reverse>().mockReturnThis(),
      toArray: vi.fn<typeof db.sessions.toArray>().mockResolvedValue([]),
    },
    problems: {
      add: vi.fn<typeof db.problems.add>(),
      get: vi.fn<typeof db.problems.get>(),
      put: vi.fn<typeof db.problems.put>(),
      delete: vi.fn<typeof db.problems.delete>(),
      toArray: vi.fn<typeof db.problems.toArray>().mockResolvedValue([]),
    },
    attempts: {
      add: vi.fn<typeof db.attempts.add>(),
      delete: vi.fn<typeof db.attempts.delete>(),
      where: vi.fn<typeof db.attempts.where>().mockReturnThis(),
      equals: vi.fn<WhereClause['equals']>().mockReturnThis(),
      toArray: vi.fn<typeof db.attempts.toArray>().mockResolvedValue([]),
    },
    projects: {
      update: vi.fn<typeof db.projects.update>(),
    },
    deleteSession: vi.fn<typeof db.deleteSession>(),
  },
}));

vi.mock('../../db/index', () => ({
  db: mockDb,
  useCurrentSession: vi.fn(),
  useLatestEndedSession: vi.fn<typeof useLatestEndedSession>(),
  useProblemsAtGrade: vi.fn<typeof useProblemsAtGrade>().mockReturnValue([]),
  useProjects: vi.fn<typeof useProjects>().mockReturnValue([]),
}));

vi.mock('../../utils/storage', () => ({
  requestPersistentStorage: vi.fn<typeof requestPersistentStorage>().mockResolvedValue('persisted'),
}));

vi.mock('../../components/BackupReminder', () => ({
  default: () => <div>BackupReminder stub</div>,
}));

// Mock MUI components
vi.mock('@mui/material', async () => {
  const actual = await vi.importActual('@mui/material');
  return {
    ...actual,
    Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
      open ? <div>{children}</div> : null,
    DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogActions: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  };
});

describe('Session Page', () => {
  const mockSession: SessionType = {
    id: '1',
    startTime: new Date().toISOString(),
    endTime: null,
    preSessionData: {
      sleepQuality: 5,
      energyLevel: 5,
      fingerSoreness: 5,
      motivation: 5,
      restDays: 1,
      nutrition: 'moderate',
      stress: 'medium',
      goals: [],
      additionalNotes: '',
    },
    problems: [],
  };

  const mockProblem: SessionProblem = {
    id: '1',
    name: 'Test Problem',
    frenchGrade: '6a',
    colorGrade: 'Red',
    sessionId: '1',
    flash: false,
    send: false,
    attempts: [],
    createdAt: new Date().toISOString(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useLatestEndedSession).mockReturnValue(null);
  });

  it('renders the new session screen when no active session exists', () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'New session' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/add a goal/i)).toBeInTheDocument();
  });

  it('no check-in heading', () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/pre-session check-in/i)).not.toBeInTheDocument();
  });

  it('new session header has no History or Close buttons', () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'New session' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'History' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  });

  it('active session header has no History button', () => {
    vi.mocked(useCurrentSession).mockReturnValue(mockSession);
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Session' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'History' })).not.toBeInTheDocument();
  });

  it('starts a session without touching the check-in', async () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    mockDb.sessions.add.mockResolvedValue('1');
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    const start = screen.getByRole('button', { name: /start session/i });
    const goalInput = screen.getByPlaceholderText(/add a goal/i);
    expect(
      start.compareDocumentPosition(goalInput) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(start);
    await waitFor(() => {
      expect(mockDb.sessions.add).toHaveBeenCalledTimes(1);
    });
  });

  it('saves the session type on start', async () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    vi.mocked(useLatestEndedSession).mockReturnValue({
      ...mockSession,
      id: 'prev',
      type: 'training',
      endTime: new Date().toISOString(),
    });
    mockDb.sessions.add.mockResolvedValue('1');
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Training' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Competition' }));
    fireEvent.click(screen.getByRole('button', { name: /start session/i }));
    await waitFor(() => {
      expect(mockDb.sessions.add).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'competition' }),
      );
    });
  });

  it('passes the last session work-on items to the check-in', () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    vi.mocked(useLatestEndedSession).mockReturnValue({
      ...mockSession,
      endTime: new Date().toISOString(),
      postSessionReview: {
        rpe: null,
        energyAfter: null,
        accomplishments: [],
        workOn: ['Heel hooks'],
        achievedGoals: [],
      },
    });
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    expect(screen.getByText('Heel hooks')).toBeInTheDocument();
  });

  it('saves picked check-in values', async () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    mockDb.sessions.add.mockResolvedValue('1');
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Physical/ }));
    const sleep = screen.getByRole('group', { name: /Sleep quality/ });
    fireEvent.click(within(sleep).getByRole('button', { name: '7' }));
    fireEvent.click(screen.getByRole('button', { name: /start session/i }));
    await waitFor(() => {
      expect(mockDb.sessions.add).toHaveBeenCalledWith(
        expect.objectContaining({
          preSessionData: expect.objectContaining({ sleepQuality: 7 }) as unknown,
        }),
      );
    });
  });

  it('renders no check-in while the current session is loading', () => {
    vi.mocked(useCurrentSession).mockReturnValue(undefined);
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    expect(screen.queryByPlaceholderText(/add a goal/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save & end' })).not.toBeInTheDocument();
  });

  it('starts a new session', async () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    mockDb.sessions.add.mockResolvedValue('1');

    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText(/start session/i));

    await waitFor(() => {
      expect(mockDb.sessions.add).toHaveBeenCalledWith(
        expect.objectContaining({
          startTime: expect.any(String) as string,
          endTime: null,
          preSessionData: { goals: [], additionalNotes: '' },
        }),
      );
    });
  });

  it('adds a problem to current session', async () => {
    vi.mocked(useCurrentSession).mockReturnValue(mockSession);
    mockDb.problems.add.mockResolvedValue('2');

    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText(/add problem/i));

    const nameInput = screen.getByLabelText(/problem name/i);
    fireEvent.change(nameInput, { target: { value: 'Test Problem' } });

    fireEvent.click(screen.getByRole('button', { name: '6a' }));

    const addButton = screen.getByRole('button', { name: /^add$/i });
    fireEvent.click(addButton);

    await waitFor(() => {
      expect(mockDb.problems.add).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: '1',
          name: 'Test Problem',
          frenchGrade: '6a',
          id: expect.any(String) as string,
        }),
      );
    });
  });

  it('adds an attempt to a problem', async () => {
    vi.mocked(useCurrentSession).mockReturnValue({
      ...mockSession,
      problems: [mockProblem],
    });
    mockDb.attempts.add.mockResolvedValue('3');
    mockDb.problems.get.mockResolvedValue(mockProblem);
    mockDb.problems.put.mockResolvedValue(1);
    mockDb.attempts.toArray.mockResolvedValue([
      {
        id: 'a1',
        problemId: '1',
        sessionId: '1',
        timestamp: new Date().toISOString(),
        type: AttemptType.ATTEMPT,
      },
    ]);

    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );

    const attemptButton = screen.getByTestId('attempt-button');
    fireEvent.click(attemptButton);

    await waitFor(() => {
      expect(mockDb.attempts.add).toHaveBeenCalledWith(
        expect.objectContaining({
          problemId: '1',
          type: AttemptType.ATTEMPT,
          id: expect.any(String) as string,
        }),
      );
    });
  });

  it('marks a problem as flashed', async () => {
    vi.mocked(useCurrentSession).mockReturnValue({
      ...mockSession,
      problems: [mockProblem],
    });
    mockDb.problems.get.mockResolvedValue(mockProblem);
    mockDb.problems.put.mockResolvedValue(1);
    mockDb.attempts.toArray.mockResolvedValue([
      {
        id: 'a1',
        problemId: '1',
        sessionId: '1',
        timestamp: new Date().toISOString(),
        type: AttemptType.FLASH,
      },
    ]);

    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );

    const flashButton = screen.getByTestId('send-button');
    fireEvent.click(flashButton);

    await waitFor(() => {
      expect(mockDb.problems.put).toHaveBeenCalledWith(
        expect.objectContaining({
          id: '1',
          flash: true,
          send: false,
        }),
      );
    });
  });

  it.each([
    ['send', { send: true }],
    ['flash', { flash: true }],
  ] as const)('shows the label and no Attempt button once the problem is %s', (name, status) => {
    const problem: SessionProblem = { ...mockProblem, ...status };
    vi.mocked(useCurrentSession).mockReturnValue({ ...mockSession, problems: [problem] });

    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );

    expect(screen.queryByTestId('attempt-button')).not.toBeInTheDocument();
    expect(screen.getByText(name === 'send' ? /^Sent/ : 'Flashed')).toBeInTheDocument();
    expect(mockDb.attempts.add).not.toHaveBeenCalled();
  });

  const ui = () => (
    <MemoryRouter>
      <Session />
    </MemoryRouter>
  );

  const finish = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Finish session' }));
  };

  const defaultPre = {
    goals: [],
    additionalNotes: '',
  };

  const addGoal = (text: string) => {
    const input = screen.getByPlaceholderText(/add a goal/i);
    fireEvent.change(input, { target: { value: text } });
    fireEvent.keyDown(input, { key: 'Enter' });
  };

  it('resets check-in and notes for the next session after ending one', async () => {
    mockDb.sessions.add.mockResolvedValue('1');
    mockDb.sessions.put.mockResolvedValue(1);
    vi.mocked(useCurrentSession).mockReturnValue(null);
    const { rerender } = render(ui());

    addGoal('Send the red');
    fireEvent.click(screen.getByText(/start session/i));
    await waitFor(() => {
      expect(mockDb.sessions.add).toHaveBeenCalledWith(
        expect.objectContaining({
          preSessionData: expect.objectContaining({ goals: ['Send the red'] }) as unknown,
        }),
      );
    });

    vi.mocked(useCurrentSession).mockReturnValue(mockSession);
    rerender(ui());
    finish();
    fireEvent.change(screen.getByLabelText(/post-session notes/i), {
      target: { value: 'Felt strong' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
    await waitFor(() => {
      expect(mockDb.sessions.put).toHaveBeenCalled();
    });

    mockDb.sessions.add.mockClear();
    vi.mocked(useCurrentSession).mockReturnValue(null);
    rerender(ui());
    fireEvent.click(screen.getByText(/start session/i));
    await waitFor(() => {
      expect(mockDb.sessions.add).toHaveBeenCalledWith(
        expect.objectContaining({ preSessionData: defaultPre }),
      );
    });

    vi.mocked(useCurrentSession).mockReturnValue(mockSession);
    rerender(ui());
    finish();
    expect(screen.getByLabelText(/post-session notes/i)).toHaveValue('');
  });

  it('ends current session', async () => {
    vi.mocked(useCurrentSession).mockReturnValue(mockSession);
    mockDb.sessions.put.mockResolvedValue(1);

    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );

    finish();
    fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));

    await waitFor(() => {
      expect(mockDb.sessions.put).toHaveBeenCalledWith(
        expect.objectContaining({
          ...mockSession,
          endTime: expect.any(String) as string,
        }),
      );
    });
  });

  it('requests persistent storage after End Session', async () => {
    vi.mocked(useCurrentSession).mockReturnValue(mockSession);
    mockDb.sessions.put.mockResolvedValue(1);
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    finish();
    fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
    await waitFor(() => {
      expect(requestPersistentStorage).toHaveBeenCalledTimes(1);
    });
  });

  it('does not request persistent storage when End fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(useCurrentSession).mockReturnValue(mockSession);
    mockDb.sessions.put.mockRejectedValue(new Error('boom'));
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    finish();
    fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Error ending session:', expect.any(Error));
    });
    expect(requestPersistentStorage).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('renders the backup reminder in the check-in', () => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );
    expect(screen.getByText('BackupReminder stub')).toBeInTheDocument();
  });

  it('logs an error when starting a session fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(useCurrentSession).mockReturnValue(null);
    mockDb.sessions.add.mockRejectedValue(new Error('boom'));

    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByText(/start session/i));

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Error starting session:', expect.any(Error));
    });
    errorSpy.mockRestore();
  });

  it('logs an error when ending a session fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(useCurrentSession).mockReturnValue(mockSession);
    mockDb.sessions.put.mockRejectedValue(new Error('boom'));

    render(
      <MemoryRouter>
        <Session />
      </MemoryRouter>,
    );

    finish();
    fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Error ending session:', expect.any(Error));
    });
    errorSpy.mockRestore();
  });

  describe('live view', () => {
    const goalSession: SessionType = {
      ...mockSession,
      preSessionData: { ...mockSession.preSessionData, goals: ['Send red', 'Flash blue'] },
    };

    it('live view has no stats block', () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      render(ui());
      expect(screen.queryByText('Session Details')).not.toBeInTheDocument();
      expect(screen.queryByText('Session Stats')).not.toBeInTheDocument();
      expect(screen.queryByText(/total attempts/i)).not.toBeInTheDocument();
    });

    it('shows goals as chips', () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      render(ui());
      expect(screen.getByText('Send red')).toBeInTheDocument();
      expect(screen.getByText('Flash blue')).toBeInTheDocument();
    });

    it('renders no goals block without goals', () => {
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      render(ui());
      expect(screen.queryByText(/goal/i)).not.toBeInTheDocument();
    });

    it('live view has no review or notes', () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      render(ui());
      expect(screen.queryByRole('group', { name: 'RPE' })).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/post-session notes/i)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Check-in' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Finish session' })).toBeInTheDocument();
    });

    it('finish opens wrap-up without ending the session', () => {
      const withProblem: SessionType = {
        ...goalSession,
        problems: [{ ...mockProblem, send: true, attempts: [] }],
      };
      vi.mocked(useCurrentSession).mockReturnValue(withProblem);
      render(ui());
      finish();
      expect(screen.getByRole('group', { name: 'RPE' })).toBeInTheDocument();
      expect(screen.getByLabelText(/post-session notes/i)).toBeInTheDocument();
      expect(screen.getByText('100%')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save & end' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Back to climbing' })).toBeInTheDocument();
      expect(mockDb.sessions.put).not.toHaveBeenCalled();
      expect(mockDb.sessions.update).not.toHaveBeenCalled();
    });

    it('wrap-up duration ticks every second', () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date(mockSession.startTime));
        vi.mocked(useCurrentSession).mockReturnValue(mockSession);
        render(ui());
        finish();
        expect(screen.getByText('0:00')).toBeInTheDocument();
        act(() => {
          vi.advanceTimersByTime(3000);
        });
        expect(screen.getByText('0:03')).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('wrap-up summary with no problems shows 0%', () => {
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      render(ui());
      finish();
      expect(screen.getByText('0%')).toBeInTheDocument();
      expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    });

    it('back to climbing keeps the review draft', () => {
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      mockDb.sessions.update.mockResolvedValue(1);
      render(ui());
      finish();
      fireEvent.click(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '7' }),
      );
      fireEvent.change(screen.getByLabelText(/post-session notes/i), {
        target: { value: 'Good day' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Back to climbing' }));
      expect(screen.getByRole('button', { name: 'Finish session' })).toBeInTheDocument();
      finish();
      expect(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '7' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByLabelText(/post-session notes/i)).toHaveValue('Good day');
    });

    it('edits the check-in during a session', async () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      mockDb.sessions.update.mockResolvedValue(1);
      render(ui());

      fireEvent.click(screen.getByRole('button', { name: 'Check-in' }));
      fireEvent.click(screen.getByRole('button', { name: /^Physical/ }));
      const sleep = screen.getByRole('group', { name: /Sleep quality/ });
      expect(within(sleep).getByRole('button', { name: '5' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      fireEvent.click(within(sleep).getByRole('button', { name: '8' }));

      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalledWith('1', {
          preSessionData: expect.objectContaining({
            sleepQuality: 8,
            goals: ['Send red', 'Flash blue'],
          }) as unknown,
        });
      });

      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
      expect(screen.getByRole('button', { name: 'Finish session' })).toBeInTheDocument();
    });

    it('removing a goal keeps achieved goals aligned', async () => {
      vi.mocked(useCurrentSession).mockReturnValue({
        ...goalSession,
        postSessionReview: {
          rpe: null,
          energyAfter: null,
          accomplishments: [],
          workOn: [],
          achievedGoals: [0, 1],
        },
      });
      mockDb.sessions.update.mockResolvedValue(1);
      render(ui());

      fireEvent.click(screen.getByRole('button', { name: 'Check-in' }));
      fireEvent.click(screen.getAllByTestId('CancelIcon')[0] as HTMLElement);

      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalledWith('1', {
          preSessionData: expect.objectContaining({ goals: ['Flash blue'] }) as unknown,
          postSessionReview: expect.objectContaining({ achievedGoals: [0] }) as unknown,
        });
      });
    });

    it('logs and swallows a failed check-in write', async () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      mockDb.sessions.update.mockRejectedValue(new Error('boom'));
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      render(ui());

      fireEvent.click(screen.getByRole('button', { name: 'Check-in' }));
      fireEvent.click(screen.getAllByTestId('CancelIcon')[0] as HTMLElement);

      await waitFor(() => {
        expect(spy).toHaveBeenCalledWith('Error saving check-in:', expect.any(Error));
      });
      spy.mockRestore();
    });
  });

  describe('undo', () => {
    const prev: SessionProblem = { ...mockProblem, attempts: [] };
    const sessionWithProblem = {
      ...mockSession,
      postSessionNotes: 'keep me',
      problems: [prev],
    };

    const setupAttempt = () => {
      vi.mocked(useCurrentSession).mockReturnValue(sessionWithProblem);
      mockDb.problems.get.mockResolvedValue(prev);
      mockDb.problems.put.mockResolvedValue('1');
      mockDb.problems.delete.mockResolvedValue(undefined);
      mockDb.attempts.add.mockResolvedValue('a');
      mockDb.attempts.delete.mockResolvedValue(undefined);
      mockDb.attempts.toArray.mockResolvedValue([]);
      mockDb.sessions.put.mockResolvedValue('1');
      mockDb.sessions.update.mockResolvedValue(1);
      mockDb.sessions.get.mockResolvedValue(sessionWithProblem);
    };

    const cardOf = (name: string) => {
      const el = screen.getByText(name).closest<HTMLElement>('.MuiPaper-root');
      if (!el) throw new Error(`No card for ${name}`);
      return el;
    };

    const second: SessionProblem = { ...mockProblem, id: '2', name: 'Second Problem' };
    const twoProblems = { ...sessionWithProblem, problems: [prev, second] };

    it("shows an inline undo on the logged problem's card", async () => {
      setupAttempt();
      vi.mocked(useCurrentSession).mockReturnValue(twoProblems);
      mockDb.problems.get.mockResolvedValue(second);
      render(ui());
      fireEvent.click(within(cardOf('Second Problem')).getByTestId('attempt-button'));

      const secondCard = cardOf('Second Problem');
      expect(await within(secondCard).findByText('Attempt logged')).toBeInTheDocument();
      expect(within(secondCard).getByRole('button', { name: 'Undo' })).toBeInTheDocument();
      expect(within(cardOf('Test Problem')).queryByText('Attempt logged')).not.toBeInTheDocument();
      expect(
        within(cardOf('Test Problem')).queryByRole('button', { name: 'Undo' }),
      ).not.toBeInTheDocument();
    });

    describe('undo window', () => {
      const advance = (ms: number) => {
        act(() => {
          vi.advanceTimersByTime(ms);
        });
      };

      beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('undo notice is gone after 5 s', async () => {
        setupAttempt();
        render(ui());
        fireEvent.click(screen.getByTestId('attempt-button'));
        expect(await screen.findByText('Attempt logged')).toBeInTheDocument();
        advance(5000);
        advance(1000);
        expect(screen.queryByText('Attempt logged')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
        expect(mockDb.attempts.delete).not.toHaveBeenCalled();
      });

      it('a new log restarts the window', async () => {
        setupAttempt();
        render(ui());
        fireEvent.click(screen.getByTestId('attempt-button'));
        expect(await screen.findByText('Attempt logged')).toBeInTheDocument();
        advance(4000);
        fireEvent.click(screen.getByTestId('attempt-button'));
        await act(async () => {
          await Promise.resolve();
        });
        advance(4000);
        expect(screen.getByText('Attempt logged')).toBeInTheDocument();
        advance(1000);
        advance(1000);
        expect(screen.queryByText('Attempt logged')).not.toBeInTheDocument();
      });

      it('undo before expiry still reverts', async () => {
        setupAttempt();
        render(ui());
        fireEvent.click(screen.getByTestId('send-button'));
        advance(3000);
        fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
        await waitFor(() => {
          expect(mockDb.attempts.delete).toHaveBeenCalled();
        });
        expect(mockDb.problems.put).toHaveBeenLastCalledWith(prev);
      });

      it('save error notice does not expire', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        setupAttempt();
        mockDb.attempts.add.mockRejectedValue(new Error('boom'));
        render(ui());
        fireEvent.click(screen.getByTestId('attempt-button'));
        expect(await screen.findByText("Couldn't save. Try again.")).toBeInTheDocument();
        advance(60_000);
        expect(screen.getByText("Couldn't save. Try again.")).toBeInTheDocument();
        errorSpy.mockRestore();
      });

      it('session ended notice does not expire', async () => {
        vi.mocked(useCurrentSession).mockReturnValue(mockSession);
        mockDb.sessions.put.mockResolvedValue('1');
        mockDb.sessions.add.mockResolvedValue('2');
        const view = render(ui());
        finish();
        fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
        expect(await screen.findByText('Session ended')).toBeInTheDocument();
        vi.mocked(useCurrentSession).mockReturnValue(null);
        view.rerender(ui());
        advance(60_000);
        expect(screen.getByText('Session ended')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
      });

      it('focus on Undo pauses the window', async () => {
        setupAttempt();
        render(ui());
        fireEvent.click(screen.getByTestId('attempt-button'));
        const undo = await screen.findByRole('button', { name: 'Undo' });
        advance(3000);
        fireEvent.focus(undo);
        advance(60_000);
        expect(screen.getByText('Attempt logged')).toBeInTheDocument();
        expect(screen.getByTestId('notice-drain')).toHaveStyle({ animationPlayState: 'paused' });
        fireEvent.blur(undo);
        advance(1900);
        expect(screen.getByText('Attempt logged')).toBeInTheDocument();
        advance(200);
        advance(1000);
        expect(screen.queryByText('Attempt logged')).not.toBeInTheDocument();
      });

      it('a held notice that is replaced does not stall the next window', async () => {
        setupAttempt();
        render(ui());
        fireEvent.click(screen.getByTestId('attempt-button'));
        fireEvent.focus(await screen.findByRole('button', { name: 'Undo' }));
        // Log again while held; no blur or pointer-leave fires for the old notice.
        fireEvent.click(screen.getByTestId('attempt-button'));
        await act(async () => {
          await Promise.resolve();
        });
        advance(5000);
        advance(1000);
        expect(screen.queryByText('Attempt logged')).not.toBeInTheDocument();
      });
    });

    it('a new action moves the inline undo', async () => {
      setupAttempt();
      vi.mocked(useCurrentSession).mockReturnValue(twoProblems);
      // Each log reads the problem twice: first card A, then card B.
      mockDb.problems.get
        .mockResolvedValueOnce(prev)
        .mockResolvedValueOnce(prev)
        .mockResolvedValue(second);
      render(ui());
      fireEvent.click(within(cardOf('Test Problem')).getByTestId('attempt-button'));
      expect(await within(cardOf('Test Problem')).findByText('Attempt logged')).toBeInTheDocument();

      fireEvent.click(within(cardOf('Second Problem')).getByTestId('attempt-button'));
      expect(
        await within(cardOf('Second Problem')).findByText('Attempt logged'),
      ).toBeInTheDocument();
      expect(within(cardOf('Test Problem')).queryByText('Attempt logged')).not.toBeInTheDocument();
    });

    describe('new bests', () => {
      const flash = (id: string, sessionId: string, grade: string): SessionProblem => ({
        ...mockProblem,
        id,
        sessionId,
        frenchGrade: grade,
        colorGrade: '',
        flash: true,
        send: true,
      });

      const saveAndEnd = () => {
        vi.mocked(useCurrentSession).mockReturnValue(mockSession);
        mockDb.sessions.put.mockResolvedValue('1');
        mockDb.sessions.update.mockResolvedValue(1);
        const view = render(ui());
        finish();
        fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
        vi.mocked(useCurrentSession).mockReturnValue(null);
        view.rerender(ui());
      };

      it('shows a new best after save and end', async () => {
        mockDb.problems.toArray.mockResolvedValue([flash('a', 'old', '6b'), flash('b', '1', '6c')]);
        saveAndEnd();
        expect(await screen.findByText(/New best: flash 6c/)).toBeInTheDocument();
        expect(screen.getByText(/Session ended\. New best: flash 6c/)).toBeInTheDocument();
      });

      it('undo hides the new-best notice', async () => {
        mockDb.problems.toArray.mockResolvedValue([flash('a', 'old', '6b'), flash('b', '1', '6c')]);
        saveAndEnd();
        expect(await screen.findByText(/New best: flash 6c/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
        await waitFor(() => {
          expect(screen.queryByText(/New best/)).not.toBeInTheDocument();
        });
      });

      it('still ends the session when reading bests fails', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        mockDb.problems.toArray.mockRejectedValue(new Error('boom'));
        saveAndEnd();
        expect(await screen.findByText('Session ended')).toBeInTheDocument();
        expect(mockDb.sessions.put).toHaveBeenCalled();
        errorSpy.mockRestore();
      });
    });

    it('starting a session clears the Session ended undo', async () => {
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      mockDb.sessions.put.mockResolvedValue('1');
      mockDb.sessions.add.mockResolvedValue('2');
      const view = render(ui());
      finish();
      fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
      expect(await screen.findByText('Session ended')).toBeInTheDocument();
      vi.mocked(useCurrentSession).mockReturnValue(null);
      view.rerender(ui());
      expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Start session' }));
      await waitFor(() => {
        expect(mockDb.sessions.add).toHaveBeenCalled();
      });
      expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
      expect(screen.queryByText('Session ended')).not.toBeInTheDocument();
    });

    it('leaving the page clears the inline undo', async () => {
      setupAttempt();
      render(
        <MemoryRouter initialEntries={['/session']}>
          <Routes>
            <Route
              path="/session"
              element={
                <>
                  <Session />
                  <Link to="/history">To history</Link>
                </>
              }
            />
            <Route path="/history" element={<Link to="/session">To session</Link>} />
          </Routes>
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByTestId('attempt-button'));
      expect(await screen.findByText('Attempt logged')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('link', { name: 'To history' }));
      fireEvent.click(screen.getByRole('link', { name: 'To session' }));

      expect(screen.queryByText('Attempt logged')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    });

    it.each([
      ['Flash logged', []],
      ['Send logged', [{ id: 'x', type: AttemptType.ATTEMPT }]],
    ] as const)('Send shows %s message', async (message, existing) => {
      const withAttempts = {
        ...prev,
        attempts: existing.map((a) => ({
          ...a,
          problemId: '1',
          sessionId: '1',
          timestamp: new Date().toISOString(),
        })),
      };
      setupAttempt();
      vi.mocked(useCurrentSession).mockReturnValue({
        ...sessionWithProblem,
        problems: [withAttempts],
      });
      mockDb.problems.get.mockResolvedValue(withAttempts);
      render(ui());
      fireEvent.click(screen.getByTestId('send-button'));
      expect(await screen.findByText(message)).toBeInTheDocument();
    });

    it('undo removes the attempt and restores the problem', async () => {
      setupAttempt();
      render(ui());
      fireEvent.click(screen.getByTestId('send-button'));
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

      await waitFor(() => {
        expect(mockDb.attempts.delete).toHaveBeenCalledWith(expect.any(String) as string);
      });
      expect(mockDb.problems.put).toHaveBeenLastCalledWith(prev);
      expect(mockDb.sessions.update).toHaveBeenCalledWith('1', { problems: [prev] });
    });

    it('undo leaves other session fields untouched', async () => {
      setupAttempt();
      render(ui());
      fireEvent.click(screen.getByTestId('attempt-button'));
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalled();
      });
      const calls = mockDb.sessions.update.mock.calls;
      expect(calls).toHaveLength(1);
      expect(Object.keys(calls[0]?.[1] ?? {})).toEqual(['problems']);
    });

    it('undo removes an added problem', async () => {
      setupAttempt();
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      mockDb.problems.add.mockResolvedValue('2');
      const view = render(ui());

      fireEvent.click(screen.getByText(/add problem/i));
      fireEvent.change(screen.getByLabelText(/problem name/i), { target: { value: 'New' } });
      fireEvent.click(screen.getByRole('button', { name: '6a' }));
      fireEvent.click(screen.getByRole('button', { name: /^add$/i }));

      await waitFor(() => {
        expect(mockDb.sessions.put).toHaveBeenCalled();
      });
      const added = mockDb.problems.add.mock.calls[0]?.[0] as SessionProblem;
      vi.mocked(useCurrentSession).mockReturnValue({
        ...mockSession,
        problems: [prev, added],
      });
      mockDb.sessions.get.mockResolvedValue({
        ...mockSession,
        problems: [prev, added],
      });
      view.rerender(ui());
      const addedCard = cardOf('New');
      expect(await within(addedCard).findByText('Problem added')).toBeInTheDocument();
      fireEvent.click(within(addedCard).getByRole('button', { name: 'Undo' }));

      await waitFor(() => {
        expect(mockDb.problems.delete).toHaveBeenCalledWith(added.id);
      });
      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalledWith('1', { problems: [prev] });
      });
    });

    it('undo after two actions reverts only the latest', async () => {
      setupAttempt();
      render(ui());
      fireEvent.click(screen.getByTestId('attempt-button'));
      await screen.findByText('Attempt logged');
      fireEvent.click(screen.getByTestId('send-button'));
      // The mocked session keeps no attempts, so Send logs a flash here.
      expect(await screen.findByText('Flash logged')).toBeInTheDocument();
      expect(screen.queryByText('Attempt logged')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

      await waitFor(() => {
        expect(mockDb.attempts.delete).toHaveBeenCalledTimes(1);
      });
      const sendCall = mockDb.attempts.add.mock.calls[1]?.[0];
      expect(mockDb.attempts.delete).toHaveBeenCalledWith(sendCall?.id);
    });

    const attemptRow = {
      id: 'a1',
      problemId: '1',
      sessionId: '1',
      timestamp: new Date().toISOString(),
      type: AttemptType.ATTEMPT,
    };

    const setupDelete = () => {
      setupAttempt();
      mockDb.attempts.toArray.mockResolvedValue([attemptRow]);
      mockDb.problems.add.mockResolvedValue('1');
      // Mirror the saved session into the live-query mock so the list updates.
      const putOk = vi.fn<typeof db.sessions.put>().mockResolvedValue('1');
      mockDb.sessions.put.mockImplementation((saved) => {
        vi.mocked(useCurrentSession).mockReturnValue(saved);
        return putOk(saved);
      });
    };

    it('deleted row shows where the card was', async () => {
      setupDelete();
      // Newest first: Newer, then the deleted problem, then Older.
      const newer: SessionProblem = {
        ...mockProblem,
        id: '2',
        name: 'Newer',
        createdAt: '2999-01-01T00:00:00.000Z',
      };
      const older: SessionProblem = {
        ...mockProblem,
        id: '3',
        name: 'Older',
        createdAt: '2000-01-01T00:00:00.000Z',
      };
      vi.mocked(useCurrentSession).mockReturnValue({
        ...sessionWithProblem,
        problems: [older, prev, newer],
      });
      render(ui());
      fireEvent.click(screen.getByRole('button', { name: 'Delete Test Problem' }));

      const row = (await screen.findByText('Problem deleted')).closest('li');
      expect(row?.previousElementSibling).toHaveTextContent('Newer');
      expect(row?.nextElementSibling).toHaveTextContent('Older');
      expect(screen.queryByText('Test Problem')).not.toBeInTheDocument();
    });

    it('undo restores the card in place', async () => {
      setupDelete();
      mockDb.sessions.get.mockResolvedValue({ ...sessionWithProblem, problems: [] });
      const updateOk = vi.fn<typeof db.sessions.update>().mockResolvedValue(1);
      mockDb.sessions.update.mockImplementation((key, changes) => {
        vi.mocked(useCurrentSession).mockReturnValue(sessionWithProblem);
        return updateOk(key, changes);
      });
      const { rerender } = render(ui());
      fireEvent.click(screen.getByRole('button', { name: 'Delete Test Problem' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalled();
      });
      rerender(ui());
      expect(await screen.findByText('Test Problem')).toBeInTheDocument();
    });

    it('deletes a problem and its attempts', async () => {
      setupDelete();
      render(ui());
      fireEvent.click(screen.getByRole('button', { name: 'Delete Test Problem' }));

      await waitFor(() => {
        expect(mockDb.sessions.put).toHaveBeenCalledWith(expect.objectContaining({ problems: [] }));
      });
      expect(mockDb.attempts.delete).toHaveBeenCalledWith('a1');
      expect(mockDb.problems.delete).toHaveBeenCalledWith('1');
      expect(await screen.findByText('Problem deleted')).toBeInTheDocument();
    });

    it('undo restores a deleted problem', async () => {
      setupDelete();
      const other: SessionProblem = { ...mockProblem, id: '2', name: 'Other' };
      const both = { ...sessionWithProblem, problems: [prev, other] };
      vi.mocked(useCurrentSession).mockReturnValue(both);
      mockDb.sessions.get.mockResolvedValue({ ...both, problems: [other] });
      render(ui());
      fireEvent.click(screen.getByRole('button', { name: 'Delete Test Problem' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalledWith('1', { problems: [prev, other] });
      });
      expect(mockDb.problems.add).toHaveBeenCalledWith(prev);
      expect(mockDb.attempts.add).toHaveBeenCalledWith(attemptRow);
    });

    it('a failed delete shows an inline error', async () => {
      setupDelete();
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mockDb.problems.delete.mockRejectedValue(new Error('boom'));
      render(ui());
      fireEvent.click(screen.getByRole('button', { name: 'Delete Test Problem' }));

      expect(await screen.findByText("Couldn't save. Try again.")).toBeInTheDocument();
      expect(screen.getByText('Test Problem')).toBeInTheDocument();
      spy.mockRestore();
    });

    it('Undo can only be pressed once', async () => {
      setupAttempt();
      render(ui());
      fireEvent.click(screen.getByTestId('attempt-button'));
      const undo = await screen.findByRole('button', { name: 'Undo' });
      fireEvent.click(undo);
      fireEvent.click(undo);

      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalled();
      });
      expect(mockDb.attempts.delete).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    });

    it('shows an error when logging fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      setupAttempt();
      mockDb.attempts.add.mockRejectedValue(new Error('boom'));
      render(ui());
      fireEvent.click(screen.getByTestId('attempt-button'));

      expect(
        await within(cardOf('Test Problem')).findByText("Couldn't save. Try again."),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
      expect(errorSpy).toHaveBeenCalledWith('Error adding attempt:', expect.any(Error));
      errorSpy.mockRestore();
    });

    it('shows an error when adding a problem fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      setupAttempt();
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      mockDb.problems.add.mockRejectedValue(new Error('boom'));
      render(ui());
      fireEvent.click(screen.getByText(/add problem/i));
      fireEvent.change(screen.getByLabelText(/problem name/i), { target: { value: 'New' } });
      fireEvent.click(screen.getByRole('button', { name: '6a' }));
      fireEvent.click(screen.getByRole('button', { name: /^add$/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent("Couldn't save. Try again.");
      const addBar = screen.getByRole('button', { name: /add problem/i }).parentElement;
      expect(addBar?.nextElementSibling).toContainElement(alert);
      expect(errorSpy).toHaveBeenCalledWith('Error adding problem:', expect.any(Error));
      errorSpy.mockRestore();
    });

    it('undo End reopens the session with its notes and review', async () => {
      const ended = {
        ...mockSession,
        postSessionNotes: 'Saved notes',
        postSessionReview: {
          rpe: 8,
          energyAfter: null,
          accomplishments: ['Did A'],
          workOn: [],
          achievedGoals: [],
        },
      };
      vi.mocked(useCurrentSession).mockReturnValue(ended);
      mockDb.sessions.put.mockResolvedValue('1');
      mockDb.sessions.update.mockResolvedValue(1);
      const view = render(ui());

      finish();
      fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
      expect(await screen.findByText('Session ended')).toBeInTheDocument();
      vi.mocked(useCurrentSession).mockReturnValue(null);
      view.rerender(ui());

      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalledWith('1', {
          endTime: null,
          duration: undefined,
        });
      });

      vi.mocked(useCurrentSession).mockReturnValue(ended);
      view.rerender(ui());
      finish();
      expect(screen.getByLabelText(/post-session notes/i)).toHaveValue('Saved notes');
      expect(screen.getByText('Did A')).toBeInTheDocument();
      expect(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '8' }),
      ).toHaveAttribute('aria-pressed', 'true');
    });

    it('shows an error when ending fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      mockDb.sessions.put.mockRejectedValue(new Error('boom'));
      render(ui());
      finish();
      fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent("Couldn't save. Try again.");
      const saveEnd = screen.getByRole('button', { name: 'Save & end' });
      const back = screen.getByRole('button', { name: 'Back to climbing' });
      // The alert sits between "Save & end" and "Back to climbing".
      expect(
        saveEnd.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(alert.compareDocumentPosition(back) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
      errorSpy.mockRestore();
    });

    it('shows an error when undoing End fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      mockDb.sessions.put.mockResolvedValue('1');
      mockDb.sessions.update.mockRejectedValue(new Error('boom'));
      render(ui());
      finish();
      fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent("Couldn't save. Try again.");
      expect(alert.closest('.MuiPaper-root')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
      expect(errorSpy).toHaveBeenCalledWith('Error undoing action:', expect.any(Error));
      errorSpy.mockRestore();
    });

    it('shows an error when undo fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      setupAttempt();
      mockDb.attempts.delete.mockRejectedValue(new Error('boom'));
      render(ui());
      fireEvent.click(screen.getByTestId('attempt-button'));
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

      expect(
        await within(cardOf('Test Problem')).findByText("Couldn't save. Try again."),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
      expect(errorSpy).toHaveBeenCalledWith('Error undoing action:', expect.any(Error));
      errorSpy.mockRestore();
    });
  });

  describe('projects', () => {
    const project: Project = {
      id: 'pr1',
      name: 'Moon',
      frenchGrade: '7a',
      colorGrade: '',
      status: 'projecting',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-02T00:00:00.000Z',
    };
    const linked: SessionProblem = {
      ...mockProblem,
      name: 'Moon',
      frenchGrade: '7a',
      colorGrade: '',
      send: true,
      projectId: 'pr1',
      attempts: [],
    };
    const ui = () => (
      <MemoryRouter>
        <Session />
      </MemoryRouter>
    );

    it('marks a project sent and undoes it', async () => {
      vi.mocked(useCurrentSession).mockReturnValue({ ...mockSession, problems: [linked] });
      vi.mocked(useProjects).mockReturnValue([project]);
      mockDb.projects.update.mockResolvedValue(1);
      render(ui());

      fireEvent.click(screen.getByRole('button', { name: 'Mark project sent' }));
      await waitFor(() => {
        expect(mockDb.projects.update).toHaveBeenCalledWith(
          'pr1',
          expect.objectContaining({ status: 'sent' }),
        );
      });
      expect(await screen.findByText('Project marked sent')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      await waitFor(() => {
        expect(mockDb.projects.update).toHaveBeenLastCalledWith('pr1', {
          status: 'projecting',
          updatedAt: project.updatedAt,
        });
      });
    });

    it('a failed mark sent shows an inline error', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(useCurrentSession).mockReturnValue({ ...mockSession, problems: [linked] });
      vi.mocked(useProjects).mockReturnValue([project]);
      mockDb.projects.update.mockRejectedValue(new Error('boom'));
      render(ui());

      fireEvent.click(screen.getByRole('button', { name: 'Mark project sent' }));
      expect(await screen.findByText("Couldn't save. Try again.")).toBeInTheDocument();
      spy.mockRestore();
    });

    it('wishlist becomes projecting when logged', async () => {
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      vi.mocked(useProjects).mockReturnValue([{ ...project, status: 'wishlist' }]);
      mockDb.problems.add.mockResolvedValue('x');
      mockDb.sessions.put.mockResolvedValue('1');
      mockDb.projects.update.mockResolvedValue(1);
      render(ui());

      fireEvent.click(screen.getByText(/add problem/i));
      const input = screen.getByRole('combobox', { name: 'Log a project' });
      fireEvent.keyDown(input, { key: 'ArrowDown' });
      fireEvent.click(screen.getByRole('option', { name: /Moon/ }));
      fireEvent.click(screen.getByRole('button', { name: /^add$/i }));

      await waitFor(() => {
        expect(mockDb.projects.update).toHaveBeenCalledWith(
          'pr1',
          expect.objectContaining({ status: 'projecting' }),
        );
      });
      expect(mockDb.problems.add).toHaveBeenCalledWith(
        expect.objectContaining({ projectId: 'pr1' }),
      );
    });
  });

  describe('post-session review', () => {
    const goalSession: SessionType = {
      ...mockSession,
      preSessionData: { ...mockSession.preSessionData, goals: ['Send red', 'Flash blue'] },
    };

    it('Session marks busy in wrap-up', () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      const { result } = renderHook(() => useAppUpdate());
      render(ui());
      expect(result.current.busy).toBe(false);
      finish();
      expect(result.current.busy).toBe(true);
    });

    it('saves the filled-in review when ending', async () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      mockDb.sessions.put.mockResolvedValue(1);
      render(ui());
      finish();

      const rpe = screen.getByRole('group', { name: 'RPE' });
      fireEvent.click(within(rpe).getByRole('button', { name: '7' }));
      const energy = screen.getByRole('group', { name: 'Energy after' });
      fireEvent.click(within(energy).getByRole('button', { name: '4' }));

      const acc = screen.getByLabelText('Accomplished');
      fireEvent.change(acc, { target: { value: 'Project A' } });
      fireEvent.keyDown(acc, { key: 'Enter' });
      const work = screen.getByLabelText('Work on');
      fireEvent.change(work, { target: { value: 'Heel hooks' } });
      fireEvent.click(screen.getByRole('button', { name: 'Add work-on item' }));

      fireEvent.click(screen.getByRole('checkbox', { name: 'Flash blue' }));
      fireEvent.change(screen.getByLabelText(/post-session notes/i), {
        target: { value: 'Good day' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));

      await waitFor(() => {
        expect(mockDb.sessions.put).toHaveBeenCalledWith(
          expect.objectContaining({
            postSessionNotes: 'Good day',
            postSessionReview: {
              rpe: 7,
              energyAfter: 4,
              accomplishments: ['Project A'],
              workOn: ['Heel hooks'],
              achievedGoals: [1],
            },
          }),
        );
      });
    });

    it('saves nulls and empty lists when the review is untouched', async () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      mockDb.sessions.put.mockResolvedValue(1);
      render(ui());

      finish();
      fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));

      await waitFor(() => {
        expect(mockDb.sessions.put).toHaveBeenCalledWith(
          expect.objectContaining({
            postSessionReview: {
              rpe: null,
              energyAfter: null,
              accomplishments: [],
              workOn: [],
              achievedGoals: [],
            },
          }),
        );
      });
    });

    it('clears a picker when the selected value is clicked again', () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      render(ui());
      finish();
      const button = within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', {
        name: '3',
      });
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'false');
    });

    it('wrap-up previews the load', () => {
      const start = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      vi.mocked(useCurrentSession).mockReturnValue({ ...mockSession, startTime: start });
      render(ui());
      finish();

      expect(screen.queryByText(/^Load /)).not.toBeInTheDocument();
      fireEvent.click(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '5' }),
      );
      expect(screen.getByText('Load 300 (RPE 5 × 60 min)')).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Minutes for load'), { target: { value: '45' } });
      expect(screen.getByText('Load 225 (RPE 5 × 45 min)')).toBeInTheDocument();
    });

    it('duration override changes the saved duration only', async () => {
      const start = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      vi.mocked(useCurrentSession).mockReturnValue({ ...mockSession, startTime: start });
      mockDb.sessions.put.mockResolvedValue(1);
      render(ui());
      finish();

      fireEvent.click(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '6' }),
      );
      fireEvent.change(screen.getByLabelText('Minutes for load'), { target: { value: '75' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));

      await waitFor(() => {
        expect(mockDb.sessions.put).toHaveBeenCalledWith(
          expect.objectContaining({ startTime: start, duration: 75 }),
        );
      });
      expect(mockDb.sessions.put).toHaveBeenCalledWith(
        expect.objectContaining({ endTime: expect.not.stringMatching(start) as string }),
      );
    });

    it('shows no goal checkbox when the session has no goals', () => {
      vi.mocked(useCurrentSession).mockReturnValue(mockSession);
      render(ui());
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    });
  });

  describe('review draft persistence', () => {
    const goalSession: SessionType = {
      ...mockSession,
      preSessionData: { ...mockSession.preSessionData, goals: ['Send red', 'Flash blue'] },
    };

    it('writes the draft to the active session on change', async () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      mockDb.sessions.update.mockResolvedValue(1);
      render(ui());
      finish();

      fireEvent.click(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '6' }),
      );

      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenCalledWith('1', {
          postSessionReview: {
            rpe: 6,
            energyAfter: null,
            accomplishments: [],
            workOn: [],
            achievedGoals: [],
          },
          postSessionNotes: '',
        });
      });

      fireEvent.change(screen.getByLabelText(/post-session notes/i), {
        target: { value: 'hi' },
      });
      await waitFor(() => {
        expect(mockDb.sessions.update).toHaveBeenLastCalledWith(
          '1',
          expect.objectContaining({ postSessionNotes: 'hi' }),
        );
      });
    });

    it('logs and swallows a failed draft write', async () => {
      vi.mocked(useCurrentSession).mockReturnValue(goalSession);
      mockDb.sessions.update.mockRejectedValue(new Error('boom'));
      const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      render(ui());
      finish();

      fireEvent.click(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '6' }),
      );

      await waitFor(() => {
        expect(spy).toHaveBeenCalledWith('Error saving review draft:', expect.any(Error));
      });
      spy.mockRestore();
    });

    it('restores the draft from the session on remount', () => {
      vi.mocked(useCurrentSession).mockReturnValue({
        ...goalSession,
        postSessionNotes: 'Saved notes',
        postSessionReview: {
          rpe: 8,
          energyAfter: 3,
          accomplishments: ['Did A'],
          workOn: ['Fix B'],
          achievedGoals: [0],
        },
      });
      const first = render(ui());
      first.unmount();
      render(ui());
      finish();

      expect(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '8' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(
        within(screen.getByRole('group', { name: 'Energy after' })).getByRole('button', {
          name: '3',
        }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByText('Did A')).toBeInTheDocument();
      expect(screen.getByText('Fix B')).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'Send red' })).toBeChecked();
      expect(screen.getByLabelText(/post-session notes/i)).toHaveValue('Saved notes');
    });

    it('starts the next session with an empty review after End', async () => {
      vi.mocked(useCurrentSession).mockReturnValue({
        ...goalSession,
        postSessionReview: {
          rpe: 8,
          energyAfter: null,
          accomplishments: ['Did A'],
          workOn: [],
          achievedGoals: [],
        },
        postSessionNotes: 'Saved notes',
      });
      mockDb.sessions.put.mockResolvedValue(1);
      mockDb.sessions.add.mockResolvedValue('2');
      const view = render(ui());

      finish();
      fireEvent.click(screen.getByRole('button', { name: 'Save & end' }));
      await waitFor(() => {
        expect(mockDb.sessions.put).toHaveBeenCalled();
      });

      vi.mocked(useCurrentSession).mockReturnValue(null);
      view.rerender(ui());
      fireEvent.click(screen.getByText(/start session/i));
      await waitFor(() => {
        expect(mockDb.sessions.add).toHaveBeenCalled();
      });

      vi.mocked(useCurrentSession).mockReturnValue({ ...goalSession, id: '2' });
      view.rerender(ui());
      finish();

      expect(
        within(screen.getByRole('group', { name: 'RPE' })).getByRole('button', { name: '8' }),
      ).toHaveAttribute('aria-pressed', 'false');
      expect(screen.queryByText('Did A')).not.toBeInTheDocument();
      expect(screen.getByLabelText(/post-session notes/i)).toHaveValue('');
    });
  });
});
