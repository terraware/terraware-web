import { Box, Typography, useTheme } from '@mui/material';
import { Icon } from '@terraware/web-components';

import strings from 'src/strings';

const SurvivalRateInstructions = () => {
  const theme = useTheme();
  return (
    <Box
      sx={{
        display: 'flex',
      }}
    >
      <Box
        sx={{
          paddingRight: theme.spacing(2),
        }}
      >
        <Icon name='info' fillColor={theme.palette.TwClrIcnSecondary} size='medium' />
      </Box>
      <Typography
        sx={{
          fontSize: '14px',
        }}
      >
        {strings.formatString(strings.WEIGHTED_SURVIVAL_RATE_SETTINGS_INFO, <b>{strings.INSTRUCTIONS}</b>)}
      </Typography>
    </Box>
  );
};

export default SurvivalRateInstructions;
