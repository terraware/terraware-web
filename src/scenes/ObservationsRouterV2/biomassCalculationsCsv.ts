import { ObservationResultsPayload } from 'src/queries/generated/observations';
import defaultStrings from 'src/strings';
import { escapeCsvFormula, makeCsv } from 'src/utils/csv';
import { getBiomassStratumTotals } from 'src/utils/observation';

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
