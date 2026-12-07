import { render, screen, fireEvent, within } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { createTheme } from '@mui/material';
import QuickLog from '../QuickLog';
import { AppThemeProvider } from '../../theme/AppThemeProvider';
import type { Project, SessionProblem } from '../../types';
import { AttemptType } from '../../types';
import { useProblemsAtGrade } from '../../db/index';

const { setListAnimated } = vi.hoisted(() => ({
  setListAnimated: vi.fn<(enabled: boolean) => void>(),
}));

vi.mock('@formkit/auto-animate/react', () => ({
  useAutoAnimate: () => [() => undefined, setListAnimated],
}));

vi.mock('../../db/index', () => ({
  useProblemsAtGrade: vi.fn<typeof useProblemsAtGrade>(),
}));

const mockHistory = vi.mocked(useProblemsAtGrade);

const makeProblem = (over: Partial<SessionProblem>): SessionProblem => ({
  id: 'p',
  name: 'P',
  frenchGrade: '',
  colorGrade: '',
  sessionId: 's1',
  createdAt: '2025-01-02T10:00:00.000Z',
  flash: false,
  send: false,
  attempts: [],
  ...over,
});

const renderLog = (problems: SessionProblem[] = [], onAddProblem = vi.fn()) => {
  render(
    <QuickLog
      sessionId="s1"
      problems={problems}
      onAddProblem={onAddProblem}
      onAddAttempt={vi.fn()}
      onDeleteProblem={vi.fn()}
      projects={[]}
      onMarkProjectSent={vi.fn()}
    />,
  );
  return onAddProblem;
};

const renderWithAttemptSpy = (problems: SessionProblem[]) => {
  const onAddAttempt = vi.fn();
  render(
    <QuickLog
      sessionId="s1"
      problems={problems}
      onAddProblem={vi.fn()}
      onAddAttempt={onAddAttempt}
      onDeleteProblem={vi.fn()}
      projects={[]}
      onMarkProjectSent={vi.fn()}
    />,
  );
  return onAddAttempt;
};

const openDialog = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Add Problem' }));
  return screen.getByRole('dialog');
};

describe('QuickLog add dialog', () => {
  beforeEach(() => {
    mockHistory.mockReset();
    mockHistory.mockReturnValue([]);
  });

  it('Add disabled without a grade', () => {
    renderLog();
    const dialog = openDialog();
    const add = within(dialog).getByRole('button', { name: 'Add' });
    expect(add).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: '6a' }));
    expect(add).toBeEnabled();
  });

  it('dialog preselects the last grades', () => {
    renderLog([
      makeProblem({ id: 'a', frenchGrade: '5', createdAt: '2025-01-02T10:00:00.000Z' }),
      makeProblem({ id: 'b', frenchGrade: '6b', createdAt: '2025-01-02T11:00:00.000Z' }),
    ]);
    const dialog = openDialog();
    expect(within(dialog).getByRole('button', { name: '6b' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(dialog).getByRole('button', { name: '5' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('dialog preselects only the French grade when the last problem had both', () => {
    renderLog([makeProblem({ id: 'a', frenchGrade: '6b', colorGrade: 'Napakka' })]);
    const dialog = openDialog();
    expect(within(dialog).getByRole('button', { name: '6b' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(dialog).getByRole('button', { name: '6a+-6b+' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('adds a problem with only one grade', () => {
    const onAdd = renderLog();
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: '6a+-6b+' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '6a' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ frenchGrade: '6a', colorGrade: '' }),
    );
  });

  it('empty name saves an auto-name', () => {
    const onAdd = renderLog([makeProblem({ id: 'a', frenchGrade: '6b' })]);
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ name: '6b #2', frenchGrade: '6b' }),
    );
  });

  it('keeps a typed name', () => {
    const onAdd = renderLog();
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: '6a' }));
    fireEvent.change(within(dialog).getByLabelText('Problem Name'), {
      target: { value: 'Crimpy' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ name: 'Crimpy' }));
  });

  it('name field not focused on open', () => {
    renderLog();
    const dialog = openDialog();
    expect(within(dialog).getByLabelText('Problem Name')).not.toHaveFocus();
  });

  it('shows last time at the selected grade', () => {
    mockHistory.mockImplementation((label) =>
      label === '6a'
        ? [
            makeProblem({ id: 'h1', sessionId: 'old', frenchGrade: '6a', send: true }),
            makeProblem({ id: 'h2', sessionId: 'old', frenchGrade: '6a', flash: true }),
            makeProblem({ id: 'h3', sessionId: 's1', frenchGrade: '6a' }),
          ]
        : [],
    );
    renderLog();
    const dialog = openDialog();
    expect(within(dialog).queryByText(/Last time at/)).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '6a' }));
    expect(
      within(dialog).getByText(/Last time at 6a \(.+\): 2 problems, 2 sent, 1 flashed/),
    ).toBeInTheDocument();
  });

  it('renders no last-time line while history is loading', () => {
    mockHistory.mockReturnValue(undefined);
    renderLog();
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: '6a' }));
    expect(within(dialog).queryByText(/Last time at/)).not.toBeInTheDocument();
  });
});

