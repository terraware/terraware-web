import {
  BiomassTreeSpeciesResultsPayload,
  ExistingBiomassMeasurementPayload,
  ObservationMonitoringPlotResultsPayload,
  ObservationResultsPayload,
  ObservationStratumResultsPayload,
  ObservationSubstratumResultsPayload,
} from 'src/queries/generated/observations';
import { ObservationSpeciesResults, ObservationSpeciesResultsPayload } from 'src/types/Observations';

export type BiomassTotals = {
  totalDead?: number;
  totalLive?: number;
  totalPlants?: number;
  totalSpecies?: number;
  treeSpecies: BiomassTreeSpeciesResultsPayload[];
};

const EMPTY_BIOMASS_TOTALS: BiomassTotals = { treeSpecies: [] };

const summarizeBiomass = (measurements: ExistingBiomassMeasurementPayload[]): BiomassTotals => {
  if (measurements.length === 0) {
    return EMPTY_BIOMASS_TOTALS;
  }

  const speciesByKey = new Map<number | string, BiomassTreeSpeciesResultsPayload>();
  measurements.forEach((plotMeasurements) =>
    plotMeasurements.treeSpecies.forEach((species) => {
      const key = species.speciesId ?? species.speciesName;
      if (key === undefined) {
        return;
      }
      const merged = speciesByKey.get(key);
      speciesByKey.set(
        key,
        merged
          ? {
              ...merged,
              totalDead: merged.totalDead + species.totalDead,
              totalLive: merged.totalLive + species.totalLive,
            }
          : species
      );
    })
  );

  const totalLive = measurements.reduce((sum, plotMeasurements) => sum + plotMeasurements.totalLive, 0);
  const totalDead = measurements.reduce((sum, plotMeasurements) => sum + plotMeasurements.totalDead, 0);

  return {
    totalDead,
    totalLive,
    totalPlants: totalLive + totalDead,
    totalSpecies: speciesByKey.size,
    treeSpecies: [...speciesByKey.values()],
  };
};

const biomassMeasurementsOf = (strata: ObservationStratumResultsPayload[]) =>
  strata
    .flatMap((stratum) => stratum.substrata)
    .flatMap((substratum) => substratum.monitoringPlots)
    .map((plot) => plot.biomassMeasurements)
    .filter((plotMeasurements) => plotMeasurements !== undefined);

export const getBiomassPlotTotals = (plot: ObservationMonitoringPlotResultsPayload): BiomassTotals =>
  plot.biomassMeasurements ? summarizeBiomass([plot.biomassMeasurements]) : EMPTY_BIOMASS_TOTALS;

export const getBiomassSubstratumTotals = (substratum: ObservationSubstratumResultsPayload): BiomassTotals =>
  summarizeBiomass(
    substratum.monitoringPlots
      .map((plot) => plot.biomassMeasurements)
      .filter((plotMeasurements) => plotMeasurements !== undefined)
  );

export const getBiomassStratumTotals = (stratum: ObservationStratumResultsPayload): BiomassTotals =>
  summarizeBiomass(biomassMeasurementsOf([stratum]));

export const getBiomassObservationTotals = (results: ObservationResultsPayload | undefined): BiomassTotals =>
  results ? summarizeBiomass(biomassMeasurementsOf(results.strata)) : EMPTY_BIOMASS_TOTALS;

const unmatchedName = (speciesId: number | undefined, name: string | undefined) =>
  speciesId === undefined ? name : undefined;

const unrecognizedSpeciesIn = (measurements: ExistingBiomassMeasurementPayload[]): string[] =>
  Array.from(
    new Set(
      measurements
        .flatMap((measurement) => [
          ...measurement.additionalSpecies.map((species) => unmatchedName(species.speciesId, species.scientificName)),
          ...measurement.quadrats.flatMap((quadrat) =>
            quadrat.species.map((species) => unmatchedName(species.speciesId, species.speciesName))
          ),
          ...measurement.trees.map((tree) => unmatchedName(tree.speciesId, tree.speciesName)),
        ])
        .filter((name): name is string => name !== undefined)
    )
  ).toSorted();

export const getBiomassPlotUnrecognizedSpecies = (
  measurements: ExistingBiomassMeasurementPayload | undefined
): string[] => (measurements ? unrecognizedSpeciesIn([measurements]) : []);

export const getBiomassObservationUnrecognizedSpecies = (results: ObservationResultsPayload | undefined): string[] =>
  results ? unrecognizedSpeciesIn(biomassMeasurementsOf(results.strata)) : [];

export const isMonitoringPlotObserved = (plot: ObservationMonitoringPlotResultsPayload | undefined): boolean =>
  plot?.completedTime !== undefined && plot.status === 'Completed';

export const getBiomassStratumPlotsObserved = (stratum: ObservationStratumResultsPayload): number | undefined => {
  const plots = stratum.substrata.flatMap((substratum) => substratum.monitoringPlots);
  return plots.length ? plots.filter(isMonitoringPlotObserved).length : stratum.biomassStats?.numPlotsObserved;
};

export const getObservationSpeciesLivePlantsCount = (
  species: ObservationSpeciesResults[] | ObservationSpeciesResultsPayload[] | undefined
): number | undefined => {
  return species && species.length > 0 ? species.reduce((sum, s) => sum + (s.totalLive || 0), 0) : undefined;
};

export const getObservationSpeciesDeadPlantsCount = (
  species: ObservationSpeciesResults[] | ObservationSpeciesResultsPayload[] | undefined
): number | undefined => {
  return species && species.length > 0 ? species?.reduce((sum, s) => sum + (s.totalDead || 0), 0) : undefined;
};

export const hasObservationData = (results: ObservationResultsPayload | undefined): boolean =>
  results !== undefined &&
  (results.completedTime !== undefined ||
    results.totalPlants !== undefined ||
    isMonitoringPlotObserved(results.adHocPlot) ||
    results.strata.some(
      (stratum) =>
        stratum.completedTime !== undefined ||
        stratum.substrata.some(
          (substratum) =>
            substratum.completedTime !== undefined ||
            substratum.monitoringPlots.some((plot) => isMonitoringPlotObserved(plot))
        )
    ));

export const hasPendingResults = (results: ObservationResultsPayload | undefined): boolean =>
  !!results &&
  (results.pending ||
    results.strata.some(
      (stratum) =>
        stratum.pending ||
        stratum.substrata.some(
          (substratum) => substratum.pending || substratum.monitoringPlots.some((plot) => plot.pending)
        )
    ));

/** A stem of a multi-stem tree. Older servers call this growth form "Trunk" rather than "Stem". */
export const isStemGrowthForm = (treeGrowthForm: string): boolean =>
  treeGrowthForm === 'Stem' || treeGrowthForm === 'Trunk';
