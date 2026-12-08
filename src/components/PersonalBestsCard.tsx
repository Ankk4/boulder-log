import { List, ListItemButton, ListItemText, Paper, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import type { Bests } from '../utils/personalBests';

const rows = [
  ['french', 'flash', 'French flash'],
  ['french', 'send', 'French send'],
  ['colour', 'flash', 'Colour flash'],
  ['colour', 'send', 'Colour send'],
] as const;

export default function PersonalBestsCard({ bests }: { bests: Bests }) {
  const items = rows.flatMap(([scale, kind, label]) => {
    const best = bests[scale][kind];
    return best ? [{ label, best }] : [];
  });
  if (items.length === 0) return null;

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" component="h3">
        Personal bests
      </Typography>
      <List disablePadding>
        {items.map(({ label, best }) => (
          <ListItemButton key={label} component={RouterLink} to={`/sessions/${best.sessionId}`}>
            <ListItemText
              primary={`${label}: ${best.grade}`}
              secondary={new Date(best.date).toLocaleDateString()}
            />
          </ListItemButton>
        ))}
      </List>
    </Paper>
  );
}
