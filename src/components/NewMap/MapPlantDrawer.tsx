import { type JSX, useMemo } from 'react';

import { Box } from '@mui/material';

import MapDrawerTable, { MapDrawerTableRow } from 'src/components/MapDrawerTable';
import { APP_PATHS } from 'src/constants';
import { useGetOneObservationResults } from 'src/hooks/observations';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useLocalization } from 'src/providers';
import { RecordedPlant } from 'src/types/Observations';
import { getShortDate } from 'src/utils/dateFormatter';

import { useFormatGPS } from './useFormatGPS';

type MapPlantDrawerProps = {
  monitoringPlotId: number;
  observationId: number;
  plant: RecordedPlant;
};

const MapPlantDrawer = ({ monitoringPlotId, observationId, plant }: MapPlantDrawerProps): JSX.Element | undefined => {
  const { activeLocale, strings } = useLocalization();

  const { currentData: observationResultResponse } = useGetOneObservationResults({
    observationId,
    depth: 'Plant',
  });

  const { species } = useOrganizationSpecies();

  const observationResult = useMemo(() => {
    return observationResultResponse?.observation;
  }, [observationResultResponse?.observation]);

  const observationUrl = useMemo(() => {
    if (observationResult) {
      return APP_PATHS.OBSERVATION_DETAILS_V2.replace(':observationId', `${observationResult.observationId}`);
    }
  }, [observationResult]);

  const resultAdHocPlot = observationResult?.adHocPlot;
  const resultStrata = observationResult?.strata;

  const monitoringPlot = useMemo(() => {
    const monitoringPlots =
      resultStrata?.flatMap((stratum) => stratum.substrata).flatMap((substratum) => substratum.monitoringPlots) ?? [];
    const adHocPlots = resultAdHocPlot ? [resultAdHocPlot] : [];

    return [...monitoringPlots, ...adHocPlots].find((plot) => plot.monitoringPlotId === monitoringPlotId);
  }, [monitoringPlotId, resultAdHocPlot, resultStrata]);

  const monitoringPlotClaimedByName = monitoringPlot?.claimedByName;

  const observer = useMemo(() => {
    return monitoringPlotClaimedByName;
  }, [monitoringPlotClaimedByName]);

  const formatGPS = useFormatGPS();

  const plantStatus = useMemo(() => {
    switch (plant.status) {
      case 'Live':
        return strings.LIVE;
      case 'Dead':
        return strings.DEAD;
      case 'Existing':
        return strings.EXISTING;
    }
  }, [plant.status, strings]);

  const plantSpecies = useMemo(() => {
    if (plant.speciesId) {
      return species.find((_species) => _species.id === plant.speciesId)?.scientificName ?? strings.UNKNOWN;
    } else {
      return plant.speciesName ?? strings.UNKNOWN;
    }
  }, [plant.speciesId, plant.speciesName, species, strings.UNKNOWN]);

  const rows = useMemo((): MapDrawerTableRow[] => {
    if (observationResult) {
      return [
        {
          key: strings.ACTIVITY_TYPE,
          value: strings.PLANTS,
        },
        {
          key: strings.STATUS,
          value: plantStatus,
        },
        {
          key: strings.SPECIES,
          value: plantSpecies,
        },
        {
          key: strings.OBSERVATION_DATE,
          value: getShortDate(observationResult.completedTime ?? observationResult.startDate, activeLocale),
          url: observationUrl,
        },
        {
          key: strings.OBSERVER_NAME,
          value: observer ?? strings.UNKNOWN,
        },
        {
          key: strings.LOCATION,
          value: formatGPS(plant.gpsCoordinates.coordinates[0], plant.gpsCoordinates.coordinates[1]),
        },
      ];
    } else {
      return [];
    }
  }, [
    activeLocale,
    formatGPS,
    observationUrl,
    observer,
    plant.gpsCoordinates.coordinates,
    plantSpecies,
    plantStatus,
    observationResult,
    strings,
  ]);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
      }}
    >
      <MapDrawerTable rows={rows} />
    </Box>
  );
};

export default MapPlantDrawer;
