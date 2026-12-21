import { type JSX } from 'react';

import { Box, Tooltip, Typography, useTheme } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';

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

  const statusTooltip = (label: string, status?: AccessionStateTimePayload): string => {
    if (!timeInState.isAvailable) {
      return strings.TIME_IN_STATUS_NOT_AVAILABLE_TOOLTIP;
    }
    if (!status || typeof status.days !== 'number') {
      return strings.TIME_IN_STATUS_NOT_APPLICABLE_TOOLTIP;
    }

    return [
      status.isLowerBound ? strings.TIME_IN_STATUS_LOWER_BOUND_TOOLTIP : '',
      status.periods > 1
        ? strings.formatString(strings.TOTAL_OF_X_PERIODS_IN_Y, String(status.periods), label).toString()
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  return (
    <Box
      component='section'
      aria-label={strings.TIME_IN_STATUS}
      sx={{ backgroundColor: palette.TwClrBg, borderRadius: '24px', minWidth: 0, p: 3 }}
    >
      <Typography component='h2' sx={{ color: palette.TwClrTxt, fontSize: '20px', fontWeight: 600, mb: 2 }}>
        {strings.TIME_IN_STATUS} <IconTooltip title={strings.TIME_IN_STATUS_TITLE_TOOLTIP} />
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto' }}>
        {statuses.map(({ key, label, backgroundColor, color }) => {
          const status = timeInState[key];
          const inProgress = timeInState.isAvailable && status?.inProgress;
          const value = statusValue(status);
          const details = statusTooltip(label, status);
          const segment = (
            <Box
              aria-label={details ? `${label}: ${value}${inProgress ? ` ${strings.IN_PROGRESS}` : ''}` : undefined}
              tabIndex={details ? 0 : undefined}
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
              <Box
                component='span'
                sx={{
                  fontWeight: 600,
                }}
              >
                {value}
              </Box>
              {inProgress && <Box component='span'>{strings.IN_PROGRESS}</Box>}
            </Box>
          );

          return (
            <Box
              key={key}
              sx={{ flexGrow: hasWholeDays ? (status?.days ?? 0) : 1, flexShrink: 0, whiteSpace: 'nowrap' }}
            >
              <Typography sx={{ color: palette.TwClrTxt, fontSize: '14px', fontWeight: 600, mb: 1 }}>
                {label}
              </Typography>
              {details ? (
                <Tooltip
                  arrow
                  describeChild
                  placement='top-start'
                  slotProps={{
                    arrow: { sx: { color: palette.TwClrBaseGray800 } },
                    tooltip: {
                      sx: {
                        backgroundColor: palette.TwClrBaseGray800,
                        color: palette.TwClrBaseWhite,
                        maxWidth: '464px',
                        padding: '8px',
                        whiteSpace: 'pre-line',
                      },
                    },
                  }}
                  title={details}
                >
                  {segment}
                </Tooltip>
              ) : (
                segment
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default AccessionTimeInStatus;
