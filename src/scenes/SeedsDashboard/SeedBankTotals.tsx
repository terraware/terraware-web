import ChevronRight from '@mui/icons-material/ChevronRight';
import { Box, Divider, Stack, Typography, useTheme } from '@mui/material';
import { Icon, Tooltip } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import FormattedNumber from 'src/components/common/FormattedNumber';
import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import { useLocalization } from 'src/providers';
import {
  GetSeedBankDashboardSummaryApiArg,
  SeedBankDashboardSummaryResponsePayload,
} from 'src/queries/generated/seedBankDashboard';
import { ACCESSION_2_STATES, AccessionState, stateName } from 'src/types/Accession';

type SeedBankTotalsProps = {
  summary: SeedBankDashboardSummaryResponsePayload;
  scope: GetSeedBankDashboardSummaryApiArg;
};

const accessionStageLink = (scope: GetSeedBankDashboardSummaryApiArg, stage: AccessionState) => {
  const params = new URLSearchParams({ organizationId: String(scope.organizationId), tab: 'byAccession', stage });
  if (scope.facilityId !== undefined) {
    params.set('facilityId', String(scope.facilityId));
  }
  if (scope.noProject) {
    params.set('noProject', 'true');
  } else if (scope.projectId !== undefined) {
    params.set('projectId', String(scope.projectId));
  }
  return `${APP_PATHS.ACCESSIONS}?${params.toString()}`;
};

const SeedBankTotals = ({ summary, scope }: SeedBankTotalsProps) => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const metrics = [
    {
      label: strings.TOTAL_SEEDS_REMAINING,
      count: summary.seedsRemaining,
      suffix: summary.hasUncountedAccessions ? '+' : undefined,
      note: strings.ACROSS_ACTIVE_ACCESSIONS,
      tooltip: strings.SEEDS_REMAINING_TOOLTIP,
    },
    { label: strings.SPECIES, count: summary.species },
    {
      label: strings.SEEDS_SENT_TO_NURSERY,
      count: summary.seedsSentToNursery,
      note: strings.IN_THE_LAST_12_MONTHS,
      tooltip: strings.SEEDS_SENT_TO_NURSERY_TOOLTIP,
    },
  ];

  return (
    <>
      <Typography component='h2' fontSize={20} fontWeight={600} mb={2}>
        {strings.SEED_BANK_TOTALS}
      </Typography>
      <Card>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          divider={
            <Divider
              flexItem
              sx={{
                borderColor: theme.palette.TwClrBrdrTertiary,
                borderBottomWidth: { sm: 0 },
                borderRightWidth: { sm: 1 },
              }}
            />
          }
          spacing={2}
        >
          {metrics.map(({ label, count, suffix, note, tooltip }) => (
            <Box key={label} flex={1}>
              <Stack direction='row' spacing={0.5} alignItems='center'>
                <Typography fontWeight={600}>{label}</Typography>
                {tooltip && (
                  <Tooltip title={tooltip}>
                    <Box display='flex' tabIndex={0}>
                      <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
                    </Box>
                  </Tooltip>
                )}
              </Stack>
              <Typography fontSize={24} fontWeight={600}>
                <FormattedNumber value={count} />
                {suffix}
              </Typography>
              {note && (
                <Typography variant='body2' color={theme.palette.TwClrTxtSecondary}>
                  {note}
                </Typography>
              )}
            </Box>
          ))}
        </Stack>
        <Divider sx={{ my: 2, borderColor: theme.palette.TwClrBrdrTertiary }} />
        <Stack direction='row' flexWrap='wrap' columnGap={1} alignItems='baseline' mb={2}>
          <Typography component='h3' fontWeight={600}>
            {strings.ACCESSIONS_BY_STAGE}
          </Typography>
          <Typography variant='body2' color={theme.palette.TwClrTxtSecondary}>
            {strings.formatString(
              strings.X_ACTIVE_IN_PROCESSING_ORDER,
              <FormattedNumber value={summary.activeAccessions} />
            )}
          </Typography>
        </Stack>
        <Box
          display='grid'
          gridTemplateColumns={{
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(3, minmax(0, 1fr))',
            lg: 'repeat(6, minmax(0, 1fr))',
          }}
          gap={2}
        >
          {ACCESSION_2_STATES.map((stage, index) => (
            <Box
              key={stage}
              sx={{
                position: 'relative',
                borderLeft: stage === 'Used Up' ? 1 : 0,
                borderColor: theme.palette.TwClrBrdrTertiary,
                borderLeftStyle: 'dashed',
                pl: stage === 'Used Up' ? 1 : 0,
              }}
            >
              <Link to={accessionStageLink(scope, stage)} style={{ display: 'block' }}>
                <Typography component='span' display='block' color={theme.palette.TwClrTxt}>
                  {stateName(stage)}
                </Typography>
                <Typography component='span' display='block' fontSize={20} fontWeight={600}>
                  <FormattedNumber value={summary.accessionsByState[stage] ?? 0} />
                </Typography>
              </Link>
              {index < ACCESSION_2_STATES.length - 2 && (
                <ChevronRight
                  sx={{
                    display: { xs: 'none', lg: 'block' },
                    color: theme.palette.TwClrIcnInfo,
                    position: 'absolute',
                    right: 0,
                    top: 'calc(50% - 8px)',
                    fontSize: 16,
                    pointerEvents: 'none',
                  }}
                />
              )}
            </Box>
          ))}
        </Box>
      </Card>
    </>
  );
};

export default SeedBankTotals;
