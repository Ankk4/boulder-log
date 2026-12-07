import { useEffect, useRef, useState } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
  Typography,
  List,
  ListItem,
  Paper,
  IconButton,
  Chip,
  Fade,
  alpha,
} from '@mui/material';
import {
  Add as AddIcon,
  Check as CheckIcon,
  DeleteOutlined as DeleteIcon,
  Star as StarIcon,
} from '@mui/icons-material';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import GradePicker from './GradePicker';
import InlineNotice from './InlineNotice';
import type { Notice } from './InlineNotice';
import { useProblemsAtGrade } from '../db/index';
import { colorGrades, colorRange } from '../utils/grades';
import { autoName, gradeLabel, lastUsedGrades, summarizeLastTime } from '../utils/problemDefaults';
import { AttemptType } from '../types';
import type { Project, SessionProblem } from '../types';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { LIMITS, sanitizeGrade, sanitizeProblemName } from '../utils/validation';

interface QuickLogProps {
  sessionId: string;
  problems: SessionProblem[];
  onAddProblem: (problem: Omit<SessionProblem, 'id' | 'attempts'>) => void;
  onAddAttempt: (problemId: string, type: AttemptType) => void;
  onDeleteProblem: (problemId: string) => void;
  problemNotice?: Notice & { problemId: string };
  addNotice?: Notice;
  deletedNotice?: Notice & { problem: SessionProblem };
  /** Open (wishlist or projecting) projects. */
  projects: Project[];
  onMarkProjectSent: (projectId: string) => void;
}

