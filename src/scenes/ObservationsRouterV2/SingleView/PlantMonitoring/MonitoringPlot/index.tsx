import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Message, Tabs, Tooltip } from '@terraware/web-components';

import { Crumb } from 'src/components/BreadCrumbs';
import Page from 'src/components/Page';
import SurvivalRateMessageV2 from 'src/components/SurvivalRate/SurvivalRateMessageV2';
import SurvivalRateRecalculationMessage from 'src/components/SurvivalRate/SurvivalRateRecalculationMessage';
import { APP_PATHS } from 'src/constants';
import { useGetOneObservationResults } from 'src/hooks/observations';
import usePollPendingSurvivalRates from 'src/hooks/usePollPendingSurvivalRates';
import useUpdateUserPreferences from 'src/hooks/useUpdateUserPreferences';
import { useLocalization, useOrganization } from 'src/providers';
import { useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import VirtualWalkthroughModal from 'src/scenes/VirtualWalkthrough/VirtualWalkthroughModal';
import { hasPendingResults } from 'src/utils/observation';
import useStickyTabs from 'src/utils/useStickyTabs';

import MonitoringPlotObservationDataTab from './MonitoringPlotObservationDataTab';
import MonitoringPlotPhotosTab from './MonitoringPlotPhotosTab';
import VirtualPlotData from './VirtualPlotData';

// dismissals are tracked per plot observation, so one deviated plot being acknowledged doesn't
// hide the notice on the next one
const PREF_DISMISSED_LOCATION_DEVIATION_BANNERS = 'observations.dismissedPlotLocationDeviationBanners';

const MonitoringPlotDetails = (): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { orgPreferences, selectedOrganization } = useOrganization();
  const updateUserPreferences = useUpdateUserPreferences();
  const organizationId = selectedOrganization?.id;
  const [dismissedPlotObservationKey, setDismissedPlotObservationKey] = useState<string>();
  const params = useParams<{ observationId: string; stratumName: string; monitoringPlotId: string }>();
  const observationId = Number(params.observationId);
  const stratumName = params.stratumName;
  const monitoringPlotId = Number(params.monitoringPlotId);
  const [searchParams, setSearchParams] = useSearchParams();
  const plantingSiteIdParam = searchParams.get('plantingSiteId');
  const { data: observationResultsResponse } = useGetOneObservationResults({ observationId });
  const [getPlantingSite, getPlantingSiteResult] = useLazyGetPlantingSiteQuery();
  const results = useMemo(() => observationResultsResponse?.observation, [observationResultsResponse?.observation]);
  const plantingSite = useMemo(() => getPlantingSiteResult.data?.site, [getPlantingSiteResult.data?.site]);

  usePollPendingSurvivalRates(results?.plantingSiteId, hasPendingResults(results));

  const monitoringPlot = useMemo(
    () =>
      results?.isAdHoc
        ? results?.adHocPlot
        : results?.strata
            .flatMap((stratumResults) => stratumResults.substrata)
            ?.flatMap((substratumResults) => substratumResults?.monitoringPlots)
            .find((plot) => plot.monitoringPlotId === monitoringPlotId),
    [monitoringPlotId, results?.adHocPlot, results?.isAdHoc, results?.strata]
  );

  const substratum = useMemo(
    () =>
      results?.isAdHoc
        ? undefined
        : results?.strata
            .flatMap((stratumResults) => stratumResults.substrata)
            .find((substratumResults) =>
              substratumResults.monitoringPlots.some((plot) => plot.monitoringPlotId === monitoringPlotId)
            ),
    [monitoringPlotId, results?.isAdHoc, results?.strata]
  );

  const stratum = useMemo(
    () =>
      results?.isAdHoc
        ? undefined
        : results?.strata.find((stratumResults) =>
            stratumResults.substrata.some(
              (substratumResults) => substratumResults.substratumId === substratum?.substratumId
            )
          ),
    [results?.isAdHoc, results?.strata, substratum?.substratumId]
  );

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

    if (!results?.isAdHoc && plantingSite && stratumName) {
      crumbsData.push({
        name: plantingSite.name,
        to: APP_PATHS.OBSERVATION_DETAILS_V2.replace(':observationId', `${observationId}`),
      });
      crumbsData.push({
        name: stratumName,
        to: APP_PATHS.OBSERVATION_STRATUM_DETAILS_V2.replace(':observationId', `${observationId}`).replace(
          ':stratumName',
          stratumName
        ),
      });
    }

    return crumbsData;
  }, [observationId, plantingSite, plantingSiteIdParam, results?.isAdHoc, stratumName, strings.OBSERVATIONS]);

  // an explanation photo indicates a location deviation (when a plot is set up
  // > 20m from its assigned location)
  const hasLocationDeviation = useMemo(
    () => !!monitoringPlot?.photos?.some((photo) => photo.type === 'Explanation'),
    [monitoringPlot?.photos]
  );

  const title = useMemo(() => {
    const swCoordinatesLat = monitoringPlot?.boundary?.coordinates?.[0]?.[0]?.[1];
    const swCoordinatesLng = monitoringPlot?.boundary?.coordinates?.[0]?.[0]?.[0];

    // where the plot was actually set up is recorded on the corner photos themselves; the southwest
    // corner is the one the assigned coordinates above are taken from, so it is the comparable pair
    const fieldSwCoordinates = monitoringPlot?.photos?.find(
      (photo) => photo.type === 'Plot' && photo.position === 'SouthwestCorner' && photo.gpsCoordinates
    )?.gpsCoordinates?.coordinates;

    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'end',
        }}
      >
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '20px',
            lineHeight: '28px',
            fontWeight: 600,
          }}
        >
          {monitoringPlot?.monitoringPlotNumber}
        </Typography>
        <Tooltip
          placement='bottom'
          slotProps={{ tooltip: { sx: { maxWidth: 'none' } } }}
          title={
            <Box>
              {!monitoringPlot?.isAdHoc && (
                <Typography>
                  {strings.STRATUM}: {stratum?.name}
                </Typography>
              )}
              {!monitoringPlot?.isAdHoc && (
                <Typography>
                  {strings.SUBSTRATUM}: {substratum?.name}
                </Typography>
              )}
              <Typography>
                {strings.PLOT_TYPE}:{' '}
                {monitoringPlot?.isAdHoc
                  ? strings.AD_HOC
                  : monitoringPlot?.isPermanent
                    ? strings.PERMANENT
                    : strings.TEMPORARY}
              </Typography>
              <Typography
                sx={{
                  whiteSpace: 'nowrap',
                }}
              >
                {strings.ASSIGNED_LOCATION}: {swCoordinatesLat}, {swCoordinatesLng}
              </Typography>
              {fieldSwCoordinates && (
                <Typography
                  sx={{
                    whiteSpace: 'nowrap',
                  }}
                >
                  {strings.FIELD_LOCATION}: {fieldSwCoordinates[1]}, {fieldSwCoordinates[0]}
                  {hasLocationDeviation ? ` ${strings.MORE_THAN_20M_FROM_ASSIGNED_LOCATION}` : ''}
                </Typography>
              )}
              <Typography>
                {strings.ELEVATION}: {monitoringPlot?.elevationMeters} {strings.METERS}
              </Typography>
            </Box>
          }
        >
          <Typography
            color={theme.palette.TwClrTxtBrand}
            sx={{
              fontSize: '16px',
              fontWeight: 400,
              paddingLeft: theme.spacing(1),
            }}
          >
            {strings.PLOT_INFO}
          </Typography>
        </Tooltip>
      </Box>
    );
  }, [hasLocationDeviation, monitoringPlot, stratum?.name, strings, substratum?.name, theme]);

  const tabs = useMemo(() => {
    return [
      {
        id: 'observationData',
        label: strings.OBSERVATION_DATA,
        children: <MonitoringPlotObservationDataTab />,
      },
      {
        id: 'photosAndVideos',
        label: strings.PHOTOS_AND_VIDEOS,
        children: <MonitoringPlotPhotosTab />,
      },
    ];
  }, [strings.OBSERVATION_DATA, strings.PHOTOS_AND_VIDEOS]);

  const { activeTab, onChangeTab } = useStickyTabs({
    defaultTab: 'observationData',
    tabs,
    viewIdentifier: 'monitoringPlotObservation',
  });

  // a permanent plot is observed repeatedly, so the banner is scoped to this plot's observation
  const plotObservationKey = `${observationId}-${monitoringPlotId}`;

  const dismissedLocationDeviationBanners = useMemo(
    () => (orgPreferences[PREF_DISMISSED_LOCATION_DEVIATION_BANNERS] as string[] | undefined) ?? [],
    [orgPreferences]
  );

  const showLocationDeviationBanner =
    hasLocationDeviation &&
    !dismissedLocationDeviationBanners.includes(plotObservationKey) &&
    dismissedPlotObservationKey !== plotObservationKey;

  const dismissLocationDeviationBanner = useCallback(() => {
    // remember which plot was dismissed rather than a bare flag: the route reuses this component
    // when navigating between plots, so a boolean would carry over to the next plot
    setDismissedPlotObservationKey(plotObservationKey);
    if (organizationId !== undefined) {
      const dismissed = Array.from(new Set([...dismissedLocationDeviationBanners, plotObservationKey]));
      void updateUserPreferences({ [PREF_DISMISSED_LOCATION_DEVIATION_BANNERS]: dismissed }, organizationId);
    }
  }, [dismissedLocationDeviationBanners, organizationId, plotObservationKey, updateUserPreferences]);

  const virtualWalkthroughParam = searchParams.get('virtualWalkthrough');
  const virtualWalkthroughFileId = virtualWalkthroughParam ? Number(virtualWalkthroughParam) : undefined;

  const handleCloseVirtualWalkthroughModal = useCallback(() => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('virtualWalkthrough');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  return (
    <Page crumbs={crumbs} title={title} hierarchicalCrumbs={false}>
      {virtualWalkthroughFileId && monitoringPlot && results && (
        <VirtualWalkthroughModal
          observationId={observationId}
          fileId={virtualWalkthroughFileId}
          editable={true}
          onClose={handleCloseVirtualWalkthroughModal}
          belowComponent={<VirtualPlotData monitoringPlot={monitoringPlot} plantingSiteId={results.plantingSiteId} />}
        />
      )}
      {showLocationDeviationBanner && (
        <Box
          sx={{
            marginBottom: theme.spacing(4),
            width: '100%',
          }}
        >
          <Message
            type='page'
            priority='info'
            body={strings.PLOT_OBSERVATION_LOCATION_DEVIATION_INFO}
            showCloseButton
            onClose={dismissLocationDeviationBanner}
          />
        </Box>
      )}
      {!results?.isAdHoc && (
        <>
          <SurvivalRateMessageV2 selectedPlantingSiteId={results?.plantingSiteId} />
          <SurvivalRateRecalculationMessage inProgress={!!monitoringPlot?.pending} />
        </>
      )}
      <Box
        sx={{
          width: '100%',
        }}
      >
        <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />
      </Box>
    </Page>
  );
};

export default MonitoringPlotDetails;
