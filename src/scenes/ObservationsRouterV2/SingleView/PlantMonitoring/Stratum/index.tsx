import React, { type JSX, useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';
import { getDateDisplayValue, useDeviceInfo } from '@terraware/web-components/utils';

import { Crumb } from 'src/components/BreadCrumbs';
import Page from 'src/components/Page';
import SurvivalRateMessageV2 from 'src/components/SurvivalRate/SurvivalRateMessageV2';
import SurvivalRateRecalculationMessage from 'src/components/SurvivalRate/SurvivalRateRecalculationMessage';
import Card from 'src/components/common/Card';
import { APP_PATHS } from 'src/constants';
import { useGetOneObservationResults } from 'src/hooks/observations';
import usePollPendingSurvivalRates from 'src/hooks/usePollPendingSurvivalRates';
import { useLocalization } from 'src/providers';
import { ObservationStratumVariabilityPayload } from 'src/queries/generated/observations';
import { useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import usePlotSettingsAccess from 'src/scenes/ObservationsRouterV2/PlotSettings/usePlotSettingsAccess';
import { getShortDate } from 'src/utils/dateFormatter';
import { hasPendingResults } from 'src/utils/observation';
import { getObservationSpeciesDeadPlantsCount, getObservationSpeciesLivePlantsCount } from 'src/utils/observation';

import ObservationDataNumbers from '../../BiomassMeasurements/ObservationDataNumbers';
import PlotRecommendationBanners from '../PlotRecommendationBanners';
import SpeciesSurvivalRateChart from '../SpeciesSurvivalRateChart';
import SpeciesTotalPlantsChart from '../SpeciesTotalPlantsChart';
import useObservationSpecies from '../useObservationSpecies';
import MonitoringPlotList from './MonitoringPlotList';

const getVariabilityStat = (
  variability: ObservationStratumVariabilityPayload,
  stratumName: string,
  strings: ReturnType<typeof useLocalization>['strings'],
  locale?: string
) => {
  const { hasSmallSample, measuredVariability, plausibleVariabilityRange, sampledPlotCount } = variability;
  const hasMeasurement = measuredVariability !== undefined && plausibleVariabilityRange !== undefined;
  if (!hasMeasurement && !hasSmallSample) {
    return undefined;
  }

  const percent = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const sampleCount = sampledPlotCount.toLocaleString(locale);
  const tooltip = [
    hasMeasurement &&
      strings.formatString(
        strings.MEASURED_VARIABILITY_X_LIKELY_Y_TO_Z_FROM_N_PLOTS,
        percent(measuredVariability),
        percent(plausibleVariabilityRange.low),
        percent(plausibleVariabilityRange.high),
        sampleCount
      ),
    hasSmallSample && strings.formatString(strings.WITH_ONLY_X_PLOTS_MEASURED, sampleCount, stratumName),
  ]
    .filter(Boolean)
    .join(' ');

  return {
    label: strings.VARIABILITY_PERCENT,
    value: hasMeasurement ? `${percent(measuredVariability)}%` : '-',
    tooltip,
  };
};

const StratumDetails = (): JSX.Element => {
  const theme = useTheme();
  const { activeLocale, strings } = useLocalization();
  const params = useParams<{ observationId: string; stratumName: string }>();
  const observationId = Number(params.observationId);
  const stratumName = params.stratumName;
  const [searchParams] = useSearchParams();
  const plantingSiteIdParam = searchParams.get('plantingSiteId');

  const { data: observationResultsResponse } = useGetOneObservationResults({ observationId });
  const [getPlantingSite, getPlantingSiteResult] = useLazyGetPlantingSiteQuery();
  const results = useMemo(() => observationResultsResponse?.observation, [observationResultsResponse?.observation]);
  const stratumResult = useMemo(
    () => results?.strata.find((stratum) => stratum.name === stratumName),
    [results?.strata, stratumName]
  );
  const plantingSite = useMemo(() => getPlantingSiteResult.data?.site, [getPlantingSiteResult.data?.site]);
  const { site, canView } = usePlotSettingsAccess(results?.plantingSiteId ?? 0);

  usePollPendingSurvivalRates(results?.plantingSiteId, hasPendingResults(results));

  useEffect(() => {
    if (results) {
      void getPlantingSite({ id: results.plantingSiteId, includeZones: false }, true);
    }
  }, [getPlantingSite, results]);

  const crumbs: Crumb[] = useMemo(() => {
    const crumbsData: Crumb[] = [
      {
        name: strings.OBSERVATIONS,
        to: plantingSiteIdParam
          ? `${APP_PATHS.OBSERVATIONS}?plantingSiteId=${plantingSiteIdParam}`
          : APP_PATHS.OBSERVATIONS,
      },
    ];

    if (results && plantingSite) {
      const completedDate = results.completedTime
        ? getDateDisplayValue(results.completedTime, plantingSite.timeZone)
        : undefined;
      const observationDate = getShortDate(completedDate ?? results.startDate, activeLocale);
      crumbsData.push({
        name: `${observationDate} (${plantingSite.name})`,
        to: APP_PATHS.OBSERVATION_DETAILS_V2.replace(':observationId', `${observationId}`),
      });
    }

    return crumbsData;
  }, [activeLocale, observationId, plantingSite, plantingSiteIdParam, results, strings.OBSERVATIONS]);

  const title = (
    <Typography
      color={theme.palette.TwClrTxt}
      sx={{
        fontSize: '20px',
        lineHeight: '28px',
        fontWeight: 600,
      }}
    >
      {stratumResult?.name ?? ''}
    </Typography>
  );

  const species = useObservationSpecies(stratumResult?.species ?? []);
  const { isDesktop } = useDeviceInfo();
  const livePlants = useMemo(() => getObservationSpeciesLivePlantsCount(species), [species]);
  const deadPlants = useMemo(() => getObservationSpeciesDeadPlantsCount(species), [species]);

  const hasObservedPermanentPlots = useMemo(() => {
    const permanentPlots =
      stratumResult?.substrata.flatMap((substratum) => substratum.monitoringPlots).filter((plot) => plot.isPermanent) ??
      [];

    return permanentPlots.some((plot) => plot.status === 'Completed');
  }, [stratumResult?.substrata]);

  const items: React.ComponentProps<typeof ObservationDataNumbers>['items'] = [
    { label: strings.TOTAL_PLANTS, tooltip: strings.TOOLTIP_TOTAL_PLANTS, value: stratumResult?.totalPlants },
    { label: strings.LIVE_PLANTS, tooltip: strings.TOOLTIP_LIVE_PLANTS, value: livePlants },
    { label: strings.DEAD_PLANTS, tooltip: strings.PLOT_DEAD_PLANTS_TOOLTIP, value: deadPlants },
    { label: strings.SPECIES, tooltip: strings.PLOT_SPECIES_TOOLTIP, value: stratumResult?.totalSpecies },
    {
      label: strings.PLANT_DENSITY,
      tooltip: strings.PLANT_DENSITY_MISSING_TOOLTIP,
      value: stratumResult?.observedDensity,
    },
    {
      label: strings.SURVIVAL_RATE,
      tooltip: strings.SURVIVAL_RATE_COLUMN_TOOLTIP,
      value: hasObservedPermanentPlots ? `${stratumResult?.survivalRate ?? '-'}%` : '-',
      pending: hasObservedPermanentPlots && stratumResult?.survivalRate !== undefined && stratumResult.pending,
    },
  ];

  const latest = site?.strata?.find(({ id }) => id === stratumResult?.stratumId)?.latestObservationVariability;
  const variability = latest?.observationId === observationId ? latest : stratumResult?.variability;
  if (canView && stratumResult && variability) {
    const variabilityStat = getVariabilityStat(variability, stratumResult.name, strings, activeLocale ?? undefined);
    if (variabilityStat) {
      items.push(variabilityStat);
    }
  }

  return (
    <Page crumbs={crumbs} title={title} hierarchicalCrumbs={false}>
      {results && stratumResult?.stratumId !== undefined && (
        <PlotRecommendationBanners
          siteId={results.plantingSiteId}
          observationId={observationId}
          stratumId={stratumResult.stratumId}
        />
      )}
      <SurvivalRateMessageV2 selectedPlantingSiteId={results?.plantingSiteId} />
      <SurvivalRateRecalculationMessage inProgress={!!stratumResult?.pending} />
      <Card radius='24px' style={{ width: '100%' }}>
        <ObservationDataNumbers items={items} isCompleted={!!stratumResult?.completedTime} />
        <Box
          sx={{
            display: 'flex',
            gap: 3,
            flexDirection: isDesktop ? 'row' : 'column',
            flexWrap: isDesktop ? 'wrap' : 'nowrap',
            marginBottom: 3,
          }}
        >
          <Box
            sx={{
              flex: 1,
              minWidth: isDesktop ? '500px' : 0,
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
                }}
              >
                {strings.NUMBER_OF_LIVE_PLANTS_PER_SPECIES}
              </Typography>
              <IconTooltip title={strings.NUMBER_OF_LIVE_PLANTS_PER_SPECIES_TOOLTIP} />
            </Box>
            <Box
              sx={{
                height: '245px',
              }}
            >
              <SpeciesTotalPlantsChart chartId='observationSpeciesTotalChart' minHeight='245px' species={species} />
            </Box>
          </Box>
          <Box
            sx={{
              flex: 1,
              minWidth: isDesktop ? '500px' : 0,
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
                }}
              >
                {strings.SURVIVAL_RATE_PER_SPECIES_AS_OF_THIS_OBSERVATION}
              </Typography>
              <IconTooltip title={strings.SURVIVAL_RATE_PER_SPECIES_AS_OF_THIS_OBSERVATION_TOOLTIP} />
            </Box>
            <Box
              sx={{
                height: '245px',
              }}
            >
              <SpeciesSurvivalRateChart
                chartId='observationSurvivalRateChart'
                species={hasObservedPermanentPlots ? species : []}
                minHeight='245px'
              />
            </Box>
          </Box>
        </Box>
        <MonitoringPlotList />
      </Card>
    </Page>
  );
};

export default StratumDetails;
