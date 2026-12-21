import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Button, Icon, IconTooltip } from '@terraware/web-components';
import { getDateDisplayValue, useDeviceInfo } from '@terraware/web-components/utils';

import Card from 'src/components/common/Card';
import { useGetOneObservationResults } from 'src/hooks/observations';
import { useLocalization } from 'src/providers';
import { useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import { getConditionString } from 'src/redux/features/observations/utils';
import ObservationDataNumbers from 'src/scenes/ObservationsRouterV2/SingleView/BiomassMeasurements/ObservationDataNumbers';
import EventLog from 'src/scenes/ObservationsRouterV2/SingleView/EventLog';
import ExtraData from 'src/scenes/ObservationsRouterV2/SingleView/ExtraData';
import MatchSpeciesModal from 'src/scenes/ObservationsRouterV2/SingleView/MatchSpeciesModal';
import UnrecognizedSpeciesPageMessage from 'src/scenes/ObservationsRouterV2/SingleView/UnrecognizedSpeciesPageMessage';
import useObservationExports from 'src/scenes/ObservationsRouterV2/useObservationExports';
import { useOnSaveMergedSpeciesRtk } from 'src/scenes/ObservationsRouterV2/useOnSaveMergedSpeciesRtk';
import { getShortTime } from 'src/utils/dateFormatter';
import { getObservationSpeciesDeadPlantsCount, getObservationSpeciesLivePlantsCount } from 'src/utils/observation';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

import SpeciesSurvivalRateChart from '../SpeciesSurvivalRateChart';
import SpeciesTotalPlantsChart from '../SpeciesTotalPlantsChart';
import useObservationSpecies from '../useObservationSpecies';
import EditMonitoringPlotQualitativeDataModal, {
  MonitoringPlotQualitativeFormData,
} from './EditMonitoringPlotQualitativeDataModal';
import MonitoringPlotSpeciesEditableTable from './MonitoringPlotSpeciesEditableTable';

const MonitoringPlotObservationDataTab = () => {
  const { isDesktop } = useDeviceInfo();
  const { strings } = useLocalization();
  const theme = useTheme();
  const params = useParams<{ observationId: string; monitoringPlotId: string }>();
  const observationId = Number(params.observationId);
  const monitoringPlotId = Number(params.monitoringPlotId);

  const [getPlantingSite, plantingSiteResponse] = useLazyGetPlantingSiteQuery();
  const { downloadAdHocObservationDetails } = useObservationExports();
  const { data: observationResultsResponse } = useGetOneObservationResults({ observationId });
  const results = useMemo(() => observationResultsResponse?.observation, [observationResultsResponse?.observation]);
  const monitoringPlot = useMemo(
    () =>
      results?.isAdHoc
        ? results?.adHocPlot
        : results?.strata
            .flatMap((stratum) => stratum.substrata)
            ?.flatMap((substratum) => substratum?.monitoringPlots)
            .find((plot) => plot.monitoringPlotId === monitoringPlotId),
    [monitoringPlotId, results?.adHocPlot, results?.isAdHoc, results?.strata]
  );
  const livePlants = useMemo(
    () => getObservationSpeciesLivePlantsCount(monitoringPlot?.species),
    [monitoringPlot?.species]
  );
  const deadPlants = useMemo(
    () => getObservationSpeciesDeadPlantsCount(monitoringPlot?.species),
    [monitoringPlot?.species]
  );

  const monitoringPlotSpecies = useObservationSpecies(
    monitoringPlot?.species ?? [],
    monitoringPlot?.unknownSpecies
  ).filter((s) => (s.totalLive ?? 0) + (s.totalDead ?? 0) + (s.totalExisting ?? 0) > 0);

  const monitoringPlotSpeciesData = monitoringPlot?.species;

  const unrecognizedSpecies = useMemo(() => {
    if (monitoringPlotSpeciesData) {
      const speciesWithNoIds = monitoringPlotSpeciesData.filter((plotSpecies) => plotSpecies.speciesId === undefined);
      const combinedNames = Array.from(
        new Set(
          speciesWithNoIds.map((plotSpecies) => plotSpecies.speciesName).filter((s): s is string => s !== undefined)
        )
      ).toSorted();

      return combinedNames;
    } else {
      return [];
    }
  }, [monitoringPlotSpeciesData]);

  const items = [
    {
      label: strings.TOTAL_PLANTS,
      tooltip: results?.isAdHoc ? strings.AD_HOC_PLOT_TOTAL_PLANTS_TOOLTIP : strings.PLOT_TOTAL_PLANTS_TOOLTIP,
      value: monitoringPlot?.totalPlants,
    },
    {
      label: strings.LIVE_PLANTS,
      tooltip: results?.isAdHoc ? strings.AD_HOC_PLOT_LIVE_PLANTS_TOOLTIP : strings.PLOT_LIVE_PLANTS_TOOLTIP,
      value: livePlants,
    },
    {
      label: strings.DEAD_PLANTS,
      tooltip: strings.PLOT_DEAD_PLANTS_TOOLTIP,
      value: deadPlants,
    },
    {
      label: strings.SPECIES,
      tooltip: results?.isAdHoc ? strings.AD_HOC_PLOT_SPECIES_TOOLTIP : strings.PLOT_SPECIES_TOOLTIP,
      value: monitoringPlot?.totalSpecies,
    },
    {
      label: strings.PLANT_DENSITY,
      tooltip: results?.isAdHoc ? strings.AD_HOC_PLOT_PLANT_DENSITY_TOOLTIP : strings.PLOT_PLANT_DENSITY_TOOLTIP,
      value: monitoringPlot?.plantingDensity,
    },
    {
      label: strings.SURVIVAL_RATE,
      tooltip: strings.PLOT_SURVIVAL_RATE_TOOLTIP,
      value: monitoringPlot?.isAdHoc
        ? strings.NOT_APPLICABLE_FOR_AD_HOC_PLOTS
        : monitoringPlot?.isPermanent
          ? `${monitoringPlot.survivalRate ?? '-'}%`
          : strings.NOT_CALCULATED_FOR_TEMPORARY_PLOTS,
      pending: monitoringPlot?.isPermanent && monitoringPlot.survivalRate !== undefined && monitoringPlot.pending,
    },
  ];

  useEffect(() => {
    if (results) {
      void getPlantingSite({ id: results.plantingSiteId, includeZones: false }, true);
    }
  }, [getPlantingSite, results]);

  const plantingSite = useMemo(() => plantingSiteResponse.data?.site, [plantingSiteResponse.data?.site]);

  const defaultTimeZone = useDefaultTimeZone();
  const { activeLocale } = useLocalization();
  const [editQualitativeDataModalOpen, setEditQualitativeDataModalOpen] = useState(false);
  const [showPageMessage, setShowPageMessage] = useState(false);
  const [showMatchSpeciesModal, setShowMatchSpeciesModal] = useState(false);

  const observedCoordinate = useMemo(() => {
    const coords = monitoringPlot?.coordinates ?? [];
    return coords.find((c) => c.position === 'SouthwestCorner') ?? coords[0];
  }, [monitoringPlot?.coordinates]);

  const observedLatitude = observedCoordinate?.gpsCoordinates?.coordinates?.[1];
  const observedLongitude = observedCoordinate?.gpsCoordinates?.coordinates?.[0];

  const initialQualitativeData = useMemo((): MonitoringPlotQualitativeFormData | undefined => {
    if (monitoringPlot) {
      return {
        conditions: monitoringPlot.conditions,
        notes: monitoringPlot.notes,
        latitude: observedLatitude !== undefined ? String(observedLatitude) : undefined,
        longitude: observedLongitude !== undefined ? String(observedLongitude) : undefined,
      };
    } else {
      return undefined;
    }
  }, [monitoringPlot, observedLatitude, observedLongitude]);

  const onEditQualitativeData = useCallback(() => {
    setEditQualitativeDataModalOpen(true);
  }, []);

  const onSaveMergedSpecies = useOnSaveMergedSpeciesRtk({
    observationId,
    onComplete: () => setShowMatchSpeciesModal(false),
  });

  useEffect(() => {
    if (unrecognizedSpecies.length) {
      setShowPageMessage(true);
    }
  }, [unrecognizedSpecies.length]);

  const extraItems = [
    {
      label: strings.PLOT_CONDITIONS,
      value: monitoringPlot?.conditions?.map((condition) => getConditionString(condition)).join(', ') || '- -',
    },
    {
      label: strings.FIELD_NOTES,
      value: monitoringPlot?.notes || '- -',
    },
    {
      label: strings.OBSERVED_GPS_COORDINATES,
      value:
        observedLatitude !== undefined && observedLongitude !== undefined
          ? `${observedLatitude}, ${observedLongitude}`
          : '- -',
    },
  ];

  return (
    <Card radius='24px'>
      {editQualitativeDataModalOpen && initialQualitativeData && (
        <EditMonitoringPlotQualitativeDataModal
          open={editQualitativeDataModalOpen}
          setOpen={setEditQualitativeDataModalOpen}
          initialFormData={initialQualitativeData}
        />
      )}
      {showPageMessage && (
        <UnrecognizedSpeciesPageMessage
          setShowMatchSpeciesModal={setShowMatchSpeciesModal}
          setShowPageMessage={setShowPageMessage}
          unrecognizedSpecies={unrecognizedSpecies}
        />
      )}
      {showMatchSpeciesModal && (
        <MatchSpeciesModal
          onClose={() => setShowMatchSpeciesModal(false)}
          onSave={onSaveMergedSpecies}
          unrecognizedSpecies={unrecognizedSpecies}
        />
      )}
      <ObservationDataNumbers items={items} isCompleted={!!monitoringPlot?.completedTime} />
      <Box
        sx={{
          display: 'flex',
          gap: 3,
          flexDirection: isDesktop ? 'row' : 'column',
          flexWrap: isDesktop ? 'wrap' : 'nowrap',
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
              alignContent: 'center',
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
            <IconTooltip
              title={
                results?.isAdHoc
                  ? strings.AD_HOC_NUMBER_OF_LIVE_PLANTS_PER_SPECIES_TOOLTIP
                  : strings.ASSIGNED_NUMBER_OF_LIVE_PLANTS_PER_SPECIES_TOOLTIP
              }
            />
          </Box>

          <Box
            sx={{
              height: '245px',
            }}
          >
            <SpeciesTotalPlantsChart
              chartId={'plotSpeciesTotalChart'}
              minHeight='245px'
              species={monitoringPlotSpecies}
            />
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
              chartId={'plotSpeciesSurvivalRate'}
              minHeight='245px'
              species={monitoringPlotSpecies}
              isTemporary={!monitoringPlot?.isPermanent}
              isAdHoc={monitoringPlot?.isAdHoc}
            />
          </Box>
        </Box>
      </Box>

      {results?.isAdHoc && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'end',
            borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
            paddingBottom: 1.5,
          }}
        >
          <Button
            priority='ghost'
            label={strings.MATCH_UNRECOGNIZED_SPECIES}
            icon='iconSynced'
            onClick={() => setShowMatchSpeciesModal(true)}
            disabled={unrecognizedSpecies.length === 0}
            sx={{ fontWeight: '400 !important' }}
          />
          <Button
            priority='ghost'
            label={strings.EXPORT_DATA}
            icon='iconImport'
            onClick={() => void downloadAdHocObservationDetails(observationId)}
            sx={{ fontWeight: '400 !important' }}
          />
        </Box>
      )}

      <Box
        sx={{
          paddingY: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        {monitoringPlot?.claimedByName && monitoringPlot?.completedTime && (
          <Typography
            sx={{
              fontSize: '14px',
            }}
          >
            {strings.formatString(
              strings.OBSERVED_BY_ON,
              monitoringPlot.claimedByName,
              getDateDisplayValue(monitoringPlot.completedTime, plantingSite?.timeZone),
              getShortTime(
                monitoringPlot.completedTime,
                activeLocale,
                plantingSite?.timeZone || defaultTimeZone.get().id
              )
            )}
          </Typography>
        )}
        {monitoringPlot && !!monitoringPlot.completedTime && (
          <Button
            id='edit'
            label={strings.EDIT}
            onClick={onEditQualitativeData}
            icon='iconEdit'
            priority='secondary'
            size='small'
          />
        )}
      </Box>
      <ExtraData items={extraItems} />
      <Box
        sx={{
          paddingTop: 2,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'self-start',
            paddingTop: 3,
          }}
        >
          <Icon name='info' fillColor={theme.palette.TwClrIcnSecondary} size='medium' />
          <Box>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
                paddingLeft: 1,
              }}
            >
              {strings.SPECIES_TABLE_INSTRUCTIONS}
            </Typography>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
                paddingLeft: 1,
              }}
            >
              {strings.SPECIES_TABLE_INSTRUCTIONS_NOTE}
            </Typography>
          </Box>
        </Box>
        <MonitoringPlotSpeciesEditableTable />
      </Box>
      {monitoringPlot?.monitoringPlotId && (
        <EventLog observationId={observationId} plotId={monitoringPlot?.monitoringPlotId} />
      )}
    </Card>
  );
};
export default MonitoringPlotObservationDataTab;
