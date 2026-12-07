import { useState } from 'react';
import { useSearchParams } from 'react-router';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import PageHeader from '../components/PageHeader';
import PastSessionsList from '../components/PastSessionsList';
import SessionCalendar from '../components/SessionCalendar';
import { useSessionsSince } from '../db/index';
import { weekStart } from '../utils/weekStats';

type Layout = 'list' | 'calendar';

function CalendarLayout() {
  const [now] = useState(() => new Date());
  const [month, setMonth] = useState(now);
  const gridStart = weekStart(new Date(month.getFullYear(), month.getMonth(), 1));
  const lastWeek = weekStart(now);
  lastWeek.setDate(lastWeek.getDate() - 7);
  const since = new Date(Math.min(gridStart.getTime(), lastWeek.getTime()));
  const sessions = useSessionsSince(since.toISOString());

  if (sessions === undefined) return null;
  return <SessionCalendar sessions={sessions} now={now} month={month} onMonthChange={setMonth} />;
}

export default function History() {
  const [params, setParams] = useSearchParams();
  const layout: Layout = params.get('layout') === 'calendar' ? 'calendar' : 'list';

  const onLayout = (_e: unknown, value: Layout | null) => {
    if (value === null) return;
    const next = new URLSearchParams(params);
    if (value === 'calendar') next.set('layout', 'calendar');
    else next.delete('layout');
    setParams(next);
  };

  return (
    <>
      <PageHeader title="History" />
      <ToggleButtonGroup
        exclusive
        size="small"
        value={layout}
        onChange={onLayout}
        aria-label="Layout"
        sx={{ mb: 2 }}
      >
        <ToggleButton value="list">List</ToggleButton>
        <ToggleButton value="calendar">Calendar</ToggleButton>
      </ToggleButtonGroup>
      {layout === 'calendar' ? <CalendarLayout /> : <PastSessionsList />}
    </>
  );
}
