import { type JSX, useMemo } from 'react';

import { Box, CircularProgress, useTheme } from '@mui/material';

import MapDrawerTable, { MapDrawerTableRow } from 'src/components/MapDrawerTable';
import { MapLayerFeatureId } from 'src/components/NewMap/types';
import PendingSurvivalRate from 'src/components/SurvivalRate/PendingSurvivalRate';
import Button from 'src/components/common/button/Button';
import { APP_PATHS } from 'src/constants';
import { useGetOneObservationResults } from 'src/hooks/observations';
import usePlantingSite from 'src/hooks/usePlantingSite';
import usePlantingSiteHistory from 'src/hooks/usePlantingSiteHistory';
import { useLocalization, useOrganization } from 'src/providers';
import { MonitoringPlotStatus, ObservationState } from 'src/types/Observations';
import {
  getBiomassObservationTotals,
  getBiomassPlotTotals,
  getBiomassStratumTotals,
  getBiomassSubstratumTotals,
} from 'src/utils/observation';
import { isManagerOrHigher } from 'src/utils/organization';

import { useAbandonObservationModal } from '../Abandon';
import { useReassignPlotModal } from '../Reassign';

type ObservationStatsProperties = {
  name: string | undefined;
  observedPermanentPlots?: number;
  totalPermanentPlots?: number;
  observedTemporaryPlots?: number;
  totalTemporaryPlots?: number;
  observedPlants: number | undefined;
  observedSpecies: number | undefined;
  observedDensity: number | undefined;
  observationState?: ObservationState;
  plotStatus?: MonitoringPlotStatus;
  plotType?: 'permanent' | 'temporary' | 'adHoc';
  survivalRate: number | undefined;
  survivalRatePending: boolean | undefined;
};

type ObservationStatsDrawerProps = {
  isBiomass?: boolean;
  layerFeatureId: MapLayerFeatureId;
  onViewOnMap?: () => void;
  plantingSiteId: number;
  observationId: number;
};

