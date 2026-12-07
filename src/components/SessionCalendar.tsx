import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import type { Session } from '../types';
import { SESSION_TYPES, sessionTypeLabel } from '../utils/sessionTypes';
import { isoWeekNumber, monthGrid, weekSummary } from '../utils/weekly';
import { formatMinutes, weekStart } from '../utils/weekStats';

interface Props {
  sessions: Session[];
  now: Date;
  /** Any day in the month to show. */
  month: Date;
  /** Absent: no month buttons. */
  onMonthChange?: (month: Date) => void;
  /** Hides the week summary lines. */
  compact?: boolean;
}

const MAX_MARKERS = 3;

const dayKey = (d: Date): string =>
  `${String(d.getFullYear())}-${String(d.getMonth())}-${String(d.getDate())}`;

const markerFor = (session: Session) => SESSION_TYPES.find((t) => t.id === session.type);

const timeOf = (iso: string): string =>
  new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

function Marker({ session }: { session: Session }) {
  const type = markerFor(session);
  return (
    <Box
      component="span"
      data-testid="session-marker"
      data-session-id={session.id}
      sx={{
        minWidth: 14,
        height: 14,
        px: 0.25,
        borderRadius: '7px',
        fontSize: 10,
        lineHeight: '14px',
        fontWeight: 700,
        textAlign: 'center',
        bgcolor: type ? `${type.color}.main` : 'transparent',
        color: type ? `${type.color}.contrastText` : 'text.disabled',
      }}
    >
      {type ? type.letter : '·'}
    </Box>
  );
}

function WeekLine({ label, sessions, start }: { label: string; sessions: Session[]; start: Date }) {
  const s = weekSummary(sessions, start);
  const parts = [
    `${String(s.sessions)} ${s.sessions === 1 ? 'session' : 'sessions'}`,
    formatMinutes(s.minutes),
    `${String(s.problems)} ${s.problems === 1 ? 'problem' : 'problems'}`,
    `${String(s.sends)} ${s.sends === 1 ? 'send' : 'sends'}`,
  ];
  if (s.load !== null) parts.push(`load ${String(Math.round(s.load))}`);
  return (
    <Typography variant="body2" data-testid="week-line">
      {label} (week {isoWeekNumber(start)}): {parts.join(' · ')}
    </Typography>
  );
}

