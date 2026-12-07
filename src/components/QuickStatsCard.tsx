import { useEffect, useMemo, useState } from 'react';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { useSessionsSince } from '../db/index';
import { colorRange } from '../utils/grades';
import { weekStart, weekStats } from '../utils/weekStats';
import WeekBars from './WeekBars';

const PAST_WEEKS = 8;
const REFRESH_MS = 60_000;

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const usualText = (range: { low: number; high: number } | null) =>
  range ? ` · usual ${String(range.low)}–${String(range.high)}` : '';

export default function QuickStatsCard() {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
    }, REFRESH_MS);
    return () => {
      clearInterval(id);
    };
  }, []);

  const since = useMemo(() => {
    const d = weekStart(new Date(now));
    d.setDate(d.getDate() - 7 * PAST_WEEKS);
    return d.toISOString();
  }, [now]);

  const sessions = useSessionsSince(since);
  const stats = useMemo(
    () => (sessions ? weekStats(sessions, new Date(now)) : null),
    [sessions, now],
  );

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" component="h3">
        Quick stats
      </Typography>
      {stats && (
        <Stack spacing={1} sx={{ mt: 1 }}>
          <WeekBars days={stats.days} today={new Date(now)} />
          <Typography>
            <Box component="strong">{stats.sessions}</Box>{' '}
            {plural(stats.sessions, 'session', 'sessions')}
            <Typography component="span" color="text.secondary">
              {usualText(stats.usualSessions)}
            </Typography>
          </Typography>
          <Typography>
            <Box component="strong">{stats.sends}</Box> {plural(stats.sends, 'send', 'sends')}
            {stats.flashes > 0 && (
              <>
                {' · '}
                {stats.flashes} {plural(stats.flashes, 'flash', 'flashes')}
              </>
            )}
            <Typography component="span" color="text.secondary">
              {usualText(stats.usualSends)}
            </Typography>
          </Typography>
          <Typography>
            {stats.hardest ? (
              <>
                Hardest <Box component="strong">{stats.hardest.grade}</Box>
                {stats.hardest.scale === 'colour' && ` · ${colorRange(stats.hardest.grade)}`}
              </>
            ) : (
              'No sends yet this week'
            )}
          </Typography>
        </Stack>
      )}
    </Paper>
  );
}
