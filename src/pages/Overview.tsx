import { useState } from 'react';
import { Button, Link, Paper, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import QuickStatsCard from '../components/QuickStatsCard';
import ProjectsCard from '../components/ProjectsCard';
import PageHeader from '../components/PageHeader';
import SessionCalendar from '../components/SessionCalendar';
import PersonalBestsCard from '../components/PersonalBestsCard';
import { useCompletedProblems, useCurrentSession, useSessionsSince } from '../db';
import { personalBests } from '../utils/personalBests';
import { monthGrid } from '../utils/weekly';

const PLACEHOLDERS = ['Streak'];

function CalendarCard() {
  const [now] = useState(() => new Date());
  const firstDay = monthGrid(now.getFullYear(), now.getMonth())[0]?.[0] ?? now;
  const sessions = useSessionsSince(firstDay.toISOString());

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" component="h3">
        Calendar
      </Typography>
      {sessions !== undefined && (
        <>
          <SessionCalendar sessions={sessions} now={now} month={now} compact />
          <Link component={RouterLink} to="/history?layout=calendar">
            Open calendar
          </Link>
        </>
      )}
    </Paper>
  );
}

export default function Overview() {
  const session = useCurrentSession();
  const problems = useCompletedProblems();

  return (
    <>
      <PageHeader title="Overview" />
      <Stack spacing={2}>
        {session !== undefined && (
          <Paper sx={{ p: 2 }}>
            <Button variant="contained" component={RouterLink} to="/session">
              {session === null ? 'Start session' : 'Resume session'}
            </Button>
          </Paper>
        )}
        <CalendarCard />
        {PLACEHOLDERS.map((title) => (
          <Paper key={title} sx={{ p: 2 }}>
            <Typography variant="h6" component="h3">
              {title}
            </Typography>
            <Typography color="text.secondary">Coming soon</Typography>
          </Paper>
        ))}
        <ProjectsCard />
        <QuickStatsCard />
        {problems !== undefined && <PersonalBestsCard bests={personalBests(problems)} />}
      </Stack>
    </>
  );
}
