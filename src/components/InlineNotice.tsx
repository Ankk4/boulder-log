import { Box, Button, Collapse, Fade, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CheckCircleOutlined as CheckIcon, ErrorOutlined as ErrorIcon } from '@mui/icons-material';

export interface Notice {
  message: string;
  severity: 'info' | 'error';
  onUndo?: () => void;
  /** Defaults to true. Set false to collapse the notice out. */
  open?: boolean;
  /** Called once the notice has finished leaving. */
  onExited?: () => void;
  /**
   * When set, the left border drains over the window instead of being static.
   * A new `key` restarts the drain from full.
   */
  drain?: { key: string; durationMs: number; paused: boolean };
  /** Reports focus within or pointer over the notice. */
  onHoldChange?: (held: boolean) => void;
}

const ENTER_MS = 150;

export default function InlineNotice({
  message,
  severity,
  onUndo,
  open = true,
  onExited,
  drain,
  onHoldChange,
}: Notice) {
  const isError = severity === 'error';
  const Icon = isError ? ErrorIcon : CheckIcon;
  return (
    <Collapse in={open} appear timeout={ENTER_MS} onExited={onExited}>
      <Fade in={open} appear timeout={ENTER_MS}>
        <Box sx={{ pt: 1.5 }}>
          <Box
            role={isError ? 'alert' : 'status'}
            onFocus={() => onHoldChange?.(true)}
            onBlur={(e) => {
              const next = e.relatedTarget;
              if (next instanceof Node && e.currentTarget.contains(next)) return;
              onHoldChange?.(false);
            }}
            onPointerEnter={() => onHoldChange?.(true)}
            onPointerLeave={() => onHoldChange?.(false)}
            sx={(theme) => {
              const tone = isError ? theme.palette.error.main : theme.palette.success.main;
              return {
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                pl: 1.5,
                pr: 0.5,
                py: 0.5,
                minHeight: 56,
                borderRadius: 1,
                ...(drain ? {} : { borderLeft: `3px solid ${tone}` }),
                bgcolor: alpha(tone, 0.12),
                '& .notice-icon': { color: tone },
                '& .notice-drain': {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: 3,
                  bgcolor: tone,
                  transformOrigin: 'bottom',
                  animationName: 'notice-drain',
                  animationTimingFunction: 'linear',
                  animationFillMode: 'forwards',
                },
                '@keyframes notice-drain': {
                  from: { transform: 'scaleY(1)' },
                  to: { transform: 'scaleY(0)' },
                },
              };
            }}
          >
            {drain ? (
              <Box
                key={drain.key}
                className="notice-drain"
                data-testid="notice-drain"
                aria-hidden
                style={{
                  animationDuration: `${String(drain.durationMs)}ms`,
                  animationPlayState: drain.paused ? 'paused' : 'running',
                }}
              />
            ) : null}
            <Icon className="notice-icon" fontSize="small" aria-hidden />
            <Typography variant="body2" sx={{ flex: 1, color: 'text.primary' }}>
              {message}
            </Typography>
            {onUndo ? (
              <Button
                variant="outlined"
                color="inherit"
                size="small"
                sx={{ minHeight: 48, minWidth: 72 }}
                onClick={onUndo}
              >
                Undo
              </Button>
            ) : null}
          </Box>
        </Box>
      </Fade>
    </Collapse>
  );
}
