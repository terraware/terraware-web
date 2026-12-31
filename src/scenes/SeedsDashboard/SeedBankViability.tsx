import { Box, Grid, LinearProgress, Stack, Typography } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import { useLocalization } from 'src/providers';
import {
  type GetSeedBankDashboardViabilityApiArg,
  type SpeciesViabilityPayload,
  useGetSeedBankDashboardViabilityQuery,
} from 'src/queries/generated/seedBankDashboard';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

const SeedBankViability = ({ scope }: { scope: GetSeedBankDashboardViabilityApiArg }) => {
  const { strings } = useLocalization();
  const { format } = useNumberFormatter();
  const { currentData } = useGetSeedBankDashboardViabilityQuery(scope);
  if (!currentData?.hasData) {
    return null;
  }

  const { averageRecentViability, highestSpecies, lowestSpecies, testedAccessions } = currentData;
  const percent = (value: number) => strings.formatString(strings.PERCENTAGE_VALUE, format(value));
  const tested = (count: number) =>
    strings.formatString(count === 1 ? strings.X_TESTED_ACCESSION : strings.X_TESTED_ACCESSIONS, format(count));
  const ranking = (title: string, species: SpeciesViabilityPayload[]) =>
    species.length > 0 && (
      <Box>
        <Stack direction='row' sx={{ alignItems: 'center', mb: 2 }}>
          <Typography component='h3' sx={{ fontSize: 18, fontWeight: 600 }}>
            {title}
          </Typography>
          <IconTooltip title={strings.SPECIES_VIABILITY_RANKING_TOOLTIP} disableRightMargin />
        </Stack>
        <Stack component='ul' spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {species.slice(0, 3).map((entry) => (
            <Box
              component='li'
              key={entry.speciesId}
              sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 56px auto', alignItems: 'center', gap: 1 }}
            >
              <Box sx={{ overflowWrap: 'anywhere' }}>
                {entry.commonName && <Typography variant='body2'>{entry.commonName}</Typography>}
                <Typography variant='body2' sx={{ fontStyle: 'italic' }}>
                  {entry.scientificName}
                </Typography>
                <Typography variant='caption' sx={{ color: 'text.secondary' }}>
                  {tested(entry.testedAccessions)}
                </Typography>
              </Box>
              <LinearProgress
                aria-hidden
                variant='determinate'
                value={entry.averageRecentViability}
                color={entry.averageRecentViability < 50 ? 'warning' : 'primary'}
                sx={{ height: 8, borderRadius: 4 }}
              />
              <Typography variant='body2' sx={{ fontWeight: 600, textAlign: 'right' }}>
                {percent(entry.averageRecentViability)}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Box>
    );

  return (
    <Grid size={12} container spacing={2} sx={{ flexDirection: 'column' }}>
      <Stack direction='row' sx={{ alignItems: 'baseline', flexWrap: 'wrap', columnGap: 1 }}>
        <Typography component='h2' sx={{ fontSize: 20, fontWeight: 600 }}>
          {strings.VIABILITY}
        </Typography>
        <Typography variant='body2' sx={{ color: 'text.secondary' }}>
          {strings.STORED_ACCESSIONS_VIABILITY_NOTE}
        </Typography>
      </Stack>
      <Card>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          sx={{
            '& > *': { flex: 1, minWidth: 0 },
            '& > * + *': {
              borderColor: 'divider',
              borderLeft: { md: 1 },
              borderTop: { xs: 1, md: 0 },
              ml: { md: 3 },
              mt: { xs: 2, md: 0 },
              pl: { md: 3 },
              pt: { xs: 2, md: 0 },
            },
          }}
        >
          <Box>
            <Stack direction='row' sx={{ alignItems: 'center', mb: 2 }}>
              <Typography component='h3' sx={{ fontSize: 18, fontWeight: 600 }}>
                {strings.AVERAGE_VIABILITY}
              </Typography>
              <IconTooltip title={strings.AVERAGE_VIABILITY_TOOLTIP} disableRightMargin />
            </Stack>
            <Typography sx={{ fontSize: 48, fontWeight: 600, lineHeight: 1 }}>
              {typeof averageRecentViability === 'number' ? percent(averageRecentViability) : '–'}
            </Typography>
            <Typography variant='body2' sx={{ color: 'text.secondary', mt: 1 }}>
              {strings.formatString(
                testedAccessions === 1 ? strings.ACROSS_X_TESTED_ACCESSION : strings.ACROSS_X_TESTED_ACCESSIONS,
                format(testedAccessions)
              )}
            </Typography>
          </Box>
          {ranking(strings.LOWEST_VIABILITY_SPECIES, lowestSpecies)}
          {ranking(strings.HIGHEST_VIABILITY_SPECIES, highestSpecies)}
        </Stack>
      </Card>
    </Grid>
  );
};

export default SeedBankViability;