describe('QuickLog rows', () => {
  beforeEach(() => {
    mockHistory.mockReset();
    mockHistory.mockReturnValue([]);
  });

  const attempt = {
    id: 'x',
    problemId: 'a',
    sessionId: 's1',
    type: AttemptType.ATTEMPT,
    timestamp: '2025-01-02T10:00:00.000Z',
  };

  it('rows show the colour range', () => {
    renderLog([makeProblem({ id: 'a', colorGrade: 'Napakka' })]);
    expect(screen.getByText('6a+-6b+')).toBeInTheDocument();
    expect(screen.queryByText(/Napakka/)).not.toBeInTheDocument();
  });

  it('row buttons have visible labels and no flash button', () => {
    renderLog([makeProblem({ id: 'a', frenchGrade: '6b', attempts: [attempt] })]);
    expect(screen.getByTestId('attempt-button')).toHaveTextContent('Attempt');
    expect(screen.getByTestId('send-button')).toHaveTextContent('Send');
    expect(screen.queryByTestId('flash-button')).not.toBeInTheDocument();
  });

  it('Send logs a flash when there are no attempts', () => {
    const onAttempt = renderWithAttemptSpy([makeProblem({ id: 'a', frenchGrade: '6b' })]);
    fireEvent.click(screen.getByTestId('send-button'));
    expect(onAttempt).toHaveBeenCalledWith('a', AttemptType.FLASH);
  });

  it('Send logs a send after an attempt', () => {
    const onAttempt = renderWithAttemptSpy([
      makeProblem({ id: 'a', frenchGrade: '6b', attempts: [attempt] }),
    ]);
    fireEvent.click(screen.getByTestId('send-button'));
    expect(onAttempt).toHaveBeenCalledWith('a', AttemptType.SEND);
  });

  it('attempt button shows the count as a badge', () => {
    renderLog([
      makeProblem({ id: 'a', name: 'A', createdAt: '2025-01-02T10:00:00.000Z' }),
      makeProblem({
        id: 'b',
        name: 'B',
        createdAt: '2025-01-02T11:00:00.000Z',
        attempts: [attempt, { ...attempt, id: 'y' }],
      }),
    ]);
    const [second, first] = screen.getAllByTestId('attempt-button');
    expect(second).toHaveTextContent(/^Attempt2$/);
    expect(second).toHaveAccessibleName('Attempt, 2 attempts');
    expect(first).toHaveTextContent(/^Attempt0$/);
    expect(first).toHaveAccessibleName('Attempt, 0 attempts');
  });

  it('a sent chip shows the attempt count', () => {
    renderLog([
      makeProblem({ id: 'a', frenchGrade: '6b', send: true, attempts: [attempt] }),
      makeProblem({
        id: 'b',
        frenchGrade: '6a',
        flash: true,
        attempts: [attempt, { ...attempt, id: 'y' }],
      }),
    ]);
    expect(screen.getByText('Sent · 1')).toBeInTheDocument();
    expect(screen.getByText('Flashed')).toBeInTheDocument();
    expect(screen.queryByText(/Completed/)).not.toBeInTheDocument();
  });

  it('the grade shows on the title row without a prefix', () => {
    renderLog([makeProblem({ id: 'a', name: 'Roof', frenchGrade: '6b', send: true })]);
    const grade = screen.getByText('6b');
    expect(grade.parentElement?.parentElement).toBe(screen.getByText('Roof').parentElement);
    expect(screen.queryByText(/French Grade|Color:/)).not.toBeInTheDocument();
  });

  it('the flashed star uses the secondary colour', () => {
    renderLog([makeProblem({ id: 'a', frenchGrade: '6b', flash: true })]);
    const icon = screen.getByText('Flashed').parentElement?.querySelector('.MuiChip-icon');
    expect(icon).not.toBeNull();
    expect(icon).toHaveStyle({ color: createTheme().palette.secondary.main });
  });

  it('the grade comes before the name and the chip sits with delete', () => {
    renderLog([makeProblem({ id: 'a', name: 'Roof', frenchGrade: '6b', send: true })]);
    const name = screen.getByText('Roof');
    const left = name.parentElement;
    const grade = screen.getByText('6b').parentElement;
    expect(grade?.parentElement).toBe(left);
    expect(grade?.compareDocumentPosition(name)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const right = screen.getByText(/^Sent/).closest('.MuiChip-root')?.parentElement;
    expect(screen.getByRole('button', { name: 'Delete Roof' }).parentElement).toBe(right);
    expect(right).not.toBe(left);
  });

  it('a colour grade shows its swatch', () => {
    renderLog([makeProblem({ id: 'a', colorGrade: 'Napakka' })]);
    expect(screen.getByTestId('grade-swatch-Napakka')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('6a+-6b+')).toBeInTheDocument();
  });

  it('a legacy problem with both grades shows both', () => {
    renderLog([makeProblem({ id: 'a', frenchGrade: '6b', colorGrade: 'Napakka' })]);
    expect(screen.getByText('6b')).toBeInTheDocument();
    expect(screen.getByText('6a+-6b+')).toBeInTheDocument();
  });

  it('attempt is outlined and send is filled', () => {
    renderLog([makeProblem({ id: 'a', frenchGrade: '6b' })]);
    expect(screen.getByTestId('attempt-button')).toHaveClass(
      'MuiButton-outlined',
      'MuiButton-colorPrimary',
    );
    expect(screen.getByTestId('send-button')).toHaveClass(
      'MuiButton-contained',
      'MuiButton-colorSuccess',
    );
  });

  it('a sent problem shows Sent and no buttons', () => {
    renderLog([makeProblem({ id: 'a', frenchGrade: '6b', send: true })]);
    expect(screen.getByText(/^Sent/)).toBeInTheDocument();
    expect(screen.queryByTestId('attempt-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('send-button')).not.toBeInTheDocument();
  });

  it('a flashed problem shows Flashed', () => {
    renderLog([makeProblem({ id: 'a', frenchGrade: '6b', flash: true })]);
    expect(screen.getByText('Flashed')).toBeInTheDocument();
    expect(screen.queryByText(/^Sent/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('send-button')).not.toBeInTheDocument();
  });

  it('sending swaps the buttons for the label', () => {
    const p = makeProblem({ id: 'a', frenchGrade: '6b' });
    const props = {
      sessionId: 's1',
      onAddProblem: vi.fn(),
      onAddAttempt: vi.fn(),
      onDeleteProblem: vi.fn(),
      projects: [] as Project[],
      onMarkProjectSent: vi.fn(),
    };
    const { rerender } = render(<QuickLog {...props} problems={[p]} />);
    expect(screen.getByTestId('send-button')).toBeInTheDocument();
    rerender(<QuickLog {...props} problems={[{ ...p, send: true }]} />);
    expect(screen.getByText(/^Sent/)).toBeInTheDocument();
    expect(screen.queryByTestId('send-button')).not.toBeInTheDocument();
  });

  it('undo notice shows on a sent card', () => {
    render(
      <QuickLog
        sessionId="s1"
        problems={[makeProblem({ id: 'a', send: true, frenchGrade: '6b' })]}
        onAddProblem={vi.fn()}
        onAddAttempt={vi.fn()}
        onDeleteProblem={vi.fn()}
        projects={[]}
        onMarkProjectSent={vi.fn()}
        problemNotice={{ problemId: 'a', message: 'Send logged', severity: 'info' }}
      />,
    );
    expect(screen.getByText(/Send logged/)).toBeInTheDocument();
  });

  it("renders the deleted row at the problem's sorted position", () => {
    const base = {
      sessionId: 's1',
      onAddProblem: vi.fn(),
      onAddAttempt: vi.fn(),
      onDeleteProblem: vi.fn(),
      projects: [] as Project[],
      onMarkProjectSent: vi.fn(),
    };
    const newest = makeProblem({ id: 'n', name: 'Newest', createdAt: '2025-01-02T12:00:00.000Z' });
    const oldest = makeProblem({ id: 'o', name: 'Oldest', createdAt: '2025-01-02T08:00:00.000Z' });
    const gone = makeProblem({ id: 'g', name: 'Gone', createdAt: '2025-01-02T10:00:00.000Z' });
    const notice = {
      message: 'Problem deleted',
      severity: 'info' as const,
      problem: gone,
    };
    const { rerender } = render(
      <QuickLog {...base} problems={[newest, oldest]} deletedNotice={notice} />,
    );
    const items = Array.from(screen.getByRole('list').children);
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Newest');
    expect(items[1]).toHaveTextContent('Problem deleted');
    expect(items[2]).toHaveTextContent('Oldest');

    // After undo the live list holds the id again, so the snapshot is skipped.
    rerender(<QuickLog {...base} problems={[newest, gone, oldest]} deletedNotice={notice} />);
    expect(screen.queryByText('Problem deleted')).not.toBeInTheDocument();
    expect(screen.getByText('Gone')).toBeInTheDocument();
  });

  it('lists problems newest first', () => {
    renderLog([
      makeProblem({ id: 'a', name: 'Old', createdAt: '2025-01-02T10:00:00.000Z' }),
      makeProblem({ id: 'b', name: 'New', createdAt: '2025-01-02T12:00:00.000Z' }),
    ]);
    const names = screen.getAllByText(/^(Old|New)$/).map((n) => n.textContent);
    expect(names).toEqual(['New', 'Old']);
  });

  it('a problem added later renders first', () => {
    const props = {
      sessionId: 's1',
      onAddProblem: vi.fn(),
      onAddAttempt: vi.fn(),
      onDeleteProblem: vi.fn(),
      projects: [] as Project[],
      onMarkProjectSent: vi.fn(),
    };
    const a = makeProblem({ id: 'a', name: 'Old', createdAt: '2025-01-02T10:00:00.000Z' });
    const b = makeProblem({ id: 'b', name: 'New', createdAt: '2025-01-02T12:00:00.000Z' });
    const { rerender } = render(<QuickLog {...props} problems={[a]} />);
    rerender(<QuickLog {...props} problems={[a, b]} />);
    const names = screen.getAllByText(/^(Old|New)$/).map((n) => n.textContent);
    expect(names).toEqual(['New', 'Old']);
  });

  it('completed problems go below active ones', () => {
    renderLog([
      makeProblem({ id: 'a', name: 'DoneNew', send: true, createdAt: '2025-01-02T12:00:00.000Z' }),
      makeProblem({ id: 'b', name: 'ActiveOld', createdAt: '2025-01-02T10:00:00.000Z' }),
      makeProblem({
        id: 'c',
        name: 'FlashNew',
        flash: true,
        createdAt: '2025-01-02T13:00:00.000Z',
      }),
    ]);
    const names = screen.getAllByText(/^(DoneNew|ActiveOld|FlashNew)$/).map((n) => n.textContent);
    expect(names).toEqual(['ActiveOld', 'FlashNew', 'DoneNew']);
  });

  it('completed problems keep added order among themselves', () => {
    renderLog([
      makeProblem({ id: 'a', name: 'First', send: true, createdAt: '2025-01-02T10:00:00.000Z' }),
      makeProblem({ id: 'b', name: 'Second', flash: true, createdAt: '2025-01-02T12:00:00.000Z' }),
    ]);
    const names = screen.getAllByText(/^(First|Second)$/).map((n) => n.textContent);
    expect(names).toEqual(['Second', 'First']);
  });

  it('delete calls onDeleteProblem without a dialog', () => {
    const onDeleteProblem = vi.fn();
    render(
      <QuickLog
        sessionId="s1"
        problems={[makeProblem({ id: 'a', name: 'Crimpy', send: true })]}
        onAddProblem={vi.fn()}
        onAddAttempt={vi.fn()}
        onDeleteProblem={onDeleteProblem}
        projects={[]}
        onMarkProjectSent={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete Crimpy' }));
    expect(onDeleteProblem).toHaveBeenCalledWith('a');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('no one-tap add button', () => {
    renderLog([makeProblem({ id: 'a', frenchGrade: '6b' })]);
    expect(screen.queryByRole('button', { name: /^Add (?!Problem)/ })).not.toBeInTheDocument();
  });

  it('list animation off under reduce, on otherwise', () => {
    localStorage.setItem('matside.reduceMotion', 'on');
    const { unmount } = render(
      <AppThemeProvider>
        <QuickLog
          sessionId="s1"
          problems={[]}
          onAddProblem={vi.fn()}
          onAddAttempt={vi.fn()}
          onDeleteProblem={vi.fn()}
          projects={[]}
          onMarkProjectSent={vi.fn()}
        />
      </AppThemeProvider>,
    );
    expect(setListAnimated).toHaveBeenCalledWith(false);
    expect(setListAnimated).not.toHaveBeenCalledWith(true);
    unmount();
    setListAnimated.mockClear();
    localStorage.setItem('matside.reduceMotion', 'off');
    render(
      <AppThemeProvider>
        <QuickLog
          sessionId="s1"
          problems={[]}
          onAddProblem={vi.fn()}
          onAddAttempt={vi.fn()}
          onDeleteProblem={vi.fn()}
          projects={[]}
          onMarkProjectSent={vi.fn()}
        />
      </AppThemeProvider>,
    );
    expect(setListAnimated).toHaveBeenCalledWith(true);
    expect(setListAnimated).not.toHaveBeenCalledWith(false);
    localStorage.removeItem('matside.reduceMotion');
  });
});

describe('QuickLog projects', () => {
  const project: Project = {
    id: 'pr1',
    name: 'Moon',
    frenchGrade: '7a',
    colorGrade: '',
    status: 'projecting',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  };

  const scrollIntoView = vi.fn<(options?: ScrollIntoViewOptions) => void>();

  beforeEach(() => {
    mockHistory.mockReset();
    mockHistory.mockReturnValue([]);
    scrollIntoView.mockReset();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
  });

  const renderProjects = (
    problems: SessionProblem[] = [],
    projects: Project[] = [project],
    handlers: {
      onAddProblem?: (p: Omit<SessionProblem, 'id' | 'attempts'>) => void;
      onMarkProjectSent?: (id: string) => void;
    } = {},
  ) =>
    render(
      <QuickLog
        sessionId="s1"
        problems={problems}
        onAddProblem={handlers.onAddProblem ?? vi.fn()}
        onAddAttempt={vi.fn()}
        onDeleteProblem={vi.fn()}
        projects={projects}
        onMarkProjectSent={handlers.onMarkProjectSent ?? vi.fn()}
      />,
    );

  const pick = (dialog: HTMLElement, name: string) => {
    const input = within(dialog).getByRole('combobox', { name: 'Log a project' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('option', { name: new RegExp(name) }));
  };

  it('logs a project', () => {
    const onAddProblem = vi.fn<(p: Omit<SessionProblem, 'id' | 'attempts'>) => void>();
    renderProjects([], [project], { onAddProblem });
    const dialog = openDialog();
    pick(dialog, 'Moon');
    expect(within(dialog).getByLabelText('Problem Name')).toHaveValue('Moon');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(onAddProblem).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Moon', frenchGrade: '7a', projectId: 'pr1' }),
    );
  });

  it('hides the picker with no open projects', () => {
    renderProjects([], []);
    const dialog = openDialog();
    expect(within(dialog).queryByRole('combobox', { name: 'Log a project' })).toBeNull();
  });

  it('a project logged twice reuses its row', () => {
    const onAddProblem = vi.fn();
    renderProjects([makeProblem({ id: 'row1', name: 'Moon', projectId: 'pr1' })], [project], {
      onAddProblem,
    });
    const dialog = openDialog();
    pick(dialog, 'Moon');
    expect(onAddProblem).not.toHaveBeenCalled();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.textContent).toContain('Moon');
  });

  it('offers mark sent on a project send', () => {
    const onMarkProjectSent = vi.fn<(id: string) => void>();
    renderProjects([makeProblem({ id: 'row1', projectId: 'pr1', send: true })], [project], {
      onMarkProjectSent,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mark project sent' }));
    expect(onMarkProjectSent).toHaveBeenCalledWith('pr1');
  });

  it('no mark sent before a send', () => {
    renderProjects([makeProblem({ id: 'row1', projectId: 'pr1' })]);
    expect(screen.queryByRole('button', { name: 'Mark project sent' })).toBeNull();
  });

  it('no mark sent once the project is no longer open', () => {
    renderProjects([makeProblem({ id: 'row1', projectId: 'pr1', send: true })], []);
    expect(screen.queryByRole('button', { name: 'Mark project sent' })).toBeNull();
  });
});
