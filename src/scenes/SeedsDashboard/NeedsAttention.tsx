import { useState } from 'react';
import { Link as RouterLink } from 'react-router';

import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import { Box, IconButton, Link, Stack, Typography, useTheme } from '@mui/material';
import { Icon, IconTooltip } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import FormattedNumber from 'src/components/common/FormattedNumber';
import { attentionFields } from 'src/components/seeds/database/accessionDrilldown';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  type GetSeedBankDashboardSummaryApiArg,
  type SeedBankNeedsAttentionPayload,
} from 'src/queries/generated/seedBankDashboard';
import { useGetAccessionStalledLimitsQuery } from 'src/queries/generated/seedBankStalledLimits';
import { stateName } from 'src/types/Accession';

import StalledLimitsDialog from './StalledLimitsDialog';
import { accessionLink } from './accessionLink';
import { stalledStages } from './stalledStages';

type Props = {
  counts: SeedBankNeedsAttentionPayload;
  scope: GetSeedBankDashboardSummaryApiArg;
  alongsideMap: boolean;
  canEditLimits: boolean;
};

const NeedsAttention = ({ counts, scope, alongsideMap, canEditLimits }: Props) => {
  const { strings } = useLocalization();
  const trackEvent = useTrackEvent();
  const { palette } = useTheme();
  const { currentData: limits, isError: limitsFailed } = useGetAccessionStalledLimitsQuery(scope.organizationId);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const activeChecks = attentionFields.filter((check) => counts[check] > 0).length;
  const copy = {
    stalled: [strings.STALLED, strings.STALLED_CHECK_DESCRIPTION, strings.STALLED_CHECK_CLEAR],
    aging: [strings.AGING, strings.AGING_CHECK_DESCRIPTION, strings.AGING_CHECK_CLEAR],
    uncounted: [strings.UNCOUNTED, strings.UNCOUNTED_CHECK_DESCRIPTION, strings.UNCOUNTED_CHECK_CLEAR],
    missingSpecies: [
      strings.MISSING_SPECIES,
      strings.MISSING_SPECIES_CHECK_DESCRIPTION,
      strings.MISSING_SPECIES_CHECK_CLEAR,
    ],
  };
  const limitLabels =
    limits &&
    stalledStages
      .map(([stage, key]) => `${stateName(stage)}: ${strings.formatString(strings.X_DAYS, limits[key]).toString()}`)
      .join(' · ');

  const listOnly = { xs: 'none', lg: alongsideMap ? 'block' : 'none' };
  const tilesOnly = { xs: 'block', lg: alongsideMap ? 'none' : 'block' };

  return (
    <>
      <Stack direction='row' sx={{ columnGap: 1, flexWrap: 'wrap', alignItems: 'baseline', mb: 2 }}>
        <Typography component='h2' sx={{ fontSize: 20, fontWeight: 600 }}>
          {strings.NEEDS_ATTENTION}
        </Typography>
        <Typography variant='body2' sx={{ color: palette.TwClrTxtSecondary }}>
          {activeChecks === 0
            ? strings.NOTHING_TO_FOLLOW_UP_ON
            : activeChecks === 1
              ? strings.ONE_CHECK_NEEDS_ATTENTION
              : strings.formatString(strings.X_CHECKS_NEED_ATTENTION, <FormattedNumber value={activeChecks} />)}
        </Typography>
        {canEditLimits && (
          <IconButton
            aria-label={strings.EDIT_STALLED_LIMITS}
            size='small'
            sx={{ ml: 'auto', my: -0.5 }}
            onClick={() => setSettingsOpen(true)}
          >
            <Icon name='iconSettings' size='small' fillColor={palette.TwClrIcnSecondary} />
          </IconButton>
        )}
      </Stack>
      {canEditLimits && settingsOpen && (
        <StalledLimitsDialog
          scope={scope}
          limits={limits}
          limitsFailed={limitsFailed}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      <Card radius='8px'>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(4, minmax(0, 1fr))',
              lg: alongsideMap ? '1fr' : 'repeat(4, minmax(0, 1fr))',
            },
            gap: { xs: 2, lg: alongsideMap ? 0 : 2 },
          }}
        >
          {attentionFields.map((check, index) => {
            const [label, description, clearText] = copy[check];
            const active = counts[check] > 0;
            const color = active ? palette.TwClrTxt : palette.TwClrTxtSecondary;
            const tooltip = check === 'stalled' && limitLabels ? `${description} ${limitLabels}` : description;

            return (
              <Box
                key={check}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', lg: alongsideMap ? 'minmax(0, 1fr) auto' : '1fr' },
                  columnGap: 2,
                  alignItems: 'start',
                  borderTop: { lg: alongsideMap && index > 0 ? 1 : 0 },
                  borderColor: palette.TwClrBrdrTertiary,
                  py: { lg: alongsideMap ? 1.5 : 0 },
                  color,
                }}
              >
                <Stack direction='row' sx={{ alignItems: 'center', flexWrap: 'wrap', columnGap: 0.5 }}>
                  {active ? (
                    <Icon name='warning' size='small' fillColor={palette.TwClrIcnWarning} />
                  ) : (
                    <CheckCircleOutlined sx={{ fontSize: 16, color: palette.TwClrIcnSecondary }} />
                  )}
                  <Typography component='h3' variant='body2' sx={{ fontWeight: 600 }}>
                    {label}
                  </Typography>
                  <Box sx={{ display: check === 'stalled' && limitLabels ? 'block' : tilesOnly }}>
                    <IconTooltip title={tooltip} disableRightMargin />
                  </Box>
                </Stack>
                <Typography component='div' sx={{ fontSize: 24, fontWeight: 600 }}>
                  {active ? (
                    <Link
                      component={RouterLink}
                      to={accessionLink(scope, { attention: check })}
                      onClick={() =>
                        trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_ATTENTION_ITEM_OPENED, {
                          item: check === 'aging' ? 'ageing' : check === 'missingSpecies' ? 'missing_species' : check,
                          count: counts[check],
                        })
                      }
                      aria-label={`${label}: ${counts[check]}`}
                      color={palette.TwClrTxtBrand}
                      underline='hover'
                    >
                      <FormattedNumber value={counts[check]} />
                    </Link>
                  ) : (
                    '0'
                  )}
                </Typography>
                <Typography variant='body2' sx={{ gridColumn: '1 / -1', display: active ? listOnly : 'block' }}>
                  {active ? description : clearText}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Card>
    </>
  );
};

export default NeedsAttention;
