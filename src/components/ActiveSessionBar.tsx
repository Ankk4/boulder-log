import { Fragment, useEffect, useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { FiberManualRecord } from '@mui/icons-material';
import { useLocation } from 'react-router';
import { useCurrentSession } from '../db/index';
import { useAppNavigate } from '../hooks/useAppNavigate';
import { useCountHighlight } from '../hooks/useCountHighlight';
import { formatElapsed, sessionStats } from '../utils/sessions';

const ActiveSessionBar = () => {
  const session = useCurrentSession();
  const navigate = useAppNavigate();
  const location = useLocation();
  const [now, setNow] = useState(() => Date.now());
  const active = session != null;

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, [active]);

  const stats = session ? sessionStats(session) : null;
  const highlighted = useCountHighlight(
    stats
      ? {
          problems: stats.problems,
          sends: stats.sends,
          attempts: stats.attempts,
          flashes: stats.flashes,
        }
      : {},
    session?.id,
  );

  if (!session || !stats) return null;

  const onSessionPage = location.pathname === '/session';
  const count = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;
  const parts = [
    { key: 'problems', text: count(stats.problems, 'problem', 'problems') },
    { key: 'sends', text: count(stats.sends, 'send', 'sends') },
  ];
  if (onSessionPage) {
    parts.push(
      { key: 'attempts', text: count(stats.attempts, 'attempt', 'attempts') },
      { key: 'flashes', text: count(stats.flashes, 'flash', 'flashes') },
    );
  }

  return (
    <Box component="section" aria-label="Active session">
      <ButtonBase
        onClick={() => {
          navigate('/session');
        }}
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'flex-start',
          width: '100%',
          columnGap: 1.5,
          rowGap: 0,
          px: 2,
          py: 0.5,
          bgcolor: 'primary.dark',
          color: 'primary.contrastText',
          textAlign: 'left',
        }}
      >
        <Box
          component="span"
          sx={{
            position: 'absolute',
            width: 1,
            height: 1,
            overflow: 'hidden',
            clipPath: 'inset(50%)',
            whiteSpace: 'nowrap',
          }}
        >
          Open session,
        </Box>
        <FiberManualRecord aria-hidden color="error" sx={{ fontSize: 12, alignSelf: 'center' }} />
        <Typography variant="body2" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatElapsed(now - new Date(session.startTime).getTime())}
        </Typography>
        <Typography variant="body2" component="span">
          {parts.map((part, i) => (
            <Fragment key={part.key}>
              {i > 0 && ' · '}
              <Box
                component="span"
                data-highlight={highlighted.has(part.key) ? 'true' : 'false'}
                sx={{
                  borderRadius: 0.5,
                  transition: 'background-color 200ms',
                  '&[data-highlight="true"]': {
                    bgcolor: 'primary.light',
                    color: 'primary.contrastText',
                  },
                }}
              >
                {part.text}
              </Box>
            </Fragment>
          ))}
        </Typography>
      </ButtonBase>
    </Box>
  );
};

export default ActiveSessionBar;
