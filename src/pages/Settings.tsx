import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Paper from '@mui/material/Paper';
import Switch from '@mui/material/Switch';
import { setKeepAwake, useKeepAwake, wakeLockSupported } from '../utils/keepAwake';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import DataCard from '../components/DataCard';
import PageHeader from '../components/PageHeader';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { ReduceMotionPref } from '../theme/motion';

export default function Settings() {
  const { pref, setPref } = useReducedMotion();
  const keepAwake = useKeepAwake();

  const handleChange = (_e: unknown, next: ReduceMotionPref | null) => {
    if (next !== null) setPref(next);
  };

  return (
    <>
      <PageHeader title="Settings" />
      <DataCard />
      <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
        <Typography variant="subtitle1" component="h2" gutterBottom>
          Reduce motion
        </Typography>
        <ToggleButtonGroup
          exclusive
          fullWidth
          value={pref}
          onChange={handleChange}
          aria-label="Reduce motion"
        >
          <ToggleButton value="system" sx={{ minHeight: 48 }}>
            System
          </ToggleButton>
          <ToggleButton value="on" sx={{ minHeight: 48 }}>
            On
          </ToggleButton>
          <ToggleButton value="off" sx={{ minHeight: 48 }}>
            Off
          </ToggleButton>
        </ToggleButtonGroup>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          System follows your device setting.
        </Typography>
      </Paper>
      {wakeLockSupported() && (
        <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
          <Typography variant="subtitle1" component="h2" gutterBottom>
            Keep screen awake
          </Typography>
          <FormGroup>
            <FormControlLabel
              control={
                <Switch
                  checked={keepAwake.timer}
                  onChange={(e) => {
                    setKeepAwake('timer', e.target.checked);
                  }}
                />
              }
              label="During timer runs"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={keepAwake.session}
                  onChange={(e) => {
                    setKeepAwake('session', e.target.checked);
                  }}
                />
              }
              label="During sessions"
            />
          </FormGroup>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            This may not work in older iOS home-screen apps.
          </Typography>
        </Paper>
      )}
    </>
  );
}