export default function SessionCalendar({
  sessions,
  now,
  month,
  onMonthChange,
  compact = false,
}: Props) {
  const navigate = useNavigate();
  const [openDay, setOpenDay] = useState<string | null>(null);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const weeks = monthGrid(year, monthIndex);

  const byDay = new Map<string, Session[]>();
  for (const s of sessions) {
    const d = new Date(s.startTime);
    if (Number.isNaN(d.getTime())) continue;
    const key = dayKey(d);
    const list = byDay.get(key);
    if (list) list.push(s);
    else byDay.set(key, [s]);
  }
  for (const list of byDay.values()) list.sort((a, b) => a.startTime.localeCompare(b.startTime));

  const todayKey = dayKey(now);
  const title = new Date(year, monthIndex, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const shiftMonth = (by: number) => {
    setOpenDay(null);
    onMonthChange?.(new Date(year, monthIndex + by, 1));
  };
  const firstWeek = weeks[0];
  const weekdayHeaders = firstWeek ?? [];
  const openSessions = openDay ? (byDay.get(openDay) ?? []) : [];

  const onDayClick = (key: string, list: Session[]) => {
    const only = list[0];
    if (list.length === 1 && only) {
      void navigate(`/sessions/${only.id}`);
    } else {
      setOpenDay((cur) => (cur === key ? null : key));
    }
  };

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {onMonthChange ? (
          <IconButton
            aria-label="Previous month"
            onClick={() => {
              shiftMonth(-1);
            }}
          >
            <ChevronLeftIcon />
          </IconButton>
        ) : null}
        <Typography variant="subtitle1" component="h2" sx={{ flex: 1, textAlign: 'center' }}>
          {title}
        </Typography>
        {onMonthChange ? (
          <IconButton
            aria-label="Next month"
            onClick={() => {
              shiftMonth(1);
            }}
          >
            <ChevronRightIcon />
          </IconButton>
        ) : null}
      </Box>

      <Box
        component="table"
        sx={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', minWidth: 0 }}
      >
        <thead>
          <tr>
            <Box component="th" scope="col" sx={{ fontSize: 11, color: 'text.secondary' }}>
              Wk
            </Box>
            {weekdayHeaders.map((d) => (
              <Box
                component="th"
                scope="col"
                key={d.getDay()}
                sx={{ fontSize: 11, color: 'text.secondary', fontWeight: 400 }}
              >
                {d.toLocaleDateString(undefined, { weekday: 'short' })}
              </Box>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => {
            const first = week[0];
            return (
              <tr key={first?.getTime()}>
                <Box
                  component="th"
                  scope="row"
                  data-testid="week-number"
                  sx={{ fontSize: 11, color: 'text.secondary', fontWeight: 400 }}
                >
                  {first ? isoWeekNumber(first) : ''}
                </Box>
                {week.map((d) => {
                  const key = dayKey(d);
                  const list = byDay.get(key) ?? [];
                  const inMonth = d.getMonth() === monthIndex;
                  const isToday = key === todayKey;
                  const label = `${String(d.getDate())} ${d.toLocaleDateString(undefined, { month: 'long' })}${
                    list.length > 0
                      ? `, ${String(list.length)} ${list.length === 1 ? 'session' : 'sessions'}`
                      : ''
                  }`;
                  const shown = list.length > MAX_MARKERS ? list.slice(0, MAX_MARKERS) : list;
                  return (
                    <Box component="td" key={key} sx={{ p: 0, minWidth: 0 }}>
                      <ButtonBase
                        aria-label={label}
                        aria-current={isToday ? 'date' : undefined}
                        aria-expanded={list.length > 1 ? openDay === key : undefined}
                        disabled={list.length === 0}
                        onClick={() => {
                          onDayClick(key, list);
                        }}
                        sx={{
                          width: '100%',
                          minHeight: 40,
                          minWidth: 0,
                          flexDirection: 'column',
                          justifyContent: 'center',
                          gap: 0.25,
                          borderRadius: 1,
                          border: 2,
                          borderColor: isToday ? 'primary.main' : 'transparent',
                          opacity: inMonth ? 1 : 0.4,
                        }}
                      >
                        <Typography
                          component="span"
                          variant="caption"
                          sx={{ fontWeight: isToday ? 700 : 400 }}
                        >
                          {d.getDate()}
                        </Typography>
                        {list.length > 0 ? (
                          <Box
                            component="span"
                            sx={{
                              display: 'flex',
                              gap: 0.25,
                              flexWrap: 'wrap',
                              justifyContent: 'center',
                            }}
                          >
                            {shown.map((s) => (
                              <Marker key={s.id} session={s} />
                            ))}
                            {list.length > MAX_MARKERS ? (
                              <Box component="span" sx={{ fontSize: 10, lineHeight: '14px' }}>
                                +{list.length - MAX_MARKERS}
                              </Box>
                            ) : null}
                          </Box>
                        ) : null}
                      </ButtonBase>
                    </Box>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </Box>

      {openSessions.length > 1 ? (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 1, p: 0 }}>
          {openSessions.map((s) => (
            <li key={s.id}>
              <Link component={RouterLink} to={`/sessions/${s.id}`}>
                {timeOf(s.startTime)} · {sessionTypeLabel(s.type)}
              </Link>
            </li>
          ))}
        </Box>
      ) : null}

      {compact ? null : (
        <Box sx={{ mt: 1.5, display: 'grid', gap: 0.5 }}>
          <WeekLine label="This week" sessions={sessions} start={weekStart(now)} />
          <WeekLine
            label="Last week"
            sessions={sessions}
            start={
              new Date(
                weekStart(now).getFullYear(),
                weekStart(now).getMonth(),
                weekStart(now).getDate() - 7,
              )
            }
          />
        </Box>
      )}
    </Box>
  );
}
