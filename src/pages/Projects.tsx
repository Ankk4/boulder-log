import { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { DeleteOutlined as DeleteIcon, EditOutlined as EditIcon } from '@mui/icons-material';
import GradePicker from '../components/GradePicker';
import InlineNotice from '../components/InlineNotice';
import PageHeader from '../components/PageHeader';
import { db, useProjectProblems, useProjects } from '../db/index';
import type { Project } from '../types';
import { formatProjectStats, projectStats, STATUS_ORDER } from '../utils/projects';
import { sanitizeGrade, sanitizeNotes, sanitizeProblemName } from '../utils/validation';

type Status = Project['status'];

const STATUS_LABELS: Record<Status, string> = {
  projecting: 'Projecting',
  wishlist: 'Wishlist',
  sent: 'Sent',
  shelved: 'Shelved',
};

interface FormState {
  id: string | null;
  name: string;
  frenchGrade: string;
  colorGrade: string;
  gym: string;
  notes: string;
}

const emptyForm: FormState = {
  id: null,
  name: '',
  frenchGrade: '',
  colorGrade: '',
  gym: '',
  notes: '',
};

interface NoticeState {
  message: string;
  onUndo?: () => void;
}

export default function Projects() {
  const projects = useProjects();
  const linked = useProjectProblems();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  if (!projects || !linked) return null;

  const save = async () => {
    const name = sanitizeProblemName(form.name);
    if (!name) return;
    const now = new Date().toISOString();
    const gym = sanitizeProblemName(form.gym);
    const notes = sanitizeNotes(form.notes);
    const fields = {
      name,
      frenchGrade: sanitizeGrade(form.frenchGrade),
      colorGrade: sanitizeGrade(form.colorGrade),
      gym: gym || undefined,
      notes: notes || undefined,
      updatedAt: now,
    };
    if (form.id) {
      await db.projects.update(form.id, fields);
    } else {
      await db.projects.add({
        id: crypto.randomUUID(),
        status: 'wishlist',
        createdAt: now,
        ...fields,
      });
    }
    setForm(emptyForm);
  };

  const changeStatus = async (project: Project, status: Status) => {
    await db.projects.update(project.id, { status, updatedAt: new Date().toISOString() });
  };

  const remove = async (project: Project) => {
    let problemIds: string[] = [];
    await db.transaction('rw', db.projects, db.problems, async () => {
      const rows = await db.problems.where('projectId').equals(project.id).toArray();
      problemIds = rows.map((p) => p.id);
      await db.projects.delete(project.id);
      await db.problems
        .where('projectId')
        .equals(project.id)
        .modify((p) => {
          delete p.projectId;
        });
    });
    if (form.id === project.id) setForm(emptyForm);
    setNotice({
      message: `Deleted ${project.name}`,
      onUndo: () => {
        void db
          .transaction('rw', db.projects, db.problems, async () => {
            await db.projects.put(project);
            for (const id of problemIds) {
              await db.problems.update(id, { projectId: project.id });
            }
          })
          .then(() => {
            setNotice(null);
          });
      },
    });
  };

  const edit = (project: Project) => {
    setForm({
      id: project.id,
      name: project.name,
      frenchGrade: project.frenchGrade,
      colorGrade: project.colorGrade,
      gym: project.gym ?? '',
      notes: project.notes ?? '',
    });
  };

  return (
    <Box>
      <PageHeader title="Projects" />

      <Stack spacing={2} sx={{ mb: 3 }}>
        <TextField
          label="Name"
          value={form.name}
          onChange={(e) => {
            setForm({ ...form, name: e.target.value });
          }}
          fullWidth
        />
        <GradePicker
          frenchGrade={form.frenchGrade}
          colorGrade={form.colorGrade}
          onFrenchGradeChange={(frenchGrade) => {
            setForm((f) => ({ ...f, frenchGrade }));
          }}
          onColorGradeChange={(colorGrade) => {
            setForm((f) => ({ ...f, colorGrade }));
          }}
        />
        <TextField
          label="Gym"
          value={form.gym}
          onChange={(e) => {
            setForm({ ...form, gym: e.target.value });
          }}
          fullWidth
        />
        <TextField
          label="Notes"
          value={form.notes}
          onChange={(e) => {
            setForm({ ...form, notes: e.target.value });
          }}
          multiline
          fullWidth
        />
        <Stack direction="row" spacing={1}>
          <Button
            variant="contained"
            disabled={!sanitizeProblemName(form.name)}
            onClick={() => {
              void save();
            }}
            sx={{ minHeight: 48 }}
          >
            {form.id ? 'Save project' : 'Add project'}
          </Button>
          {form.id ? (
            <Button
              onClick={() => {
                setForm(emptyForm);
              }}
              sx={{ minHeight: 48 }}
            >
              Cancel
            </Button>
          ) : null}
        </Stack>
      </Stack>

      {notice ? (
        <InlineNotice message={notice.message} severity="info" onUndo={notice.onUndo} />
      ) : null}

      {projects.length === 0 ? (
        <Typography color="text.secondary">No projects yet.</Typography>
      ) : null}

      {STATUS_ORDER.map((status) => {
        const group = projects.filter((p) => p.status === status);
        if (group.length === 0) return null;
        return (
          <Box key={status} component="section" sx={{ mt: 2 }}>
            <Typography variant="h6" component="h3" sx={{ mb: 1 }}>
              {STATUS_LABELS[status]}
            </Typography>
            <Stack spacing={1}>
              {group.map((project) => (
                <Card key={project.id} variant="outlined">
                  <CardContent>
                    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="subtitle1">{project.name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {[project.frenchGrade, project.colorGrade, project.gym]
                            .filter(Boolean)
                            .join(' · ')}
                        </Typography>
                        <Typography variant="body2">
                          {formatProjectStats(projectStats(project, linked))}
                        </Typography>
                      </Box>
                      <IconButton
                        aria-label={`Edit ${project.name}`}
                        onClick={() => {
                          edit(project);
                        }}
                        sx={{ width: 48, height: 48 }}
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        aria-label={`Delete ${project.name}`}
                        onClick={() => {
                          void remove(project);
                        }}
                        sx={{ width: 48, height: 48 }}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Stack>
                    <TextField
                      select
                      size="small"
                      label="Status"
                      value={project.status}
                      onChange={(e) => {
                        void changeStatus(project, e.target.value as Status);
                      }}
                      slotProps={{
                        select: { native: true },
                        htmlInput: { 'aria-label': `Status of ${project.name}` },
                      }}
                      sx={{ mt: 1 }}
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </TextField>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          </Box>
        );
      })}
    </Box>
  );
}
