import { useState } from 'react';
import {
  Button,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { StrengthTest } from '../types';
import { STRENGTH_LIMITS } from '../utils/strength';

type Grip = StrengthTest['grip'];
type Hands = StrengthTest['hands'];

export const STRENGTH_DISCLAIMER =
  "Indicative only. Finger strength relates to grade but doesn't predict it. Not medical advice.";

interface StrengthTestFormProps {
  lastTest?: StrengthTest;
  onSave: (test: Omit<StrengthTest, 'id'>) => void;
  onCancel: () => void;
}

const decimalInput = { inputMode: 'decimal' } as const;
const toggleSx = { minHeight: 40, minWidth: 40, flex: 1 } as const;

const parseNumber = (text: string): number | null => {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '' || !/^-?\d*\.?\d+$|^-?\d+\.$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
};

const rangeError = (
  text: string,
  value: number | null,
  range: { min: number; max: number },
  touched: boolean,
): string | undefined => {
  if (text.trim() === '' && !touched) return undefined;
  if (value === null || value < range.min || value > range.max) {
    return `Enter a number from ${String(range.min)} to ${String(range.max)}`;
  }
  return undefined;
};

const StrengthTestForm = ({ lastTest, onSave, onCancel }: StrengthTestFormProps) => {
  const [edgeText, setEdgeText] = useState(lastTest ? String(lastTest.edgeMm) : '20');
  const [grip, setGrip] = useState<Grip>(lastTest?.grip ?? 'half-crimp');
  const [hands, setHands] = useState<Hands>(lastTest?.hands ?? 'two');
  const [bodyText, setBodyText] = useState('');
  const [addedText, setAddedText] = useState('0');
  const [notes, setNotes] = useState('');
  const [attempted, setAttempted] = useState(false);

  const edgeMm = parseNumber(edgeText);
  const bodyweightKg = parseNumber(bodyText);
  const addedKg = parseNumber(addedText);

  const edgeError = rangeError(edgeText, edgeMm, STRENGTH_LIMITS.edgeMm, attempted);
  const bodyError = rangeError(bodyText, bodyweightKg, STRENGTH_LIMITS.bodyweightKg, attempted);
  const addedError = rangeError(addedText, addedKg, STRENGTH_LIMITS.addedKg, attempted);

  const handleSave = () => {
    setAttempted(true);
    if (
      edgeMm === null ||
      bodyweightKg === null ||
      addedKg === null ||
      rangeError(edgeText, edgeMm, STRENGTH_LIMITS.edgeMm, true) ||
      rangeError(bodyText, bodyweightKg, STRENGTH_LIMITS.bodyweightKg, true) ||
      rangeError(addedText, addedKg, STRENGTH_LIMITS.addedKg, true)
    ) {
      return;
    }
    const trimmedNotes = notes.trim();
    onSave({
      testedAt: new Date().toISOString(),
      protocol: 'max-hang-5s',
      edgeMm,
      grip,
      bodyweightKg,
      addedKg,
      hands,
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
    });
  };

  return (
    <Stack spacing={2}>
      <Typography variant="subtitle1" component="h4">
        Max hang, 5 s
      </Typography>
      <TextField
        label="Edge (mm)"
        value={edgeText}
        onChange={(e) => {
          setEdgeText(e.target.value);
        }}
        slotProps={{ htmlInput: decimalInput }}
        error={Boolean(edgeError)}
        helperText={edgeError}
      />
      <ToggleButtonGroup
        exclusive
        fullWidth
        value={grip}
        aria-label="Grip"
        onChange={(_e, value: Grip | null) => {
          if (value) setGrip(value);
        }}
      >
        <ToggleButton value="half-crimp" sx={toggleSx}>
          Half crimp
        </ToggleButton>
        <ToggleButton value="open" sx={toggleSx}>
          Open
        </ToggleButton>
        <ToggleButton value="full-crimp" sx={toggleSx}>
          Full crimp
        </ToggleButton>
      </ToggleButtonGroup>
      <ToggleButtonGroup
        exclusive
        fullWidth
        value={hands}
        aria-label="Hands"
        onChange={(_e, value: Hands | null) => {
          if (value) setHands(value);
        }}
      >
        <ToggleButton value="two" sx={toggleSx}>
          Two hands
        </ToggleButton>
        <ToggleButton value="one-left" sx={toggleSx}>
          Left
        </ToggleButton>
        <ToggleButton value="one-right" sx={toggleSx}>
          Right
        </ToggleButton>
      </ToggleButtonGroup>
      <TextField
        label="Bodyweight (kg)"
        value={bodyText}
        onChange={(e) => {
          setBodyText(e.target.value);
        }}
        slotProps={{ htmlInput: decimalInput }}
        error={Boolean(bodyError)}
        helperText={bodyError}
      />
      <TextField
        label="Added load (kg)"
        value={addedText}
        onChange={(e) => {
          setAddedText(e.target.value);
        }}
        slotProps={{ htmlInput: decimalInput }}
        error={Boolean(addedError)}
        helperText={addedError ?? 'Negative if assisted'}
      />
      <TextField
        label="Notes"
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value);
        }}
      />
      <Typography variant="body2" color="text.secondary">
        {STRENGTH_DISCLAIMER}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="contained" onClick={handleSave}>
          Save
        </Button>
      </Stack>
    </Stack>
  );
};

export default StrengthTestForm;
