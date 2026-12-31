import { type JSX, useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Message, Tabs, Tooltip } from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import { Crumb } from 'src/components/BreadCrumbs';
import Page from 'src/components/Page';
import { APP_PATHS } from 'src/constants';
import { useLocalization } from 'src/providers';
import { useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import { getShortDate } from 'src/utils/dateFormatter';
import { hasPendingResults } from 'src/utils/observation';
import useStickyTabs from 'src/utils/useStickyTabs';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

import BiomassObservationDataTab from './BiomassObservationDataTab';
import BiomassPhotosTab from './BiomassPhotosTab';
import InvasiveAndThreatenedSpeciesTab from './InvasiveAndThreatenedSpeciesTab';
import WoodySpeciesTab from './WoodySpeciesTab';
import useBiomassPlot from './useBiomassPlot';

const BiomassMeasurementsDetails = (): JSX.Element => {
  const theme = useTheme();
  const defaultTimezone = useDefaultTimeZone().get().id;
  const { activeLocale, strings } = useLocalization();
  const [searchParams] = useSearchParams();
  const plantingSiteIdParam = searchParams.get('plantingSiteId');
  const stratumName = useParams<{ stratumName?: string }>().stratumName;

  const [getPlantingSite, getPlantingSiteResult] = useLazyGetPlantingSiteQuery();

  const { monitoringPlot, observationId, results } = useBiomassPlot();
  const plantingSite = useMemo(() => getPlantingSiteResult.data?.site, [getPlantingSiteResult.data?.site]);

  useEffect(() => {
    if (results?.plantingSiteId) {
      void getPlantingSite({ id: results.plantingSiteId, includeZones: false }, true);
    }
  }, [getPlantingSite, results?.plantingSiteId]);

  const crumbs: Crumb[] = useMemo(() => {
    const crumbsData: Crumb[] = [
      {
        name: strings.OBSERVATIONS,
        to: plantingSiteIdParam
          ? `${APP_PATHS.OBSERVATIONS}?plantingSiteId=${plantingSiteIdParam}`
          : APP_PATHS.OBSERVATIONS,
      },
    ];

    if (stratumName !== undefined && results && plantingSite) {
      const completedDate = results.completedTime
        ? getDateDisplayValue(results.completedTime, plantingSite.timeZone)
        : undefined;
      const observationDate = getShortDate(completedDate ?? results.startDate, activeLocale);
      crumbsData.push(
        {
          name: `${observationDate} (${plantingSite.name})`,
          to: APP_PATHS.OBSERVATION_DETAILS_V2.replace(':observationId', `${observationId}`),
        },
        {
          name: stratumName,
          to: APP_PATHS.OBSERVATION_STRATUM_DETAILS_V2.replace(':observationId', `${observationId}`).replace(
            ':stratumName',
            stratumName
          ),
        }
      );
    }

    return crumbsData;
  }, [activeLocale, observationId, plantingSite, plantingSiteIdParam, results, stratumName, strings.OBSERVATIONS]);

  const title = useMemo(() => {
    if (results) {
      const completedDate = results.completedTime
        ? getDateDisplayValue(results.completedTime, plantingSite?.timeZone ?? defaultTimezone)
        : undefined;
      const observationDate = getShortDate(completedDate ?? results.startDate, activeLocale);
      const swCoordinatesLat = monitoringPlot?.boundary?.coordinates?.[0]?.[0]?.[1];
      const swCoordinatesLong = monitoringPlot?.boundary?.coordinates?.[0]?.[0]?.[0];
      const hasLocation = swCoordinatesLat !== undefined && swCoordinatesLong !== undefined;
      return (
        <Box sx={{ display: 'flex', alignItems: 'end' }}>
          <Typography sx={{ color: theme.palette.TwClrTxt, fontSize: '20px', lineHeight: '28px', fontWeight: 600 }}>
            {stratumName === undefined
              ? `${observationDate} (${plantingSite?.name ?? ''})`
              : monitoringPlot?.monitoringPlotNumber}
          </Typography>
          {hasLocation && (
            <Tooltip
              placement='bottom'
              slotProps={{ tooltip: { sx: { maxWidth: 'none' } } }}
              title={
                <Box>
                  <Typography sx={{ whiteSpace: 'nowrap' }}>
                    {strings.LOCATION}: {swCoordinatesLat}, {swCoordinatesLong}
                  </Typography>
                  <Typography>
                    {strings.ELEVATION}: {monitoringPlot?.elevationMeters} {strings.METERS}
                  </Typography>
                </Box>
              }
            >
              <Typography
                sx={{
                  color: theme.palette.TwClrTxtBrand,
                  fontSize: '16px',
                  fontWeight: 400,
                  paddingLeft: theme.spacing(1),
                }}
              >
                {strings.PLOT_INFO}
              </Typography>
            </Tooltip>
          )}
        </Box>
      );
    } else {
      return undefined;
    }
  }, [
    activeLocale,
    defaultTimezone,
    monitoringPlot?.boundary?.coordinates,
    monitoringPlot?.elevationMeters,
    monitoringPlot?.monitoringPlotNumber,
    plantingSite?.name,
    plantingSite?.timeZone,
    results,
    stratumName,
    strings,
    theme,
  ]);

  const tabs = useMemo(() => {
    return [
      {
        id: 'observationData',
        label: strings.PLOT,
        children: <BiomassObservationDataTab />,
      },
      {
        id: 'woodySpecies',
        label: strings.WOODY_SPECIES,
        children: <WoodySpeciesTab />,
      },
      {
        id: 'invasiveAndThreatenedSpecies',
        label: strings.HERBACEOUS_SPECIES,
        children: <InvasiveAndThreatenedSpeciesTab />,
      },
      {
        id: 'photosAndVideos',
        label: strings.PHOTOS_AND_VIDEOS,
        children: <BiomassPhotosTab />,
      },
    ];
  }, [strings.HERBACEOUS_SPECIES, strings.PHOTOS_AND_VIDEOS, strings.PLOT, strings.WOODY_SPECIES]);

  const { activeTab, onChangeTab } = useStickyTabs({
    defaultTab: 'observationData',
    tabs,
    viewIdentifier: 'biomassObservation',
  });

  return (
    <Page
      crumbs={crumbs}
      title={title}
      titleContainerStyle={{ paddingTop: 3, paddingBottom: 1 }}
      hierarchicalCrumbs={false}
    >
      {hasPendingResults(results) && (
        <Box sx={{ marginBottom: 4, width: '100%' }}>
          <Message body={strings.OBSERVATION_CALCULATIONS_ARE_IN_PROGRESS} priority='info' type='page' />
        </Box>
      )}
      <Box sx={{ width: '100%' }}>
        <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />
      </Box>
    </Page>
  );
};

export default BiomassMeasurementsDetails;
