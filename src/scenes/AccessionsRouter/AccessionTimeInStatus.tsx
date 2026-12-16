import React, { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import { useLocalization } from 'src/providers';
import { AccessionStateTimePayload, AccessionTimeInStatePayload } from 'src/queries/generated/accessionsV2';
import { stateName } from 'src/types/Accession';

const AccessionTimeInStatus = ({ timeInState }: { timeInState: AccessionTimeInStatePayload }): JSX.Element => {
  const { strings } = useLocalization();
  const { palette } = useTheme();
  const statuses = [
    {
      key: 'awaitingCheckIn',
      label: stateName('Awaiting Check-In'),
      backgroundColor: palette.TwClrBaseGreen050,
      color: palette.TwClrTxt,
    },
    {
      key: 'awaitingProcessing',
      label: stateName('Awaiting Processing'),
      backgroundColor: palette.TwClrBaseGreen200,
      color: palette.TwClrTxt,
    },
    {
      key: 'processing',
      label: stateName('Processing'),
      backgroundColor: palette.TwClrBaseGreen300,
      color: palette.TwClrTxt,
    },
    {
      key: 'drying',
      label: stateName('Drying'),
      backgroundColor: palette.TwClrBaseGreen500,
      color: palette.TwClrTxtInverse,
    },
    {
      key: 'inStorage',
      label: stateName('In Storage'),
      backgroundColor: palette.TwClrBaseGreen700,
      color: palette.TwClrTxtInverse,
    },
  ] as const;

  const hasWholeDays = timeInState.isAvailable && statuses.some(({ key }) => (timeInState[key]?.days ?? 0) > 0);

  const statusValue = (status?: AccessionStateTimePayload): string => {
    if (!timeInState.isAvailable) {
      return strings.NOT_AVAILABLE;
    }
    if (!status || typeof status.days !== 'number') {
      return '—';
    }
    if (status.isLowerBound) {
      const lowerBoundLabel = status.days === 1 ? strings.AT_LEAST_X_DAY : strings.AT_LEAST_X_DAYS;
      return strings.formatString(lowerBoundLabel, status.days).toString();
    }
    if (status.days === 0) {
      return strings.LESS_THAN_ONE_DAY;
    }

    const label = status.days === 1 ? strings.X_DAY : strings.X_DAYS;
    return strings.formatString(label, status.days).toString();
  };

  return (
    <Box
      component='section'
      aria-label={strings.TIME_IN_STATUS}
      sx={{ backgroundColor: palette.TwClrBg, borderRadius: '24px', minWidth: 0, p: 3 }}
    >
      <Typography component='h2' sx={{ color: palette.TwClrTxt, fontSize: '20px', fontWeight: 600, mb: 2 }}>
        {strings.TIME_IN_STATUS}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto' }}>
        {statuses.map(({ key, label, backgroundColor, color }) => {
          const status = timeInState[key];
          const inProgress = timeInState.isAvailable && status?.inProgress;
          return (
            <Box
              key={key}
              sx={{ flexGrow: hasWholeDays ? (status?.days ?? 0) : 1, flexShrink: 0, whiteSpace: 'nowrap' }}
            >
              <Typography sx={{ color: palette.TwClrTxt, fontSize: '14px', fontWeight: 600, mb: 1 }}>
                {label}
              </Typography>
              <Box
                sx={{
                  alignItems: 'center',
                  backgroundColor,
                  borderRadius: '8px',
                  color,
                  display: 'flex',
                  fontSize: '16px',
                  gap: 0.5,
                  minHeight: '56px',
                  px: 2,
                }}
              >
                <Box component='span' fontWeight={600}>
                  {statusValue(status)}
                </Box>
                {inProgress && <Box component='span'>{strings.IN_PROGRESS}</Box>}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default AccessionTimeInStatus;
