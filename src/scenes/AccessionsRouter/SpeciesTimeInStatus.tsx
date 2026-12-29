import { type JSX } from 'react';

import { Box, Tooltip, Typography, useTheme } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { SpeciesTimeInStatePayload } from 'src/queries/generated/seedBankSummary';
import { stateName } from 'src/types/Accession';
import useDeviceInfo from 'src/utils/useDeviceInfo';

const SpeciesTimeInStatus = ({ timeInState }: { timeInState: SpeciesTimeInStatePayload }): JSX.Element => {
  const { strings } = useLocalization();
  const { palette } = useTheme();
  const { isMobile } = useDeviceInfo();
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

  const notEnoughDataReason = (accessionCount: number): string => {
    const shortfall =
      accessionCount === 0
        ? strings.SPECIES_TIME_IN_STATUS_NO_ACCESSIONS
        : accessionCount === 1
          ? strings.SPECIES_TIME_IN_STATUS_ONLY_ONE_ACCESSION
          : strings.formatString(strings.SPECIES_TIME_IN_STATUS_ONLY_X_ACCESSIONS, accessionCount).toString();

    return `${shortfall}\n${strings.SPECIES_TIME_IN_STATUS_MIN_ACCESSIONS}`;
  };

  return (
    <Box
      component='section'
      aria-label={strings.MEDIAN_TIME_IN_STATUS}
      sx={{ backgroundColor: palette.TwClrBg, borderRadius: '24px', minWidth: 0, p: 3, width: '100%' }}
    >
      <Typography component='h2' sx={{ color: palette.TwClrTxt, fontSize: '20px', fontWeight: 600, mb: 2 }}>
        {strings.MEDIAN_TIME_IN_STATUS}{' '}
        <IconTooltip
          title={`${strings.SPECIES_TIME_IN_STATUS_TITLE_TOOLTIP}\n\n${strings.SPECIES_TIME_IN_STATUS_TITLE_TOOLTIP_RANGE}`}
        />
      </Typography>
      <Box
        sx={{
          columnGap: 1,
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(200px, 1fr))',
          rowGap: 2,
        }}
      >
        {statuses.map(({ key, label, backgroundColor, color }) => {
          const { accessionCount, medianDays, typicalMinDays, typicalMaxDays } = timeInState[key];
          const hasMedian = typeof medianDays === 'number';
          const hasQuartiles = typeof typicalMinDays === 'number' && typeof typicalMaxDays === 'number';
          const typicalRange =
            hasMedian && hasQuartiles && typicalMinDays !== typicalMaxDays
              ? typicalMinDays === 0
                ? strings.formatString(strings.TYPICAL_UNDER_ONE_TO_X_DAYS, typicalMaxDays).toString()
                : strings.formatString(strings.TYPICAL_X_TO_Y_DAYS, typicalMinDays, typicalMaxDays).toString()
              : undefined;
          const value = !hasMedian
            ? strings.NOT_ENOUGH_DATA
            : medianDays === 0
              ? strings.LESS_THAN_ONE_DAY
              : medianDays === 1
                ? strings.ONE_DAY_MEDIAN
                : strings.formatString(strings.X_DAYS_MEDIAN, medianDays).toString();
          const valueText = [value, typicalRange].filter(Boolean).join(' · ');
          const details = [
            hasMedian
              ? strings.formatString(strings.BASED_ON_X_ACCESSIONS, accessionCount).toString()
              : notEnoughDataReason(accessionCount),
            hasMedian && !hasQuartiles ? strings.SPECIES_TIME_IN_STATUS_RANGE_PENDING : '',
            key === 'inStorage' ? strings.SPECIES_TIME_IN_STATUS_STORAGE_TOOLTIP : '',
          ]
            .filter(Boolean)
            .join('\n');

          return (
            <Box key={key} sx={{ whiteSpace: 'nowrap' }}>
              <Typography sx={{ color: palette.TwClrTxt, fontSize: '14px', fontWeight: 600, mb: 1 }}>
                {label}
              </Typography>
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
                <Box
                  aria-label={`${label}: ${valueText}`}
                  tabIndex={0}
                  sx={{
                    backgroundColor: hasMedian ? backgroundColor : palette.TwClrBgSecondary,
                    borderRadius: '8px',
                    color: hasMedian ? color : palette.TwClrTxtSecondary,
                    display: 'flex',
                    flexDirection: 'column',
                    fontSize: '16px',
                    justifyContent: 'center',
                    lineHeight: '24px',
                    minHeight: '64px',
                    px: 2,
                  }}
                >
                  <Box component='span' sx={{ fontWeight: hasMedian ? 600 : undefined }}>
                    {value}
                  </Box>
                  {typicalRange && <Box component='span'>{typicalRange}</Box>}
                </Box>
              </Tooltip>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default SpeciesTimeInStatus;
