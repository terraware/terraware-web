import { useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Button, Icon, Textfield, Tooltip } from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import Card from 'src/components/common/Card';
import { useLocalization } from 'src/providers';
import { useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import { getConditionString } from 'src/redux/features/observations/utils';
import LiveTreesPerSpecies from 'src/scenes/ObservationsRouterV2/SingleView/BiomassMeasurements/LiveTreesPerSpecies';
import ObservationDataNumbers from 'src/scenes/ObservationsRouterV2/SingleView/BiomassMeasurements/ObservationDataNumbers';
import EventLog from 'src/scenes/ObservationsRouterV2/SingleView/EventLog';
import ExtraData from 'src/scenes/ObservationsRouterV2/SingleView/ExtraData';
import MatchSpeciesModal from 'src/scenes/ObservationsRouterV2/SingleView/MatchSpeciesModal';
import MonitoringPlotPhotosWithActions from 'src/scenes/ObservationsRouterV2/SingleView/MonitoringPlotPhotosWithActions';
import UnrecognizedSpeciesPageMessage from 'src/scenes/ObservationsRouterV2/SingleView/UnrecognizedSpeciesPageMessage';
import useObservationExports from 'src/scenes/ObservationsRouterV2/useObservationExports';
import { useOnSaveMergedSpeciesRtk } from 'src/scenes/ObservationsRouterV2/useOnSaveMergedSpeciesRtk';
import { getDateTimeDisplayValue, getShortTime } from 'src/utils/dateFormatter';
import { getBiomassPlotUnrecognizedSpecies, hasObservationData, isMonitoringPlotObserved } from 'src/utils/observation';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

import EditBiomassQualitativeDataModal, { BiomassQualitativeFormData } from './EditBiomassQualitativeDataModal';
import useBiomassPlot from './useBiomassPlot';

const BiomassObservationDataTab = () => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const [getPlantingSite, plantingSiteResponse] = useLazyGetPlantingSiteQuery();
  const { biomassMeasurement, monitoringPlot, observationId, results } = useBiomassPlot();
  const isObserved = isMonitoringPlotObserved(monitoringPlot);

  useEffect(() => {
    if (results) {
      void getPlantingSite({ id: results.plantingSiteId, includeZones: false }, true);
    }
  }, [getPlantingSite, results]);

  const plantingSite = useMemo(() => plantingSiteResponse.data?.site, [plantingSiteResponse.data?.site]);

  const { downloadBiomassObservationDetails } = useObservationExports();

  const unrecognizedSpecies = useMemo(
    () => getBiomassPlotUnrecognizedSpecies(biomassMeasurement),
    [biomassMeasurement]
  );

  const defaultTimeZone = useDefaultTimeZone();
  const { activeLocale } = useLocalization();
  const [editQualitativeDataModalOpen, setEditQualitativeDataModalOpen] = useState(false);
  const [showPageMessage, setShowPageMessage] = useState(false);
  const [showMatchSpeciesModal, setShowMatchSpeciesModal] = useState(false);

  const soilPhoto = monitoringPlot?.media.find((m) => m.type === 'Soil');

  const soilTypeLabels: Record<string, string> = useMemo(
    () => ({
      Clay: strings.SOIL_TYPE_CLAY,
      SandyClay: strings.SOIL_TYPE_SANDY_CLAY,
      SandyClayLoam: strings.SOIL_TYPE_SANDY_CLAY_LOAM,
      ClayLoam: strings.SOIL_TYPE_CLAY_LOAM,
      SiltyClay: strings.SOIL_TYPE_SILTY_CLAY,
      SiltyClayLoam: strings.SOIL_TYPE_SILTY_CLAY_LOAM,
      SandyLoam: strings.SOIL_TYPE_SANDY_LOAM,
      LoamySand: strings.SOIL_TYPE_LOAMY_SAND,
      Sand: strings.SOIL_TYPE_SAND,
      Loam: strings.SOIL_TYPE_LOAM,
      SiltLoam: strings.SOIL_TYPE_SILT_LOAM,
      Silt: strings.SOIL_TYPE_SILT,
      Unknown: strings.SOIL_TYPE_UNKNOWN,
    }),
    [strings]
  );

  const soilTypeLabel = biomassMeasurement?.soilType ? soilTypeLabels[biomassMeasurement.soilType] : undefined;

  const tideLabels: Record<string, string> = useMemo(
    () => ({
      High: strings.HIGH,
      Low: strings.LOW,
    }),
    [strings]
  );

  const tideLabel = biomassMeasurement?.tide ? tideLabels[biomassMeasurement.tide] : undefined;
  const items = [
    {
      label: strings.TOTAL_PLANTS,
      tooltip: strings.BIOMASS_PLOT_TOTAL_PLANTS_TOOLTIP,
      value: biomassMeasurement ? biomassMeasurement.totalLive + biomassMeasurement.totalDead : undefined,
    },
    {
      label: strings.LIVE_PLANTS,
      tooltip: strings.BIOMASS_PLOT_LIVE_PLANTS_TOOLTIP,
      value: biomassMeasurement?.totalLive ?? 0,
    },
    {
      label: strings.DEAD_PLANTS,
      tooltip: strings.BIOMASS_PLOT_DEAD_PLANTS_TOOLTIP,
      value: biomassMeasurement?.totalDead ?? 0,
    },
    {
      label: strings.SPECIES,
      tooltip: strings.BIOMASS_PLOT_SPECIES_TOOLTIP,
      value: biomassMeasurement?.treeSpeciesCount,
    },
  ];

  const hasWater = typeof biomassMeasurement?.waterDepth === 'number';

  const extraItems = [
    {
      label: strings.PLOT_DESCRIPTION,
      value: biomassMeasurement?.description,
    },
    {
      label: strings.TYPE_OF_FOREST,
      value: biomassMeasurement?.forestType,
    },
    {
      label: strings.NUMBER_OF_SMALL_TREES,
      value:
        biomassMeasurement?.smallTreeCountLow || biomassMeasurement?.smallTreeCountHigh
          ? biomassMeasurement?.smallTreeCountLow === 1001
            ? '+1000'
            : `${biomassMeasurement?.smallTreeCountLow}-${biomassMeasurement?.smallTreeCountHigh}`
          : '0',
    },
    {
      label: strings.HERBACEOUS_COVER_PERCENT,
      value: biomassMeasurement?.herbaceousCoverPercent,
    },
    {
      label: strings.WATER_DEPTH_CM,
      value: !hasWater ? strings.NO_WATER : biomassMeasurement?.waterDepth,
    },
    {
      label: strings.SALINITY_PPT,
      value: !hasWater ? strings.NO_WATER : biomassMeasurement?.salinity,
    },
    {
      label: strings.PH,
      value: !hasWater ? strings.NO_WATER : biomassMeasurement?.ph,
    },
    {
      label: strings.TIDE,
      value: !hasWater ? strings.NO_WATER : tideLabel,
    },
    {
      label: strings.MEASUREMENT_TIME,
      value: !hasWater
        ? strings.NO_WATER
        : biomassMeasurement?.tideTime
          ? getDateTimeDisplayValue(new Date(biomassMeasurement?.tideTime).getTime(), undefined, activeLocale)
          : '- -',
    },
    {
      label: strings.PLOT_CONDITIONS,
      value: monitoringPlot?.conditions?.map((condition) => getConditionString(condition)).join(', ') || '- -',
    },
    {
      label: strings.FIELD_NOTES,
      value: monitoringPlot?.notes || '- -',
    },
  ];

  const onEditQualitativeData = useCallback(() => {
    setEditQualitativeDataModalOpen(true);
  }, []);

  const initialQualitativeData = useMemo((): BiomassQualitativeFormData | undefined => {
    if (monitoringPlot && biomassMeasurement) {
      return {
        conditions: monitoringPlot.conditions,
        notes: monitoringPlot.notes,
        biomassMeasurement,
      };
    } else {
      return undefined;
    }
  }, [biomassMeasurement, monitoringPlot]);

  const onSaveMergedSpecies = useOnSaveMergedSpeciesRtk({
    observationId,
    onComplete: () => setShowMatchSpeciesModal(false),
  });

  useEffect(() => {
    if (unrecognizedSpecies.length) {
      setShowPageMessage(true);
    }
  }, [unrecognizedSpecies.length]);

  return (
    <Card radius='24px'>
      {editQualitativeDataModalOpen && initialQualitativeData && (
        <EditBiomassQualitativeDataModal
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
          paddingBottom: 2,
          paddingTop: 3,
          alignItems: 'center',
        }}
      >
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '20px',
            lineHeight: '28px',
            fontWeight: 600,
            paddingRight: 1,
          }}
        >
          {strings.NUMBER_OF_LIVE_PLANTS_PER_SPECIES}
        </Typography>
        <Tooltip title={strings.BIOMASS_NUMBER_OF_LIVE_PLANTS_PER_SPECIES_TOOLTIP}>
          <Box
            sx={{
              display: 'flex',
            }}
          >
            <Icon name='info' fillColor={theme.palette.TwClrIcnSecondary} />
          </Box>
        </Tooltip>
      </Box>
      <Box
        sx={{
          height: '300px',
        }}
      >
        <LiveTreesPerSpecies treeSpecies={biomassMeasurement?.treeSpecies} />
      </Box>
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
          disabled={!unrecognizedSpecies || unrecognizedSpecies.length === 0}
          sx={{ fontWeight: '400 !important' }}
        />
        <Button
          priority='ghost'
          label={strings.EXPORT_DATA}
          icon='iconImport'
          onClick={() => void downloadBiomassObservationDetails(observationId)}
          disabled={!hasObservationData(results)}
          sx={{ fontWeight: '400 !important' }}
        />
      </Box>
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
              monitoringPlot?.claimedByName,
              getDateDisplayValue(monitoringPlot?.completedTime, plantingSite?.timeZone),
              getShortTime(
                monitoringPlot?.completedTime,
                activeLocale,
                plantingSite?.timeZone || defaultTimeZone.get().id
              )
            )}
          </Typography>
        )}
        {isObserved && (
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
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.SOIL_ASSESSMENT}
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gap: '16px',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(3,1fr)',
            justifyItems: 'start',
          }}
        >
          {soilPhoto && (
            <MonitoringPlotPhotosWithActions
              observationId={Number(observationId)}
              monitoringPlotId={Number(monitoringPlot?.monitoringPlotId)}
              photos={[soilPhoto]}
            />
          )}
          <Box>
            <Textfield
              id='soilDescription'
              label={strings.DESCRIPTION_NOTES}
              value={biomassMeasurement?.soilAssessment}
              preserveNewlines={true}
              type='text'
              display={true}
            />
          </Box>
          <Box>
            <Textfield display id='soilType' label={strings.SOIL_TYPE} type='text' value={soilTypeLabel} />
          </Box>
        </Box>
      </Box>
      {monitoringPlot?.monitoringPlotId && (
        <EventLog observationId={observationId} plotId={monitoringPlot.monitoringPlotId} isBiomass />
      )}
    </Card>
  );
};

export default BiomassObservationDataTab;