const QuickLog = ({
  sessionId,
  problems,
  projects,
  onMarkProjectSent,
  onAddProblem,
  onAddAttempt,
  onDeleteProblem,
  problemNotice,
  addNotice,
  deletedNotice,
}: QuickLogProps) => {
  const [isAddingProblem, setIsAddingProblem] = useState(false);
  const [newProblemName, setNewProblemName] = useState('');
  const [newFrenchGrade, setNewFrenchGrade] = useState('');
  const [newColorGrade, setNewColorGrade] = useState('');
  const [pickedProject, setPickedProject] = useState<Project | null>(null);
  // A fresh object per request, so asking for the same row twice runs the effect twice.
  const [focusRequest, setFocusRequest] = useState<{ id: string } | null>(null);
  const rowRefs = useRef(new Map<string, HTMLElement>());

  const { reduce } = useReducedMotion();
  useEffect(() => {
    if (!focusRequest) return;
    const row = rowRefs.current.get(focusRequest.id);
    if (row) {
      row.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      row.focus();
    }
  }, [focusRequest, reduce]);
  // The in-app setting decides, not the library's own OS check.
  const [listRef, setListAnimated] = useAutoAnimate<HTMLUListElement>({
    disrespectUserMotionPreference: true,
  });
  useEffect(() => {
    setListAnimated(!reduce);
  }, [reduce, setListAnimated]);

  const label = gradeLabel({ frenchGrade: newFrenchGrade, colorGrade: newColorGrade });
  const history = useProblemsAtGrade(label);
  const lastTime = label && history ? summarizeLastTime(history, sessionId, label) : null;

  const openDialog = () => {
    const french = last?.frenchGrade ?? '';
    setNewFrenchGrade(french);
    setNewColorGrade(french ? '' : (last?.colorGrade ?? ''));
    setNewProblemName('');
    setPickedProject(null);
    setIsAddingProblem(true);
  };

  const pickProject = (project: Project | null) => {
    setPickedProject(project);
    if (!project) return;
    const existing = problems.find((p) => p.projectId === project.id);
    if (existing) {
      setIsAddingProblem(false);
      setFocusRequest({ id: existing.id });
      return;
    }
    setNewProblemName(project.name);
    setNewFrenchGrade(project.frenchGrade);
    setNewColorGrade(project.frenchGrade ? '' : project.colorGrade);
  };

  const last = lastUsedGrades(problems);

  // After undo the live list holds the id again, so the snapshot is skipped.
  const snapshotNotice =
    deletedNotice && !problems.some((p) => p.id === deletedNotice.problem.id)
      ? deletedNotice
      : undefined;

  const handleAddProblem = () => {
    const frenchGrade = sanitizeGrade(newFrenchGrade);
    const colorGrade = frenchGrade ? '' : sanitizeGrade(newColorGrade);
    const gradeText = gradeLabel({ frenchGrade, colorGrade });
    const name = sanitizeProblemName(newProblemName) || autoName(problems, gradeText);

    if (gradeText) {
      if (import.meta.env.DEV) {
        console.log('QuickLog: Adding new problem');
        console.log('Name:', name);
        console.log('French Grade:', frenchGrade);
        console.log('Color Grade:', colorGrade);
      }

      onAddProblem({
        name,
        frenchGrade,
        colorGrade,
        sessionId,
        createdAt: new Date().toISOString(),
        flash: false,
        send: false,
        ...(pickedProject && { projectId: pickedProject.id }),
      });

      setNewProblemName('');
      setNewFrenchGrade('');
      setNewColorGrade('');
      setIsAddingProblem(false);
    } else if (import.meta.env.DEV) {
      console.log('QuickLog: Missing required fields');
    }
  };

  return (
    <Box>
      <Stack
        direction="row"
        sx={{
          gap: 1,
          mb: 2,
          py: 1,
          position: { xs: 'sticky', md: 'static' },
          bottom: 'calc(56px + env(safe-area-inset-bottom))',
          bgcolor: 'inherit',
          backgroundImage: 'inherit',
          zIndex: 1,
        }}
      >
        <Button
          variant="contained"
          fullWidth
          startIcon={<AddIcon />}
          onClick={openDialog}
          sx={{ minHeight: 48 }}
        >
          Add Problem
        </Button>
      </Stack>
      {addNotice && (
        <Box sx={{ mb: 2 }}>
          <InlineNotice {...addNotice} />
        </Box>
      )}

      <List ref={listRef}>
        {[...problems, ...(snapshotNotice ? [snapshotNotice.problem] : [])]
          .sort(
            (x, y) =>
              Number(x.flash || x.send) - Number(y.flash || y.send) ||
              y.createdAt.localeCompare(x.createdAt),
          )
          .map((problem) => {
            if (snapshotNotice && problem.id === snapshotNotice.problem.id) {
              const { problem: _snapshot, ...notice } = snapshotNotice;
              return (
                <ListItem key={problem.id} disablePadding sx={{ display: 'block', mb: 2 }}>
                  <InlineNotice {...notice} />
                </ListItem>
              );
            }
            const attemptCount = problem.attempts.length;
            const done = problem.flash || problem.send;
            return (
              <Paper
                key={problem.id}
                tabIndex={-1}
                ref={(el: HTMLDivElement | null) => {
                  if (el) rowRefs.current.set(problem.id, el);
                  else rowRefs.current.delete(problem.id);
                }}
                sx={(theme) => ({
                  mb: 2,
                  p: 1.5,
                  transition: reduce ? undefined : 'background-color 200ms ease',
                  ...(done && {
                    backgroundColor: alpha(theme.palette.success.main, 0.12),
                  }),
                })}
              >
                <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
                  <Stack
                    direction="row"
                    sx={{ gap: 1, alignItems: 'center', flex: 1, minWidth: 0 }}
                  >
                    {(problem.frenchGrade || problem.colorGrade) && (
                      <Stack
                        direction="row"
                        sx={{ gap: 1, alignItems: 'center', flexShrink: 0, flexWrap: 'nowrap' }}
                      >
                        {problem.frenchGrade && (
                          <Typography variant="body2" color="text.secondary" noWrap>
                            {problem.frenchGrade}
                          </Typography>
                        )}
                        {problem.colorGrade && (
                          <Stack direction="row" sx={{ gap: 0.75, alignItems: 'center' }}>
                            <Box
                              component="span"
                              aria-hidden="true"
                              data-testid={`grade-swatch-${problem.colorGrade}`}
                              sx={{
                                width: 14,
                                height: 14,
                                flexShrink: 0,
                                backgroundColor: colorGrades.find(
                                  (c) => c.name === problem.colorGrade,
                                )?.color,
                                borderRadius: '3px',
                                border: 1,
                                borderColor: 'text.secondary',
                              }}
                            />
                            <Typography variant="body2" color="text.secondary" noWrap>
                              {colorRange(problem.colorGrade)}
                            </Typography>
                          </Stack>
                        )}
                      </Stack>
                    )}
                    <Typography variant="subtitle1" noWrap sx={{ minWidth: 0 }}>
                      {problem.name}
                    </Typography>
                  </Stack>
                  <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexShrink: 0 }}>
                    {done && (
                      <Fade in appear>
                        <Chip
                          size="small"
                          color="success"
                          icon={problem.flash ? <StarIcon /> : <CheckIcon />}
                          label={problem.flash ? 'Flashed' : `Sent · ${String(attemptCount)}`}
                          sx={{ flexShrink: 0, '& .MuiChip-icon': { color: 'secondary.main' } }}
                        />
                      </Fade>
                    )}
                    <IconButton
                      aria-label={`Delete ${problem.name}`}
                      onClick={() => {
                        onDeleteProblem(problem.id);
                      }}
                      sx={{
                        width: 48,
                        height: 48,
                        flexShrink: 0,
                        my: -1,
                        color: 'text.secondary',
                      }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Stack>
                </Stack>
                {!done && (
                  <Stack direction="row" sx={{ gap: 1, mt: 1 }}>
                    <Button
                      variant="outlined"
                      color="primary"
                      aria-label={`Attempt, ${String(attemptCount)} ${attemptCount === 1 ? 'attempt' : 'attempts'}`}
                      endIcon={
                        <Box
                          component="span"
                          key={attemptCount}
                          data-testid="attempt-count"
                          sx={{
                            display: 'inline-block',
                            ...(!reduce &&
                              attemptCount > 0 && {
                                animation: 'attempt-bump 150ms ease-out',
                                '@keyframes attempt-bump': {
                                  '0%': { transform: 'scale(1)' },
                                  '50%': { transform: 'scale(1.2)' },
                                  '100%': { transform: 'scale(1)' },
                                },
                              }),
                            bgcolor: 'primary.main',
                            color: 'primary.contrastText',
                            borderRadius: 4,
                            px: 0.75,
                            minWidth: 20,
                            '&&': { fontSize: '0.75rem' },
                            lineHeight: '20px',
                          }}
                        >
                          {attemptCount}
                        </Box>
                      }
                      onClick={() => {
                        onAddAttempt(problem.id, AttemptType.ATTEMPT);
                      }}
                      sx={{ minHeight: 48, flex: 1, minWidth: 0 }}
                      data-testid="attempt-button"
                    >
                      Attempt
                    </Button>
                    <Button
                      variant="contained"
                      color="success"
                      onClick={() => {
                        onAddAttempt(
                          problem.id,
                          attemptCount === 0 ? AttemptType.FLASH : AttemptType.SEND,
                        );
                      }}
                      sx={{ minHeight: 48, flex: 1, minWidth: 0 }}
                      data-testid="send-button"
                    >
                      Send
                    </Button>
                  </Stack>
                )}
                {done && problem.projectId && projects.some((p) => p.id === problem.projectId) && (
                  <Button
                    variant="outlined"
                    color="success"
                    fullWidth
                    onClick={() => {
                      if (problem.projectId) onMarkProjectSent(problem.projectId);
                    }}
                    sx={{ minHeight: 48, mt: 1 }}
                  >
                    Mark project sent
                  </Button>
                )}
                {problemNotice?.problemId === problem.id && <InlineNotice {...problemNotice} />}
              </Paper>
            );
          })}
      </List>

      <Dialog
        open={isAddingProblem}
        onClose={() => {
          setIsAddingProblem(false);
        }}
      >
        <DialogTitle>Add New Problem</DialogTitle>
        <DialogContent>
          {projects.length > 0 && (
            <Autocomplete
              options={projects}
              value={pickedProject}
              getOptionLabel={(p) => `${p.name} (${gradeLabel(p)})`}
              onChange={(_event, value) => {
                pickProject(value);
              }}
              renderInput={(params) => (
                <TextField {...params} margin="dense" label="Log a project" />
              )}
              sx={{ mb: 2 }}
            />
          )}
          <TextField
            margin="dense"
            label="Problem Name"
            fullWidth
            value={newProblemName}
            slotProps={{ htmlInput: { maxLength: LIMITS.problemName } }}
            onChange={(e) => {
              setNewProblemName(e.target.value);
            }}
            sx={{ mb: 2 }}
          />
          <GradePicker
            frenchGrade={newFrenchGrade}
            colorGrade={newColorGrade}
            onFrenchGradeChange={setNewFrenchGrade}
            onColorGradeChange={setNewColorGrade}
          />
          {lastTime && (
            <Typography variant="body2" sx={{ mt: 2 }}>
              {`Last time at ${lastTime.label} (${lastTime.date}): ${String(lastTime.count)} problems, ${String(lastTime.sent)} sent, ${String(lastTime.flashed)} flashed`}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setIsAddingProblem(false);
            }}
          >
            Cancel
          </Button>
          <Button onClick={handleAddProblem} variant="contained" disabled={!label}>
            Add
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default QuickLog;