const ObservationStatsDrawer = ({
  isBiomass,
  layerFeatureId,
  onViewOnMap,
  plantingSiteId,
  observationId,
}: ObservationStatsDrawerProps): JSX.Element | undefined => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const { openAbandonObservationModal } = useAbandonObservationModal();
  const { openReassignPlotModal } = useReassignPlotModal();
  const { selectedOrganization } = useOrganization();
  const replaceObservationPlotEnabled = isManagerOrHigher(selectedOrganization);

  const { data: observationResultsResponse, isLoading: observationResultsLoading } = useGetOneObservationResults({
    observationId,
  });
  const { plantingSite, isLoading: plantingSiteLoading } = usePlantingSite(plantingSiteId);
  const results = useMemo(() => observationResultsResponse?.observation, [observationResultsResponse]);

  const { plantingSiteHistory: siteHistory, isLoading: plantingSiteHistoryLoading } = usePlantingSiteHistory({
    plantingSiteId,
    plantingSiteHistoryId: results?.plantingSiteHistoryId,
  });

  const isLoading = useMemo(
    () => observationResultsLoading || plantingSiteLoading || plantingSiteHistoryLoading,
    [observationResultsLoading, plantingSiteHistoryLoading, plantingSiteLoading]
  );

  const properties = useMemo((): ObservationStatsProperties | undefined => {
    if (layerFeatureId.layerId === 'sites') {
      const plots =
        results?.strata?.flatMap((startum) => startum.substrata)?.flatMap((substartum) => substartum.monitoringPlots) ??
        [];

      const totalPermanentPlots = plots.filter((plot) => plot.isPermanent).length;
      const totalTemporaryPlots = plots.filter((plot) => !plot.isPermanent).length;
      const observedPermanentPlots = plots.filter((plot) => plot.isPermanent && plot.completedTime).length;
      const observedTemporaryPlots = plots.filter((plot) => !plot.isPermanent && plot.completedTime).length;

      const totals = isBiomass ? getBiomassObservationTotals(results) : undefined;

      return {
        name: plantingSite?.name,
        observedPlants: totals ? totals.totalPlants : results?.totalPlants,
        observedSpecies: totals ? totals.totalSpecies : results?.totalSpecies,
        observedDensity: results?.observedDensity,
        observationState: results?.state,
        survivalRate: results?.survivalRate,
        survivalRatePending: results?.pending,
        totalPermanentPlots,
        totalTemporaryPlots,
        observedPermanentPlots,
        observedTemporaryPlots,
      };
    } else if (layerFeatureId.layerId === 'strata') {
      const stratumHistory = siteHistory?.strata?.find((_stratum) => _stratum.name === layerFeatureId.featureId);
      const stratum = plantingSite?.strata?.find((_stratum) => _stratum.name === layerFeatureId.featureId);
      const stratumResults = results?.strata?.find((_stratum) => _stratum.name === layerFeatureId.featureId);

      const plots = stratumResults?.substrata?.flatMap((substartum) => substartum.monitoringPlots) ?? [];

      const totalPermanentPlots = plots.filter((plot) => plot.isPermanent).length;
      const totalTemporaryPlots = plots.filter((plot) => !plot.isPermanent).length;
      const observedPermanentPlots = plots.filter((plot) => plot.isPermanent && plot.completedTime).length;
      const observedTemporaryPlots = plots.filter((plot) => !plot.isPermanent && plot.completedTime).length;
      const totals = isBiomass && stratumResults ? getBiomassStratumTotals(stratumResults) : undefined;

      return {
        name: stratumHistory?.name ?? stratum?.name,
        observedPlants: totals ? totals.totalPlants : stratumResults?.totalPlants,
        observedSpecies: totals ? totals.totalSpecies : stratumResults?.totalSpecies,
        observedDensity: stratumResults?.observedDensity,
        survivalRate: stratumResults?.survivalRate,
        survivalRatePending: stratumResults?.pending,
        totalPermanentPlots,
        totalTemporaryPlots,
        observedPermanentPlots,
        observedTemporaryPlots,
      };
    } else if (layerFeatureId.layerId === 'substrata') {
      const substratumHistory = siteHistory?.strata
        ?.flatMap((_stratum) => _stratum.substrata)
        .find((_substratum) => _substratum.substratumId === Number(layerFeatureId.featureId));
      const substratum = plantingSite?.strata
        ?.flatMap((_stratum) => _stratum.substrata)
        .find((_substratum) => _substratum.id === Number(layerFeatureId.featureId));
      const substratumResults = results?.strata
        ?.flatMap((_stratum) => _stratum.substrata)
        ?.find((_substratum) => _substratum.substratumId === Number(layerFeatureId.featureId));

      const plots = substratumResults?.monitoringPlots ?? [];

      const totalPermanentPlots = plots.filter((plot) => plot.isPermanent).length;
      const totalTemporaryPlots = plots.filter((plot) => !plot.isPermanent).length;
      const observedPermanentPlots = plots.filter((plot) => plot.isPermanent && plot.completedTime).length;
      const observedTemporaryPlots = plots.filter((plot) => !plot.isPermanent && plot.completedTime).length;
      const totals = isBiomass && substratumResults ? getBiomassSubstratumTotals(substratumResults) : undefined;

      return {
        name: substratumHistory?.name ?? substratum?.name,
        observedPlants: totals ? totals.totalPlants : substratumResults?.totalPlants,
        observedSpecies: totals ? totals.totalSpecies : substratumResults?.totalSpecies,
        observedDensity: substratumResults?.plantingDensity,
        survivalRate: substratumResults?.survivalRate,
        survivalRatePending: substratumResults?.pending,
        totalPermanentPlots,
        totalTemporaryPlots,
        observedPermanentPlots,
        observedTemporaryPlots,
      };
    } else if (
      layerFeatureId.layerId === 'permanentPlots' ||
      layerFeatureId.layerId === 'temporaryPlots' ||
      layerFeatureId.layerId === 'adHocPlots'
    ) {
      const plot = plantingSite?.strata
        ?.flatMap((_stratum) => _stratum.substrata)
        ?.flatMap((_substratum) => _substratum.monitoringPlots)
        .find((_plot) => _plot.id === Number(layerFeatureId.featureId));
      const allplotResults =
        results?.strata
          ?.flatMap((_stratum) => _stratum.substrata)
          ?.flatMap((_substratum) => _substratum.monitoringPlots) ?? [];
      const adHocPlots = results?.adHocPlot ? [results.adHocPlot] : [];
      const plotResults = [...allplotResults, ...adHocPlots].find(
        (_plot) => _plot.monitoringPlotId === Number(layerFeatureId.featureId)
      );
      const plotType = plotResults?.isAdHoc ? 'adHoc' : plotResults?.isPermanent ? 'permanent' : 'temporary';
      const plotStatus = plotResults?.isAdHoc ? 'Completed' : plotResults?.status;
      const totals = isBiomass && plotResults ? getBiomassPlotTotals(plotResults) : undefined;

      return {
        name: plot ? `${plot.plotNumber}` : plotResults ? `${plotResults.monitoringPlotNumber}` : undefined,
        observedPlants: totals ? totals.totalPlants : plotResults?.totalPlants,
        observedSpecies: totals ? totals.totalSpecies : plotResults?.totalSpecies,
        observedDensity: plotResults?.plantingDensity,
        plotType,
        plotStatus,
        survivalRate: plotResults?.survivalRate,
        survivalRatePending: plotResults?.pending,
      };
    } else {
      return undefined;
    }
  }, [isBiomass, layerFeatureId, plantingSite, results, siteHistory?.strata]);

  const rows = useMemo((): MapDrawerTableRow[] => {
    const drawerRows: MapDrawerTableRow[] = [];

    if (properties) {
      if (properties.plotType && results?.type !== 'Baseline Survey') {
        const value =
          properties.plotType === 'adHoc'
            ? strings.AD_HOC
            : properties.plotType === 'permanent'
              ? strings.PERMANENT
              : strings.TEMPORARY;
        drawerRows.push({
          key: strings.PLOT_TYPE,
          value,
        });
      }
      if (properties.plotStatus) {
        const value =
          properties.plotStatus === 'Claimed'
            ? strings.CLAIMED
            : properties.plotStatus === 'Completed'
              ? strings.COMPLETED
              : properties.plotStatus === 'Not Observed'
                ? strings.NOT_OBSERVED
                : properties.plotStatus === 'Unclaimed'
                  ? strings.UNCLAIMED
                  : strings.NO_DATA_YET;
        drawerRows.push({
          key: strings.STATUS,
          value,
        });
      }
      if (properties.observationState) {
        const value =
          properties.observationState === 'Abandoned'
            ? strings.COMPLETED_ENDED
            : properties.observationState === 'Completed'
              ? strings.COMPLETED
              : properties.observationState === 'InProgress'
                ? strings.IN_PROGRESS
                : properties.observationState === 'Overdue'
                  ? strings.OVERDUE
                  : properties.observationState === 'Upcoming'
                    ? strings.UPCOMING
                    : strings.NO_DATA_YET;
        drawerRows.push({
          key: strings.STATUS,
          value,
        });
      }

      if (results?.type === 'Baseline Survey') {
        if (
          properties.totalPermanentPlots !== undefined &&
          properties.observedPermanentPlots !== undefined &&
          properties.totalTemporaryPlots !== undefined &&
          properties.observedTemporaryPlots !== undefined
        ) {
          drawerRows.push({
            key: strings.PLOTS,
            value: `${properties.observedPermanentPlots + properties.observedTemporaryPlots} / ${properties.totalPermanentPlots + properties.totalTemporaryPlots}`,
          });
        }
      } else {
        if (properties.totalPermanentPlots !== undefined && properties.observedPermanentPlots !== undefined) {
          drawerRows.push({
            key: strings.PERMANENT_PLOTS,
            value: `${properties.observedPermanentPlots} / ${properties.totalPermanentPlots}`,
          });
        }

        if (properties.totalTemporaryPlots !== undefined && properties.observedTemporaryPlots !== undefined) {
          drawerRows.push({
            key: strings.TEMPORARY_PLOTS,
            value: `${properties.observedTemporaryPlots} / ${properties.totalTemporaryPlots}`,
          });
        }
      }

      drawerRows.push({
        key: strings.PLANTS,
        value: properties.observedPlants !== undefined ? `${properties.observedPlants}` : strings.NO_DATA_YET,
      });

      drawerRows.push({
        key: strings.SPECIES,
        value: properties.observedSpecies !== undefined ? `${properties.observedSpecies}` : strings.NO_DATA_YET,
      });

      if (!isBiomass) {
        drawerRows.push({
          key: strings.PLANT_DENSITY,
          value: properties.observedDensity ? `${properties.observedDensity}` : strings.NO_DATA_YET,
        });
      }

      if (!isBiomass && properties.plotType !== 'adHoc') {
        drawerRows.push({
          key: strings.SURVIVAL_RATE,
          value: properties.survivalRate ? (
            <PendingSurvivalRate
              pending={properties.survivalRatePending}
            >{`${properties.survivalRate}%`}</PendingSurvivalRate>
          ) : (
            strings.NO_DATA_YET
          ),
        });
      }
    }

    return drawerRows;
  }, [isBiomass, properties, results?.type, strings]);

  const stratumHasMonitoringPlots = useMemo(() => {
    if (layerFeatureId.layerId !== 'strata') {
      return false;
    }
    const stratumResults = results?.strata?.find((_stratum) => _stratum.name === layerFeatureId.featureId);
    const plots = stratumResults?.substrata?.flatMap((substratum) => substratum.monitoringPlots) ?? [];
    return plots.length > 0;
  }, [layerFeatureId, results]);

  const subheader = useMemo(() => {
    if (layerFeatureId.layerId === 'strata') {
      return stratumHasMonitoringPlots ? strings.SEE_MONITORING_PLOTS : undefined;
    } else if (
      layerFeatureId.layerId === 'permanentPlots' ||
      layerFeatureId.layerId === 'temporaryPlots' ||
      layerFeatureId.layerId === 'adHocPlots'
    ) {
      return strings.SEE_OBSERVATION_PLOT_DETAILS;
    } else {
      return undefined;
    }
  }, [layerFeatureId.layerId, stratumHasMonitoringPlots, strings]);

  const subheaderUrl = useMemo(() => {
    if (layerFeatureId.layerId === 'strata') {
      return stratumHasMonitoringPlots
        ? APP_PATHS.OBSERVATION_STRATUM_DETAILS_V2.replace(':observationId', `${observationId}`).replace(
            ':stratumName',
            layerFeatureId.featureId
          )
        : undefined;
    } else if (layerFeatureId.layerId === 'adHocPlots') {
      return APP_PATHS.OBSERVATION_DETAILS_V2.replace(':observationId', `${observationId}`);
    } else if (layerFeatureId.layerId === 'permanentPlots' || layerFeatureId.layerId === 'temporaryPlots') {
      if (results) {
        const plotStratum = results.strata.find((stratum) =>
          stratum.substrata
            .flatMap((substratum) => substratum.monitoringPlots)
            .some((plot) => plot.monitoringPlotId === Number(layerFeatureId.featureId))
        );
        if (plotStratum) {
          return APP_PATHS.OBSERVATION_MONITORING_PLOT_DETAILS_V2.replace(':observationId', `${observationId}`)
            .replace(':stratumName', plotStratum?.name)
            .replace(':monitoringPlotId', layerFeatureId.featureId);
        }
      }
    }
    return undefined;
  }, [layerFeatureId, observationId, results, stratumHasMonitoringPlots]);

  const actionButton = useMemo(() => {
    if (layerFeatureId.layerId === 'permanentPlots' || layerFeatureId.layerId === 'temporaryPlots') {
      const monitoringPlotId = Number(layerFeatureId.featureId);
      const isPermanent = layerFeatureId.layerId === 'permanentPlots';
      const allplotResults =
        results?.strata
          ?.flatMap((_stratum) => _stratum.substrata)
          ?.flatMap((_substratum) => _substratum.monitoringPlots) ?? [];
      const plotResults = allplotResults.find((_plot) => _plot.monitoringPlotId === monitoringPlotId);

      if (
        plotResults &&
        replaceObservationPlotEnabled &&
        plotResults.status !== 'Completed' &&
        plotResults.status !== 'Not Observed'
      ) {
        return (
          <Button
            id='reassignPlot'
            label={`${strings.REQUEST_REASSIGNMENT}...`}
            type='passive'
            onClick={() => openReassignPlotModal(observationId, monitoringPlotId, isPermanent)}
            priority='secondary'
          />
        );
      }
    }

    if (layerFeatureId.layerId === 'sites') {
      if (results && results.state !== 'Completed' && results.state !== 'Abandoned') {
        return (
          <Button
            id='abandonPlot'
            label={strings.END_OBSERVATION}
            type='passive'
            onClick={() => openAbandonObservationModal(observationId)}
            priority='secondary'
          />
        );
      }
    }
    return undefined;
  }, [
    layerFeatureId.featureId,
    layerFeatureId.layerId,
    observationId,
    openAbandonObservationModal,
    openReassignPlotModal,
    replaceObservationPlotEnabled,
    results,
    strings.END_OBSERVATION,
    strings.REQUEST_REASSIGNMENT,
  ]);

  if (isLoading) {
    return (
      <Box
        sx={{
          display: 'flex',
          width: '100%',
          justifyContent: 'center',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <>
      {properties && (
        <Box
          sx={{
            display: 'flex',
            width: '100%',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <MapDrawerTable header={properties.name} rows={rows} subheader={subheader} subheaderUrl={subheaderUrl} />
          {(onViewOnMap || actionButton) && (
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1,
                justifyContent: 'center',
                padding: theme.spacing(2),
              }}
            >
              {onViewOnMap && (
                <Button
                  id='viewPlotOnMap'
                  label={strings.VIEW_ON_MAP}
                  onClick={onViewOnMap}
                  priority='secondary'
                  type='passive'
                />
              )}
              {actionButton}
            </Box>
          )}
        </Box>
      )}
    </>
  );
};

export default ObservationStatsDrawer;
