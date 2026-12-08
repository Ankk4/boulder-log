import { useEffect, useState } from 'react';
import { Button, Stack, TextField, Typography } from '@mui/material';
import PostSessionReviewSection from './PostSessionReview';
import InlineNotice from './InlineNotice';
import type { Notice } from './InlineNotice';
import type { PostSessionReview, Session } from '../types';
import { formatElapsed, sessionStats } from '../utils/sessions';
import { LIMITS, clampNumber } from '../utils/validation';
import { formatLoad, loadOf } from '../utils/load';

interface SessionWrapUpProps {
  session: Session;
  review: PostSessionReview;
  notes: string;
  onReviewChange: (review: PostSessionReview) => void;
  onNotesChange: (notes: string) => void;
  durationOverride: number | undefined;
  onDurationOverrideChange: (minutes: number | undefined) => void;
  onSave: () => void;
  onBack: () => void;
  notice?: Notice;
}

const SessionWrapUp = ({
  session,
  review,
  notes,
  onReviewChange,
  onNotesChange,
  durationOverride,
  onDurationOverrideChange,
  onSave,
  onBack,
  notice,
}: SessionWrapUpProps) => {
  const [overrideText, setOverrideText] = useState(
    durationOverride === undefined ? '' : String(durationOverride),
  );
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, []);
  const stats = sessionStats(session);
  const elapsedMs = now - new Date(session.startTime).getTime();
  const elapsed = formatElapsed(elapsedMs);
  const elapsedMinutes = Math.round(elapsedMs / 60000);
  const minutes = durationOverride ?? elapsedMinutes;
  const loadValue = loadOf(review.rpe, minutes);
  const handleOverride = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 5);
    setOverrideText(digits);
    const parsed = Number.parseInt(digits, 10);
    if (Number.isNaN(parsed)) {
      onDurationOverrideChange(undefined);
      return;
    }
    onDurationOverrideChange(clampNumber(parsed, 1, Math.max(1, Math.ceil(elapsedMs / 60000))));
  };
  const items: [string, string][] = [
    ['Duration', elapsed],
    ['Problems', String(stats.problems)],
    ['Attempts', String(stats.attempts)],
    ['Flashes', String(stats.flashes)],
    ['Sends', String(stats.sends)],
    ['Success rate', `${String(stats.successRate)}%`],
  ];

  return (
    <>
      <Stack direction="row" sx={{ mb: 2, flexWrap: 'wrap', gap: 2 }}>
        {items.map(([label, value]) => (
          <div key={label}>
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
            <Typography variant="h6">{value}</Typography>
          </div>
        ))}
      </Stack>
      <PostSessionReviewSection
        value={review}
        goals={session.preSessionData.goals}
        onChange={onReviewChange}
      />
      <TextField
        fullWidth
        label="Minutes for load"
        value={overrideText}
        slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        onChange={(e) => {
          handleOverride(e.target.value);
        }}
        sx={{ mt: 2 }}
      />
      {loadValue !== null && review.rpe !== null && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {formatLoad(loadValue, review.rpe, minutes)}
        </Typography>
      )}
      <TextField
        fullWidth
        multiline
        rows={4}
        label="Post-session notes"
        value={notes}
        slotProps={{ htmlInput: { maxLength: LIMITS.postSessionNotes } }}
        onChange={(e) => {
          onNotesChange(e.target.value);
        }}
        sx={{ mt: 2 }}
      />
      <Button variant="contained" color="secondary" fullWidth sx={{ mt: 2 }} onClick={onSave}>
        Save & end
      </Button>
      {notice && <InlineNotice {...notice} />}
      <Button fullWidth sx={{ mt: 1 }} onClick={onBack}>
        Back to climbing
      </Button>
    </>
  );
};

export default SessionWrapUp;
