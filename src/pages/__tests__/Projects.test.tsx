import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import Projects from '../Projects';
import { db, useProjectProblems, useProjects } from '../../db/index';
import type { Project, SessionProblem } from '../../types';

const { mockDb, mockUseProjects, mockUseProjectProblems, modify, equals, toArray } = vi.hoisted(
  () => {
    const toArray = vi.fn<() => Promise<SessionProblem[]>>();
    const modify = vi.fn<(fn: (p: SessionProblem) => void) => Promise<number>>();
    const equals = vi.fn<(key: string) => { toArray: typeof toArray; modify: typeof modify }>();
    return {
      toArray,
      modify,
      equals,
      mockUseProjects: vi.fn<typeof useProjects>(),
      mockUseProjectProblems: vi.fn<typeof useProjectProblems>(),
      mockDb: {
        projects: {
          add: vi.fn<typeof db.projects.add>(),
          update: vi.fn<typeof db.projects.update>(),
          delete: vi.fn<typeof db.projects.delete>(),
          put: vi.fn<typeof db.projects.put>(),
        },
        problems: {
          where: vi.fn<typeof db.problems.where>(),
          update: vi.fn<typeof db.problems.update>(),
        },
        transaction: vi.fn<typeof db.transaction>(),
      },
    };
  },
);

vi.mock('../../db/index', () => ({
  db: mockDb,
  useProjects: mockUseProjects,
  useProjectProblems: mockUseProjectProblems,
}));

const project = (overrides: Partial<Project> = {}): Project => ({
  id: 'pr1',
  name: 'Red arete',
  frenchGrade: '6A',
  colorGrade: '',
  status: 'projecting',
  createdAt: '2024-01-01T10:00:00.000Z',
  updatedAt: '2024-01-01T10:00:00.000Z',
  ...overrides,
});

const problem = (overrides: Partial<SessionProblem> = {}): SessionProblem => ({
  id: 'x1',
  name: 'Red arete',
  frenchGrade: '6A',
  colorGrade: '',
  attempts: [],
  sessionId: 's1',
  createdAt: '2024-01-02T10:00:00.000Z',
  projectId: 'pr1',
  ...overrides,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <Projects />
    </MemoryRouter>,
  );

describe('Projects page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseProjects.mockReturnValue([]);
    mockUseProjectProblems.mockReturnValue([]);
    mockDb.projects.add.mockResolvedValue('id');
    mockDb.projects.update.mockResolvedValue(1);
    mockDb.projects.delete.mockResolvedValue(undefined);
    mockDb.projects.put.mockResolvedValue('id');
    mockDb.problems.update.mockResolvedValue(1);
    toArray.mockResolvedValue([problem()]);
    modify.mockResolvedValue(1);
    equals.mockReturnValue({ toArray, modify });
    mockDb.problems.where.mockReturnValue({ equals } as unknown as ReturnType<
      typeof db.problems.where
    >);
    mockDb.transaction.mockImplementation(((...args: unknown[]) => {
      const fn = args[args.length - 1] as () => Promise<unknown>;
      return fn();
    }) as unknown as typeof db.transaction);
  });

  it('renders nothing while loading', () => {
    mockUseProjects.mockReturnValue(undefined);
    const { container } = renderPage();
    expect(container).toBeEmptyDOMElement();
  });

  it('groups by status', () => {
    mockUseProjects.mockReturnValue([
      project({ id: 'a', name: 'Shelf one', status: 'shelved' }),
      project({ id: 'b', name: 'Wish one', status: 'wishlist' }),
      project({ id: 'c', name: 'Proj one', status: 'projecting' }),
    ]);
    renderPage();
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['Projecting', 'Wishlist', 'Shelved']);
    expect(screen.getByText('Proj one')).toBeInTheDocument();
  });

  it('adds a project', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: '  New one ' } });
    fireEvent.click(screen.getByRole('button', { name: '6a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
    await waitFor(() => {
      expect(mockDb.projects.add).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'New one', frenchGrade: '6a', status: 'wishlist' }),
      );
    });
  });

  it('edits a project', async () => {
    mockUseProjects.mockReturnValue([project()]);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Red arete' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Renamed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save project' }));
    await waitFor(() => {
      expect(mockDb.projects.update).toHaveBeenCalledWith(
        'pr1',
        expect.objectContaining({ name: 'Renamed' }),
      );
    });
  });

  it('changes status', async () => {
    mockUseProjects.mockReturnValue([project()]);
    renderPage();
    fireEvent.change(screen.getByLabelText('Status of Red arete'), {
      target: { value: 'shelved' },
    });
    await waitFor(() => {
      expect(mockDb.projects.update).toHaveBeenCalledWith(
        'pr1',
        expect.objectContaining({ status: 'shelved' }),
      );
    });
  });

  it('delete keeps the logged problems', async () => {
    mockUseProjects.mockReturnValue([project()]);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Red arete' }));
    await waitFor(() => {
      expect(mockDb.projects.delete).toHaveBeenCalledWith('pr1');
    });
    expect(modify).toHaveBeenCalledTimes(1);
    const row = problem();
    modify.mock.calls[0]?.[0](row);
    expect(row.projectId).toBeUndefined();
    expect(await screen.findByText('Deleted Red arete')).toBeInTheDocument();
  });

  it('undo restores a deleted project', async () => {
    const p = project();
    mockUseProjects.mockReturnValue([p]);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Red arete' }));
    const notice = await screen.findByRole('status');
    fireEvent.click(within(notice).getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(mockDb.projects.put).toHaveBeenCalledWith(p);
    });
    expect(mockDb.problems.update).toHaveBeenCalledWith('x1', { projectId: 'pr1' });
  });

  it('shows sessions to send', () => {
    mockUseProjects.mockReturnValue([project({ status: 'sent' })]);
    mockUseProjectProblems.mockReturnValue([
      problem({ id: 'a', sessionId: 's1', createdAt: '2024-01-02T10:00:00.000Z' }),
      problem({
        id: 'b',
        sessionId: 's2',
        createdAt: '2024-01-09T10:00:00.000Z',
        send: true,
      }),
    ]);
    renderPage();
    expect(screen.getByText('Sent in 2 sessions (0 attempts)')).toBeInTheDocument();
  });

  it('shows open project stats', () => {
    mockUseProjects.mockReturnValue([project()]);
    mockUseProjectProblems.mockReturnValue([problem()]);
    renderPage();
    expect(screen.getByText('1 session, 0 attempts')).toBeInTheDocument();
  });
});
