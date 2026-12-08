import { Alert, Button } from '@mui/material';
import { useAppUpdate } from '../utils/appUpdate';

const UpdateBanner = () => {
  const { ready, busy, apply } = useAppUpdate();
  if (!ready || busy) return null;
  return (
    <Alert
      severity="info"
      sx={{ mb: 2 }}
      action={
        <Button color="inherit" size="small" onClick={apply}>
          Update
        </Button>
      }
    >
      A new version is available.
    </Alert>
  );
};

export default UpdateBanner;
