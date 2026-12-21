import { type JSX, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import FormattedNumber from 'src/components/common/FormattedNumber';
import { useGetNurserySummaryQuery } from 'src/queries/generated/nurserySummaries';
import strings from 'src/strings';

type NurseryLocationMapDrawerProps = {
  nurseryId: number;
  nurseryName: string;
};

// A space after slashs
const withSlashBreaks = (label: string): string => label.replace(/\//g, '/ ');

export default function NurseryLocationMapDrawer({
  nurseryId,
  nurseryName,
}: NurseryLocationMapDrawerProps): JSX.Element {
  const theme = useTheme();
  const { currentData: nurserySummary } = useGetNurserySummaryQuery(nurseryId);
  const summary = nurserySummary?.summary;

  const rows = useMemo(
    () => [
      { label: strings.TOTAL_PLANTS, value: summary?.totalQuantity ?? 0 },
      { label: strings.GERMINATION_ESTABLISHMENT, value: summary?.germinatingQuantity ?? 0 },
      { label: strings.ACTIVE_GROWTH, value: summary?.activeGrowthQuantity ?? 0 },
      { label: strings.HARDENING_OFF, value: summary?.hardeningOffQuantity ?? 0 },
      { label: strings.READY_TO_PLANT, value: summary?.readyQuantity ?? 0 },
    ],
    [summary]
  );

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box
        sx={{
          bgcolor: theme.palette.TwClrBgSecondary,
          padding: theme.spacing(1),
        }}
      >
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {nurseryName}
        </Typography>
      </Box>
      {rows.map((row, index) => {
        const fontWeight = row.label === strings.TOTAL_PLANTS ? 600 : 400;
        return (
          <Box
            key={row.label}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              padding: theme.spacing(1),
              bgcolor: index % 2 === 1 ? theme.palette.TwClrBgSecondary : undefined,
            }}
          >
            <Typography
              sx={{
                fontSize: '16px',
                fontWeight,
                flex: 1,
                minWidth: 0,
                marginRight: theme.spacing(1),
              }}
            >
              {withSlashBreaks(row.label)}
            </Typography>
            <Typography
              sx={{
                fontSize: '16px',
                fontWeight,
                flexShrink: 0,
                whiteSpace: 'nowrap',
              }}
            >
              <FormattedNumber value={row.value} />
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
