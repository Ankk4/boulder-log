import { List, ListItem, ListItemText, Typography } from '@mui/material';
import type { StrengthTest } from '../types';
import { compareToPrevious, percentBodyweight } from '../utils/strength';
import { STRENGTH_DISCLAIMER } from './StrengthTestForm';

interface StrengthTestListProps {
  tests: StrengthTest[];
}

const GRIP_LABELS: Record<StrengthTest['grip'], string> = {
  'half-crimp': 'half crimp',
  open: 'open',
  'full-crimp': 'full crimp',
};

const HANDS_LABELS: Record<StrengthTest['hands'], string> = {
  two: 'two hands',
  'one-left': 'left hand',
  'one-right': 'right hand',
};

const formatDay = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const StrengthTestList = ({ tests }: StrengthTestListProps) => {
  const sorted = [...tests].sort((a, b) => b.testedAt.localeCompare(a.testedAt));

  return (
    <>
      {sorted.length > 0 && (
        <List disablePadding>
          {sorted.map((test) => {
            const pct = percentBodyweight(test);
            const change = compareToPrevious(test, tests);
            const added = `${test.addedKg > 0 ? '+' : ''}${String(test.addedKg)} kg`;
            return (
              <ListItem key={test.id} disableGutters>
                <ListItemText
                  primary={`${formatDay(test.testedAt)}: ${pct === null ? '-' : `${pct.toFixed(1)} %BW`}`}
                  secondary={
                    <>
                      {`${String(test.bodyweightKg)} kg body, ${added}, ${String(test.edgeMm)} mm, ${GRIP_LABELS[test.grip]}, ${HANDS_LABELS[test.hands]}`}
                      {change && (
                        <>
                          <br />
                          {`${change.delta > 0 ? '+' : ''}${change.delta.toFixed(1)} %BW since ${formatDay(change.since)}`}
                        </>
                      )}
                    </>
                  }
                />
              </ListItem>
            );
          })}
        </List>
      )}
      <Typography variant="body2" color="text.secondary">
        {STRENGTH_DISCLAIMER}
      </Typography>
    </>
  );
};

export default StrengthTestList;
