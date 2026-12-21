import { type JSX, useEffect } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Icon, Tooltip } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import Card from 'src/components/common/Card';
import FormattedNumber from 'src/components/common/FormattedNumber';
import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import { useLatestSiteObservationResult } from 'src/hooks/observations';
import { useKnowledgeBaseLinks } from 'src/knowledgeBaseLinks';
import { useLazyGetAggregatedTrackingStatsQuery } from 'src/queries/generated/stats';
import strings from 'src/strings';

import HighestAndLowestSurvivalRateSpeciesCard from './HighestAndLowestSurvivalRateSpeciesCard';
import HighestAndLowestSurvivalRateStrataCard from './HighestAndLowestSurvivalRateStrataCard';
import LiveDeadPlantsPerSpeciesCard from './LiveDeadPlantsPerSpeciesCard';

type SurvivalRateCardProps = {
  plantingSiteId?: number;
  projectId?: number | 'all';
  organizationId?: number;
};

export default function SurvivalRateCard({
  plantingSiteId,
  projectId,
  organizationId,
}: SurvivalRateCardProps): JSX.Element {
  const theme = useTheme();
  const { isDesktop } = useDeviceInfo();
  const isProjectView = !plantingSiteId && typeof projectId === 'number';
  const knowledgeBaseLinks = useKnowledgeBaseLinks();
  const { observation: latestObservationResult, isLoading: isLoadingObservation } = useLatestSiteObservationResult(
    plantingSiteId,
    'Stratum'
  );

  const [getAggregatedTrackingStats, trackingStatsResponse] = useLazyGetAggregatedTrackingStatsQuery();

  useEffect(() => {
    if (isProjectView && typeof projectId === 'number') {
      void getAggregatedTrackingStats({ projectId }, true);
    }
  }, [getAggregatedTrackingStats, isProjectView, projectId]);

  const separatorStyles = {
    width: '1px',
    height: 'auto',
    backgroundColor: theme.palette.TwClrBrdrTertiary,
    marginRight: '24px',
    marginLeft: '24px',
  };

  return (
    <Card
      busy={isProjectView ? trackingStatsResponse.isFetching : isLoadingObservation}
      radius='8px'
      style={{ display: 'flex', 'justify-content': 'space-between', flexDirection: isDesktop ? 'row' : 'column' }}
    >
      <Box
        sx={{
          flexBasis: '100%',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <Typography
            sx={{
              fontSize: '20px',
              fontWeight: 600,
              marginRight: 1,
            }}
          >
            {isProjectView ? strings.AVERAGE_PROJECT_STRATA_SURVIVAL_RATE : strings.AVERAGE_STRATA_SURVIVAL_RATE}
          </Typography>
          <Tooltip
            title={strings.formatString(
              strings.WEIGHTED_SURVIVAL_RATE_TOOLTIP,
              <Link
                to={knowledgeBaseLinks['/observations.*/survival-rate-settings']}
                fontSize={'11px'}
                target='_blank'
                style={{ color: '#FFF', lineHeight: '16,5px' }}
              >
                {strings.KNOWLEDGE_BASE_ARTICLE_SURVIVAL_RATES}
              </Link>
            )}
          >
            <Box
              sx={{
                display: 'flex',
              }}
            >
              <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
            </Box>
          </Tooltip>
        </Box>
        <Box
          data-testid='survival-rate-value'
          sx={{
            display: 'flex',
            marginTop: 1,
            flexFlow: 'row wrap',
          }}
        >
          {(() => {
            const displayValue = isProjectView
              ? trackingStatsResponse.currentData?.survivalRate
              : latestObservationResult?.survivalRate;
            return displayValue !== undefined ? (
              <Typography
                sx={{
                  fontSize: '48px',
                  fontWeight: 600,
                  lineHeight: 1,
                }}
              >
                <FormattedNumber value={displayValue} />%
              </Typography>
            ) : (
              <Typography
                sx={{
                  fontSize: '20px',
                  fontWeight: 500,
                }}
              >
                {strings.CANNOT_BE_CALCULATED}
              </Typography>
            );
          })()}
        </Box>

        {latestObservationResult?.survivalRate === undefined && (
          <Box>
            {plantingSiteId && (
              <Typography>
                {strings.formatString(
                  strings.SET_T0_DATA_IN_THE,
                  <Link
                    fontSize='16px'
                    to={APP_PATHS.SURVIVAL_RATE_SETTINGS_V2.replace(':plantingSiteId', plantingSiteId.toString())}
                  >
                    {strings.SURVIVAL_RATE_SETTINGS}
                  </Link>
                )}
              </Typography>
            )}
          </Box>
        )}
      </Box>
      {(plantingSiteId || isProjectView) && (
        <>
          <div style={separatorStyles} />
          <Box
            sx={{
              flexBasis: '100%',
              marginTop: isDesktop ? 0 : 4,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Typography
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                  marginRight: 1,
                }}
              >
                {strings.STRATUM_SURVIVAL}
              </Typography>
              <Tooltip title={strings.STRATUM_SURVIVAL_TOOLTIP}>
                <Box
                  sx={{
                    display: 'flex',
                  }}
                >
                  <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
                </Box>
              </Tooltip>
            </Box>
            <Box
              sx={{
                paddingTop: 2,
              }}
            >
              <HighestAndLowestSurvivalRateStrataCard plantingSiteId={plantingSiteId} projectId={projectId} />
            </Box>
          </Box>
        </>
      )}
      {plantingSiteId && (
        <>
          <div style={separatorStyles} />
          <Box
            sx={{
              flexBasis: '100%',
              marginTop: isDesktop ? 0 : 6,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Typography
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                  marginRight: 1,
                }}
              >
                {strings.SPECIES_SURVIVAL}
              </Typography>
              <Tooltip title={strings.SPECIES_SURVIVAL_TOOLTIP}>
                <Box
                  sx={{
                    display: 'flex',
                  }}
                >
                  <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
                </Box>
              </Tooltip>
            </Box>
            <Box
              sx={{
                paddingTop: 2,
              }}
            >
              <HighestAndLowestSurvivalRateSpeciesCard
                plantingSiteId={plantingSiteId}
                organizationId={organizationId}
              />
            </Box>
          </Box>
          <div style={separatorStyles} />
          <Box
            sx={{
              flexBasis: '100%',
              marginTop: isDesktop ? 0 : 6,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Typography
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                  marginRight: 1,
                }}
              >
                {strings.SPECIES_SURVIVAL_BREAKDOWN}
              </Typography>
              <Tooltip title={strings.SPECIES_SURVIVAL_BREAKDOWN_TOOLTIP}>
                <Box
                  sx={{
                    display: 'flex',
                  }}
                >
                  <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
                </Box>
              </Tooltip>
            </Box>
            <Box
              sx={{
                paddingTop: 2,
              }}
            >
              <LiveDeadPlantsPerSpeciesCard plantingSiteId={plantingSiteId} organizationId={organizationId} />
            </Box>
          </Box>
        </>
      )}
    </Card>
  );
}
