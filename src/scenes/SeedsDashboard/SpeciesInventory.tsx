import { useState } from 'react';

import { Alert, Box, Stack, ToggleButton, ToggleButtonGroup, Typography, useTheme } from '@mui/material';

import Card from 'src/components/common/Card';
import BarChart from 'src/components/common/Chart/BarChart';
import FormattedNumber from 'src/components/common/FormattedNumber';
import Link from 'src/components/common/Link';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  type GetSeedBankDashboardSummaryApiArg,
  useGetSeedBankSpeciesInventoryQuery,
} from 'src/queries/generated/seedBankDashboard';

import { accessionLink } from './accessionLink';

const LIMIT = 5;
type Order = 'most' | 'fewest';

const SpeciesInventory = ({ scope }: { scope: GetSeedBankDashboardSummaryApiArg }) => {
  const { strings } = useLocalization();
  const trackEvent = useTrackEvent();
  const { palette } = useTheme();
  const [order, setOrder] = useState<Order>('most');
  const { currentData, isError, isFetching } = useGetSeedBankSpeciesInventoryQuery({ ...scope, order, limit: LIMIT });
  const bands = [
    { key: 'Under1Year', label: strings.UNDER_ONE_YEAR, color: palette.TwClrBaseBlue700 },
    { key: 'Years1To3', label: strings.ONE_TO_THREE_YEARS, color: palette.TwClrBaseBlue500 },
    { key: 'Years3To5', label: strings.THREE_TO_FIVE_YEARS, color: palette.TwClrBaseBlue300 },
    { key: 'Over5Years', label: strings.OVER_FIVE_YEARS, color: palette.TwClrBaseBlue200 },
    { key: 'Unknown', label: strings.UNKNOWN, color: palette.TwClrBaseBlue100 },
  ];
  const max = Math.max(1, ...(currentData?.species.map(({ seedsRemaining }) => seedsRemaining) ?? []));
  const hasRanking = (currentData?.totalSpecies ?? 0) > LIMIT;
  const trackDrilldown = () =>
    trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED, {
      section: 'inventory_by_species_and_age',
      target: 'accession_list',
    });

  return (
    <Stack spacing={2}>
      <Typography component='h2' sx={{ fontSize: 20, fontWeight: 600 }}>
        {strings.INVENTORY_BY_SPECIES_AND_AGE}
      </Typography>
      <Card busy={isFetching}>
        {isError && <Alert severity='error'>{strings.GENERIC_ERROR}</Alert>}
        {currentData && (
          <Stack spacing={2}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              sx={{ justifyContent: 'space-between', alignItems: 'start', gap: 1 }}
            >
              <Box>
                <Typography>{strings.SEEDS_REMAINING_SHADED_BY_COLLECTION_AGE}</Typography>
                <Typography variant='body2' sx={{ color: palette.TwClrTxtSecondary }}>
                  {strings.formatString(
                    hasRanking
                      ? order === 'most'
                        ? strings.TOP_X_OF_Y_SPECIES_BY_SEEDS_REMAINING
                        : strings.BOTTOM_X_OF_Y_SPECIES_BY_SEEDS_REMAINING
                      : strings.SEEDS_REMAINING_FOR_X_SPECIES,
                    <FormattedNumber value={hasRanking ? LIMIT : currentData.totalSpecies} />,
                    <FormattedNumber value={currentData.totalSpecies} />
                  )}
                </Typography>
              </Box>
              {hasRanking && (
                <ToggleButtonGroup
                  aria-label={strings.TOTAL_SEEDS_REMAINING}
                  exclusive
                  onChange={(_, next: Order | null) => next && setOrder(next)}
                  size='small'
                  value={order}
                >
                  <ToggleButton value='most'>{strings.MOST}</ToggleButton>
                  <ToggleButton value='fewest'>{strings.FEWEST}</ToggleButton>
                </ToggleButtonGroup>
              )}
            </Stack>
            <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 2 }}>
              {bands.map(({ key, label, color }) => (
                <Stack key={key} direction='row' sx={{ alignItems: 'center', gap: 0.5 }}>
                  <Box sx={{ bgcolor: color, width: 12, height: 12, borderRadius: 0.5 }} />
                  <Typography variant='body2'>{label}</Typography>
                </Stack>
              ))}
            </Stack>
            {currentData.species.map(
              ({ speciesId, scientificName, commonName, activeAccessions, seedsRemaining, seedsRemainingByAge }) => (
                <Stack
                  key={speciesId}
                  direction={{ xs: 'column', sm: 'row' }}
                  sx={{ alignItems: { sm: 'center' }, columnGap: 2 }}
                >
                  <Box sx={{ flex: { sm: '0 0 30%' }, minWidth: 0 }}>
                    <Link to={accessionLink(scope, { speciesId })} onClick={trackDrilldown}>
                      {commonName && (
                        <>
                          {commonName}
                          <br />
                        </>
                      )}
                      <i>{scientificName}</i>
                    </Link>
                    <Typography variant='body2' sx={{ color: palette.TwClrTxtSecondary }}>
                      {strings.formatString(strings.X_ACTIVE_ACCESSIONS, <FormattedNumber value={activeAccessions} />)}
                    </Typography>
                  </Box>
                  <Stack direction='row' sx={{ alignItems: 'center', gap: 1, flex: 1, minWidth: 0 }}>
                    <Box sx={{ height: 32, flex: 1, minWidth: 0 }}>
                      <BarChart
                        key={max}
                        chartId={`species-inventory-${speciesId}`}
                        indexAxis='y'
                        barWidth={16}
                        minHeight='0'
                        customScales={{
                          x: { display: false, stacked: true, min: 0, max },
                          y: { display: false, stacked: true },
                        }}
                        chartData={{
                          labels: [scientificName],
                          datasets: bands.map(({ key, label, color }) => ({
                            label,
                            color,
                            values: [seedsRemainingByAge[key] || null],
                          })),
                        }}
                      />
                    </Box>
                    <Typography variant='body2' sx={{ minWidth: '8ch', textAlign: 'right' }}>
                      <FormattedNumber value={seedsRemaining} />
                    </Typography>
                  </Stack>
                </Stack>
              )
            )}
            {currentData.species.length > 0 ? (
              <Link to={accessionLink(scope, { tab: 'bySpecies' })} onClick={trackDrilldown}>
                {strings.SEE_ALL_SPECIES}
              </Link>
            ) : (
              <Typography>{strings.NO_DATA_YET}</Typography>
            )}
          </Stack>
        )}
      </Card>
    </Stack>
  );
};

export default SpeciesInventory;
