import { Button, List, ListItem, ListItemText, Paper, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import { useProjects } from '../db';

const MAX_SHOWN = 5;

export default function ProjectsCard() {
  const projects = useProjects();
  if (projects === undefined) return null;

  const projecting = projects
    .filter((p) => p.status === 'projecting')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_SHOWN);

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" component="h3">
        Projects
      </Typography>
      {projecting.length === 0 ? (
        <Typography color="text.secondary">No projects in progress</Typography>
      ) : (
        <List dense disablePadding>
          {projecting.map((p) => (
            <ListItem key={p.id} disableGutters>
              <ListItemText primary={p.name} secondary={p.frenchGrade} />
            </ListItem>
          ))}
        </List>
      )}
      <Button component={RouterLink} to="/projects">
        All projects
      </Button>
    </Paper>
  );
}
