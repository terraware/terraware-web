import React, { useCallback, useMemo } from 'react';

import { EditableTableColumn } from '@terraware/web-components';
import { MRT_Cell } from 'material-react-table';

import FormattedNumber from 'src/components/common/FormattedNumber';
import { useLocalization } from 'src/providers';
import { BiomassStatsPayload } from 'src/queries/generated/observations';
import defaultStrings from 'src/strings';
import { makeNumberRangeFilterFn } from 'src/utils/tableFilters';
import { useNumberLocale } from 'src/utils/useNumberFormatter';

/** The calculations a biomass observation reports for a plot or a stratum. Every field is optional. */
export type BiomassStatsFields = Partial<BiomassStatsPayload>;

type BiomassStatsColumnSpec = {
  id: string;
  label: (strings: typeof defaultStrings) => string;
  decimals?: number;
  value: (stats: BiomassStatsFields) => number | undefined;
};

const roundToDisplayed = (value: number | undefined, decimals?: number) => {
  if (value === undefined || decimals === undefined) {
    return value;
  }
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

const PLOTS_OBSERVED_COLUMN: BiomassStatsColumnSpec = {
  id: 'numPlotsObserved',
  label: (strings) => strings.PLOTS_OBSERVED,
  value: (stats) => stats.numPlotsObserved,
};

const BIOMASS_STATS_COLUMNS: BiomassStatsColumnSpec[] = [
  { id: 'numTrees', label: (strings) => strings.TREES, value: (stats) => stats.numTrees },
  { id: 'numShrubs', label: (strings) => strings.SHRUBS, value: (stats) => stats.numShrubs },
  { id: 'numTreeSpecies', label: (strings) => strings.TREE_SPECIES, value: (stats) => stats.numTreeSpecies },
  { id: 'numShrubSpecies', label: (strings) => strings.SHRUB_SPECIES, value: (stats) => stats.numShrubSpecies },
  { id: 'numLargeTrees', label: (strings) => strings.LARGE_TREES, value: (stats) => stats.numLargeTrees },
  {
    id: 'treesPerHectare',
    label: (strings) => strings.MEAN_TREES_PER_HECTARE,
    decimals: 1,
    value: (stats) => stats.treesPerHectare,
  },
  {
    id: 'shrubsPerHectare',
    label: (strings) => strings.MEAN_SHRUBS_PER_HECTARE,
    decimals: 1,
    value: (stats) => stats.shrubsPerHectare,
  },
  {
    id: 'minTreeHeightM',
    label: (strings) => strings.MIN_HEIGHT_M,
    decimals: 1,
    value: (stats) => stats.minTreeHeightM,
  },
  {
    id: 'maxTreeHeightM',
    label: (strings) => strings.MAX_HEIGHT_M,
    decimals: 1,
    value: (stats) => stats.maxTreeHeightM,
  },
  {
    id: 'meanTreeHeightM',
    label: (strings) => strings.MEAN_HEIGHT_M,
    decimals: 1,
    value: (stats) => stats.meanTreeHeightM,
  },
  { id: 'minTreeDbhCm', label: (strings) => strings.MIN_DBH_CM, decimals: 1, value: (stats) => stats.minTreeDbhCm },
  { id: 'maxTreeDbhCm', label: (strings) => strings.MAX_DBH_CM, decimals: 1, value: (stats) => stats.maxTreeDbhCm },
  { id: 'meanTreeDbhCm', label: (strings) => strings.MEAN_DBH_CM, decimals: 1, value: (stats) => stats.meanTreeDbhCm },
  {
    id: 'meanHerbaceousCoverPercent',
    label: (strings) => strings.MEAN_HERBACEOUS_COVER_PERCENT,
    decimals: 1,
    value: (stats) => stats.meanHerbaceousCoverPercent,
  },
];

export const BIOMASS_STATS_COLUMN_IDS = [PLOTS_OBSERVED_COLUMN, ...BIOMASS_STATS_COLUMNS].map(({ id }) => id);

export const BIOMASS_STATS_HIDDEN_BY_DEFAULT = Object.fromEntries(BIOMASS_STATS_COLUMNS.map(({ id }) => [id, false]));

export type UseBiomassStatsColumnsOptions = {
  /** Only strata report how many plots a calculation covers. */
  includePlotsObserved?: boolean;
};

const columnSpecs = ({ includePlotsObserved = false }: UseBiomassStatsColumnsOptions) =>
  includePlotsObserved ? [PLOTS_OBSERVED_COLUMN, ...BIOMASS_STATS_COLUMNS] : BIOMASS_STATS_COLUMNS;

/** CSV headers for the calculation columns, in the order the tables show them. */
export const getBiomassStatsCsvHeaders = (
  strings: typeof defaultStrings,
  options: UseBiomassStatsColumnsOptions = {}
): { key: string; displayLabel: string }[] =>
  columnSpecs(options).map((spec) => ({ key: spec.id, displayLabel: spec.label(strings) }));

/**
 * Table columns for the calculations a biomass observation reports, in the order they are shown.
 * The row type has to carry the stats, which rows do by spreading the result's `biomassStats`.
 */
const useBiomassStatsColumns = <T extends BiomassStatsFields>({
  includePlotsObserved = false,
}: UseBiomassStatsColumnsOptions = {}): EditableTableColumn<T>[] => {
  const { strings } = useLocalization();
  const numberLocale = useNumberLocale();

  const specs = useMemo(() => columnSpecs({ includePlotsObserved }), [includePlotsObserved]);

  const decimalsByColumnId = useMemo(() => new Map(specs.map((spec) => [spec.id, spec.decimals])), [specs]);

  const StatCell = useCallback(
    ({ cell }: { cell: MRT_Cell<T> }) => {
      const value = cell.getValue<number | undefined>();
      return typeof value === 'number' ? (
        <FormattedNumber value={value} decimals={decimalsByColumnId.get(cell.column.id)} />
      ) : null;
    },
    [decimalsByColumnId]
  );

  return useMemo(
    () =>
      specs.map((spec): EditableTableColumn<T> => ({
        id: spec.id,
        header: spec.label(strings),
        // The cells show one decimal place, and search and filters work off the accessor, so round
        // here rather than only at render: a plot shown as 60.3 is found by searching 60.3.
        accessorFn: (row) => roundToDisplayed(spec.value(row), spec.decimals),
        filterVariant: 'range',
        // The same value function the accessor uses, so both tables compare what the cell shows.
        filterFn: makeNumberRangeFilterFn<T>(numberLocale, (row) => roundToDisplayed(spec.value(row), spec.decimals)),
        Cell: StatCell,
      })),
    [specs, numberLocale, StatCell, strings]
  );
};

export default useBiomassStatsColumns;
