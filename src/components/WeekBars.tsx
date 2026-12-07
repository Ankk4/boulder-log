import Box from '@mui/material/Box';
import { formatMinutes } from '../utils/weekStats';

interface WeekBarsDay {
  date: Date;
  minutes: number;
}

interface Props {
  days: WeekBarsDay[];
  today: Date;
}

/** Smallest scale (minutes) so one short session doesn't fill the track. */
const MIN_SCALE_MINUTES = 90;
const TRACK_HEIGHT = 72;

const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;

export default function WeekBars({ days, today }: Props) {
  const total = days.reduce((sum, d) => sum + d.minutes, 0);
  const active = days.filter((d) => d.minutes > 0).length;
  const scale = Math.max(MIN_SCALE_MINUTES, ...days.map((d) => d.minutes));
  const summary = `This week: ${formatMinutes(total)} over ${String(active)} ${active === 1 ? 'day' : 'days'}`;

  return (
    <Box role="img" aria-label={summary} sx={{ position: 'relative' }}>
      <Box aria-hidden sx={{ display: 'flex', gap: 0.5 }}>
        {days.map((d) => {
          const isToday = sameDay(d.date, today);
          return (
            <Box
              key={d.date.getTime()}
              data-testid="week-day"
              sx={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <Box sx={{ height: TRACK_HEIGHT, width: 1, display: 'flex', alignItems: 'flex-end' }}>
                {d.minutes > 0 ? (
                  <Box
                    data-testid="week-bar"
                    data-minutes={d.minutes}
                    sx={{
                      width: 1,
                      height: `${String((d.minutes / scale) * 100)}%`,
                      bgcolor: 'primary.main',
                      borderRadius: '2px 2px 0 0',
                    }}
                  />
                ) : (
                  <Box data-testid="week-tick" sx={{ width: 1, height: 2, bgcolor: 'divider' }} />
                )}
              </Box>
              <Box
                component="span"
                data-testid="week-time"
                sx={{ fontSize: 11, lineHeight: 1.4, minHeight: '1.4em', whiteSpace: 'nowrap' }}
              >
                {d.minutes > 0 ? formatMinutes(d.minutes) : ''}
              </Box>
              <Box
                component="span"
                data-testid="week-label"
                aria-current={isToday ? 'date' : undefined}
                sx={{
                  fontSize: 12,
                  color: 'text.secondary',
                  fontWeight: isToday ? 700 : 400,
                  textDecoration: isToday ? 'underline' : 'none',
                }}
              >
                {d.date.toLocaleDateString(undefined, { weekday: 'narrow' })}
              </Box>
            </Box>
          );
        })}
      </Box>
      <Box component="table" sx={visuallyHidden}>
        <tbody>
          {days.map((d) => (
            <tr key={d.date.getTime()}>
              <th scope="row">{d.date.toLocaleDateString(undefined, { weekday: 'long' })}</th>
              <td>{formatMinutes(d.minutes)}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}
