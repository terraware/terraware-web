import ChevronRight from '@mui/icons-material/ChevronRight';
import { Box, Divider, Stack, Typography, useTheme } from '@mui/material';
import { Icon, Tooltip } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import FormattedNumber from 'src/components/common/FormattedNumber';
import Link from 'src/components/common/Link';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  GetSeedBankDashboardSummaryApiArg,
  SeedBankDashboardSummaryResponsePayload,
} from 'src/queries/generated/seedBankDashboard';
import { ACCESSION_2_STATES, stateName } from 'src/types/Accession';

import { accessionLink } from './accessionLink';

type SeedBankTotalsProps = {
  summary: SeedBankDashboardSummaryResponsePayload;
  scope: GetSeedBankDashboardSummaryApiArg;
};

const SeedBankTotals = ({ summary, scope }: SeedBankTotalsProps) => {
  const { strings } = useLocalization();
  const trackEvent = useTrackEvent();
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
      <Typography component='h2' sx={{ fontSize: 20, fontWeight: 600, mb: 2 }}>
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
            <Box key={label} sx={{ flex: 1 }}>
              <Stack direction='row' spacing={0.5} sx={{ alignItems: 'center' }}>
                <Typography sx={{ fontWeight: 600 }}>{label}</Typography>
                {tooltip && (
                  <Tooltip title={tooltip}>
                    <Box sx={{ display: 'flex' }} tabIndex={0}>
                      <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
                    </Box>
                  </Tooltip>
                )}
              </Stack>
              <Typography sx={{ fontSize: 24, fontWeight: 600 }}>
                <FormattedNumber value={count} />
                {suffix}
              </Typography>
              {note && (
                <Typography variant='body2' sx={{ color: theme.palette.TwClrTxtSecondary }}>
                  {note}
                </Typography>
              )}
            </Box>
          ))}
        </Stack>
        <Divider sx={{ my: 2, borderColor: theme.palette.TwClrBrdrTertiary }} />
        <Stack direction='row' sx={{ flexWrap: 'wrap', columnGap: 1, alignItems: 'baseline', mb: 2 }}>
          <Typography component='h3' sx={{ fontWeight: 600 }}>
            {strings.ACCESSIONS_BY_STAGE}
          </Typography>
          <Typography variant='body2' sx={{ color: theme.palette.TwClrTxtSecondary }}>
            {strings.formatString(
              strings.X_ACTIVE_IN_PROCESSING_ORDER,
              <FormattedNumber value={summary.activeAccessions} />
            )}
          </Typography>
        </Stack>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(3, minmax(0, 1fr))',
              lg: 'repeat(6, minmax(0, 1fr))',
            },
            gap: 2,
          }}
        >
          {ACCESSION_2_STATES.map((stage, index) => {
            const count = summary.accessionsByState[stage] ?? 0;
            const stageCount = (
              <>
                <Typography component='span' sx={{ display: 'block', color: theme.palette.TwClrTxt }}>
                  {stateName(stage)}
                </Typography>
                <Typography component='span' sx={{ display: 'block', fontSize: 20, fontWeight: 600 }}>
                  <FormattedNumber value={count} />
                </Typography>
              </>
            );
            return (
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
                {count > 0 ? (
                  <Link
                    to={accessionLink(scope, { stage })}
                    onClick={() =>
                      trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED, {
                        section: 'pipeline',
                        target: 'accession_list',
                      })
                    }
                    style={{ display: 'block' }}
                  >
                    {stageCount}
                  </Link>
                ) : (
                  stageCount
                )}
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
            );
          })}
        </Box>
      </Card>
    </>
  );
};

export default SeedBankTotals;
