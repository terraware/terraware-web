import { getDateDisplayValue } from '@terraware/web-components/utils';

import { ObservationResultsPayload } from 'src/queries/generated/observations';
import defaultStrings from 'src/strings';
import { getPlotStatus } from 'src/types/Observations';
import { escapeCsvFormula, makeCsv } from 'src/utils/csv';
import { getBiomassPlotTotals, getBiomassStratumPlotsObserved, getBiomassStratumTotals } from 'src/utils/observation';

import { BiomassStatsFields, getBiomassStatsCsvHeaders } from './biomassStatsColumns';

export type StratumCalculationsRow = BiomassStatsFields & {
  stratumName: string;
  totalLive?: number;
  totalPlants?: number;
  totalSpecies?: number;
};

/** The rows of the strata table, for an export built from the observation rather than the table. */
export const getStratumCalculationsRows = (results: ObservationResultsPayload): StratumCalculationsRow[] =>
  results.strata.map((stratum) => {
    const totals = getBiomassStratumTotals(stratum);
    return {
      ...stratum.biomassStats,
      numPlotsObserved: getBiomassStratumPlotsObserved(stratum),
      stratumName: stratum.name,
      totalLive: totals.totalLive,
      totalPlants: totals.totalPlants,
      totalSpecies: totals.totalSpecies,
    };
  });

export const makeStratumCalculationsCsv = (rows: StratumCalculationsRow[], strings: typeof defaultStrings): Blob =>
  makeCsv(
    [
      { key: 'stratumName', displayLabel: strings.STRATUM },
      { key: 'totalLive', displayLabel: strings.LIVE_PLANTS },
      { key: 'totalPlants', displayLabel: strings.TOTAL_PLANTS },
      { key: 'totalSpecies', displayLabel: strings.SPECIES },
      ...getBiomassStatsCsvHeaders(strings, { includePlotsObserved: true }),
    ],
    rows.map((row) => ({ ...row, stratumName: escapeCsvFormula(row.stratumName) })),
    false
  );

export type PlotCalculationsRow = BiomassStatsFields & {
  monitoringPlotNumber: number;
  stratumName: string;
  substratumName: string;
  dateObserved?: string;
  status: string;
  plotType: string;
  totalLive?: number;
  totalPlants?: number;
  totalSpecies?: number;
};

/** The rows of the monitoring plots table, for every plot of the observation rather than one stratum's. */
export const getPlotCalculationsRows = (
  results: ObservationResultsPayload,
  strings: typeof defaultStrings,
  timeZone?: string
): PlotCalculationsRow[] =>
  results.strata.flatMap((stratum) =>
    stratum.substrata.flatMap((substratum) =>
      substratum.monitoringPlots.map((plot) => {
        const totals = getBiomassPlotTotals(plot);
        return {
          ...plot.biomassStats,
          monitoringPlotNumber: plot.monitoringPlotNumber,
          stratumName: stratum.name,
          substratumName: substratum.name,
          dateObserved: plot.completedTime ? getDateDisplayValue(plot.completedTime, timeZone) : undefined,
          status: getPlotStatus(plot.status, strings),
          plotType: plot.isPermanent ? strings.PERMANENT : strings.TEMPORARY,
          totalLive: totals.totalLive,
          totalPlants: totals.totalPlants,
          totalSpecies: totals.totalSpecies,
        };
      })
    )
  );

export const makePlotCalculationsCsv = (rows: PlotCalculationsRow[], strings: typeof defaultStrings): Blob =>
  makeCsv(
    [
      { key: 'monitoringPlotNumber', displayLabel: strings.MONITORING_PLOT },
      { key: 'stratumName', displayLabel: strings.STRATUM },
      { key: 'substratumName', displayLabel: strings.SUBSTRATUM },
      { key: 'dateObserved', displayLabel: strings.DATE },
      { key: 'status', displayLabel: strings.STATUS },
      { key: 'plotType', displayLabel: strings.MONITORING_PLOT_TYPE },
      { key: 'totalLive', displayLabel: strings.LIVE_PLANTS },
      { key: 'totalPlants', displayLabel: strings.TOTAL_PLANTS },
      { key: 'totalSpecies', displayLabel: strings.SPECIES },
      ...getBiomassStatsCsvHeaders(strings),
    ],
    rows.map((row) => ({
      ...row,
      stratumName: escapeCsvFormula(row.stratumName),
      substratumName: escapeCsvFormula(row.substratumName),
    })),
    false
  );

export type AdHocPlotCalculationsRow = BiomassStatsFields & {
  monitoringPlotNumber?: number;
  plantingSiteName?: string;
  stratumName?: string;
  substratumName?: string;
  plotDescription?: string;
  dateObserved?: string;
  liveTrees?: number;
  totalPlants?: number;
  totalSpecies?: number;
};

export const makeAdHocPlotCalculationsCsv = (rows: AdHocPlotCalculationsRow[], strings: typeof defaultStrings): Blob =>
  makeCsv(
    [
      { key: 'monitoringPlotNumber', displayLabel: strings.PLOT },
      { key: 'plantingSiteName', displayLabel: strings.PLANTING_SITE },
      { key: 'stratumName', displayLabel: strings.STRATUM },
      { key: 'substratumName', displayLabel: strings.SUBSTRATUM },
      { key: 'plotDescription', displayLabel: strings.PLOT_DESCRIPTION },
      { key: 'dateObserved', displayLabel: strings.DATE_OBSERVED },
      { key: 'liveTrees', displayLabel: strings.LIVE_PLANTS },
      { key: 'totalPlants', displayLabel: strings.TOTAL_PLANTS },
      { key: 'totalSpecies', displayLabel: strings.SPECIES },
      ...getBiomassStatsCsvHeaders(strings),
    ],
    rows.map((row) => ({
      ...row,
      plantingSiteName: escapeCsvFormula(row.plantingSiteName),
      stratumName: escapeCsvFormula(row.stratumName),
      substratumName: escapeCsvFormula(row.substratumName),
      plotDescription: escapeCsvFormula(row.plotDescription),
    })),
    false
  );
