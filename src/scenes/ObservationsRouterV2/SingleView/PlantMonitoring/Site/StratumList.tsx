import React, { type JSX, useCallback, useEffect, useMemo } from 'react';
import { useParams } from 'react-router';

import { IconButton, Tooltip, useTheme } from '@mui/material';
import { EditableTableCellContext, EditableTableColumn, Icon } from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import PendingSurvivalRate from 'src/components/SurvivalRate/PendingSurvivalRate';
import CurrentView from 'src/components/common/CurrentView';
import EditableTable, { EditableTableToolbar } from 'src/components/common/EditableTable';
import Link from 'src/components/common/Link';
import { mobileTopToolbarSx } from 'src/components/common/table/mobileTopToolbarSx';
import { APP_PATHS } from 'src/constants';
import { useGetOneObservationResults } from 'src/hooks/observations';
import useTableState from 'src/hooks/useTableState';
import { useLocalization, useOrganization } from 'src/providers/hooks';
import { useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import useBiomassStatsColumns, {
  BIOMASS_STATS_COLUMN_IDS,
  BIOMASS_STATS_HIDDEN_BY_DEFAULT,
  BiomassStatsFields,
} from 'src/scenes/ObservationsRouterV2/biomassStatsColumns';
import {
  useObservationCalculationsContext,
  useTrackCalculationsExported,
  useTrackCalculationsViewed,
} from 'src/scenes/ObservationsRouterV2/observationCalculationsAnalytics';
import useObservationExports from 'src/scenes/ObservationsRouterV2/useObservationExports';
import { TABLES } from 'src/types/Tables';
import {
  getBiomassStratumPlotsObserved,
  getBiomassStratumTotals,
  getObservationSpeciesLivePlantsCount,
} from 'src/utils/observation';
import { removeEmptyRangeFilters } from 'src/utils/tableColumnFilters';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

type StratumRow = BiomassStatsFields & {
  observationId: number;
  stratumName: string;
  completedDate?: string;
  totalLive?: number;
  totalPlants?: number;
  totalSpecies?: number;
  plantingDensity?: number;
  survivalRate?: number;
  survivalRatePending?: boolean;
};

type StratumListProps = {
  isBiomass?: boolean;
};

const normalizeColumnFilters = removeEmptyRangeFilters(
  'plantingDensity',
  'survivalRate',
  'totalLive',
  'totalPlants',
  'totalSpecies',
  ...BIOMASS_STATS_COLUMN_IDS
);

export default function StratumList({ isBiomass = false }: StratumListProps): JSX.Element {
  const { isMobile } = useDeviceInfo();
  const tableDefinition = isBiomass ? TABLES.biomassObservationStrata : TABLES.observationStrata;
  const theme = useTheme();
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const biomassStatsColumns = useBiomassStatsColumns<StratumRow>({ includePlotsObserved: true });
  const { downloadStratumCalculationsCsv } = useObservationExports();
  const defaultTimeZone = useDefaultTimeZone().get().id;
  const params = useParams<{ observationId: string }>();
  const observationId = Number(params.observationId);

  const {
    columnFilters,
    columnOrder,
    columnVisibility,
    defaultViewSettings,
    density,
    onDensityChange,
    setColumnFilters,
    setColumnOrder,
    setColumnVisibility,
    setShowColumnFilters,
    setShowGlobalFilter,
    showColumnFilters,
    showGlobalFilter,
  } = useTableState(tableDefinition, {
    persistFilters: true,
    normalizeColumnFilters,
    defaultColumnVisibility: isBiomass ? BIOMASS_STATS_HIDDEN_BY_DEFAULT : {},
  });

  const { data: observationResultsResponse, isLoading } = useGetOneObservationResults({ observationId, depth: 'Plot' });
  const [getPlantingSite, plantingSiteResponse] = useLazyGetPlantingSiteQuery();

  useEffect(() => {
    if (observationResultsResponse) {
      void getPlantingSite({ id: observationResultsResponse.observation.plantingSiteId, includeZones: false }, true);
    }
  }, [getPlantingSite, observationResultsResponse]);

  const plantingSite = useMemo(() => plantingSiteResponse.data?.site, [plantingSiteResponse.data?.site]);
  const timeZone = useMemo(() => plantingSite?.timeZone ?? defaultTimeZone, [defaultTimeZone, plantingSite?.timeZone]);

  const rows = useMemo((): StratumRow[] => {
    if (observationResultsResponse) {
      return observationResultsResponse.observation.strata.map((stratum): StratumRow => {
        const counts = isBiomass
          ? getBiomassStratumTotals(stratum)
          : {
              totalLive: getObservationSpeciesLivePlantsCount(stratum.species),
              totalPlants: stratum.totalPlants,
              totalSpecies: stratum.totalSpecies,
            };
        return {
          ...stratum.biomassStats,
          numPlotsObserved: isBiomass ? getBiomassStratumPlotsObserved(stratum) : undefined,
          observationId: observationResultsResponse.observation.observationId,
          stratumName: stratum.name,
          completedDate: stratum.completedTime ? getDateDisplayValue(stratum.completedTime, timeZone) : undefined,
          totalLive: counts.totalLive,
          totalPlants: counts.totalPlants,
          totalSpecies: counts.totalSpecies,
          plantingDensity: stratum.observedDensity,
          survivalRate: stratum.survivalRate,
          survivalRatePending: stratum.pending,
        };
      });
    } else {
      return [];
    }
  }, [isBiomass, observationResultsResponse, timeZone]);

  const analytics = useObservationCalculationsContext(
    'strata',
    isBiomass ? observationResultsResponse?.observation : undefined
  );
  useTrackCalculationsViewed(analytics, rows.length > 0);
  const trackExported = useTrackCalculationsExported(analytics);

  const onExport = useCallback(
    async (exportedRows: StratumRow[]) => {
      await downloadStratumCalculationsCsv(observationId, exportedRows);
      trackExported(exportedRows.length);
    },
    [downloadStratumCalculationsCsv, observationId, trackExported]
  );

  const StratumNameCell = useCallback(({ row: { original } }: EditableTableCellContext<StratumRow>) => {
    const row = original;
    const url = APP_PATHS.OBSERVATION_STRATUM_DETAILS_V2.replace(
      ':observationId',
      row.observationId.toString()
    ).replace(':stratumName', row.stratumName);
    return (
      <Link fontSize='16px' to={url}>
        {row.stratumName}
      </Link>
    );
  }, []);

  const NumberCell = useCallback(({ cell, column, row: { original } }: EditableTableCellContext<StratumRow>) => {
    const value = cell.getValue() as number | undefined;
    const row = original;
    const columnId = column.id as keyof StratumRow;
    const NO_DATA_FIELDS: (keyof StratumRow)[] = ['totalPlants', 'totalSpecies'];
    if (!row.completedDate && value === 0 && NO_DATA_FIELDS.includes(columnId)) {
      return <p style={{ margin: 0 }}>{''}</p>;
    }
    return typeof value === 'number' ? <p style={{ margin: 0 }}>{value}</p> : null;
  }, []);

  const SurvivalRateCell = useCallback(({ cell, row: { original } }: EditableTableCellContext<StratumRow>) => {
    const value = cell.getValue() as number | undefined;
    return value !== undefined && value !== null ? (
      <p style={{ margin: 0 }}>
        <PendingSurvivalRate pending={original.survivalRatePending}>{`${value}%`}</PendingSurvivalRate>
      </p>
    ) : (
      <p style={{ margin: 0 }}>{''}</p>
    );
  }, []);

  const columns = useMemo<EditableTableColumn<StratumRow>[]>(() => {
    const typeColumns: EditableTableColumn<StratumRow>[] = isBiomass
      ? biomassStatsColumns
      : [
          {
            id: 'plantingDensity',
            header: strings.PLANT_DENSITY,
            accessorKey: 'plantingDensity',
            filterVariant: 'range',
            Cell: NumberCell,
          },
          {
            id: 'survivalRate',
            header: strings.SURVIVAL_RATE,
            accessorKey: 'survivalRate',
            filterVariant: 'range',
            Cell: SurvivalRateCell,
          },
        ];

    return [
      {
        id: 'stratumName',
        header: strings.STRATUM,
        accessorKey: 'stratumName',
        filterVariant: 'text',
        Cell: StratumNameCell,
      },
      {
        id: 'totalLive',
        header: strings.LIVE_PLANTS,
        accessorKey: 'totalLive',
        filterVariant: 'range',
        Cell: NumberCell,
      },
      {
        id: 'totalPlants',
        header: strings.TOTAL_PLANTS,
        accessorKey: 'totalPlants',
        filterVariant: 'range',
        Cell: NumberCell,
      },
      {
        id: 'totalSpecies',
        header: strings.SPECIES,
        accessorKey: 'totalSpecies',
        filterVariant: 'range',
        Cell: NumberCell,
      },
      ...typeColumns,
    ];
  }, [biomassStatsColumns, isBiomass, strings, StratumNameCell, NumberCell, SurvivalRateCell]);

  return (
    <EditableTable
      key='observation-site-stratum-table'
      clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
      columns={columns}
      data={rows}
      enableSorting={true}
      enableGlobalFilter={true}
      enableColumnFilters={true}
      enableFilterByColumnMenuItem
      enableColumnOrdering={true}
      storageKey={tableDefinition.storageKey}
      enablePagination={false}
      enableTopToolbar={true}
      enableBottomToolbar={false}
      initialSorting={[{ id: 'stratumName', desc: false }]}
      renderToolbarInternalActions={(context) => (
        <EditableTableToolbar
          {...context}
          showGlobalFilterButton
          showColumnFiltersButton
          showColumnsButton
          showDensityButton
          showFullScreenButton
          leadingActions={
            isBiomass && (
              <Tooltip describeChild title={strings.EXPORT}>
                <span>
                  <IconButton
                    aria-label={strings.EXPORT}
                    disabled={context.table.getFilteredRowModel().rows.length === 0}
                    onClick={() => void onExport(context.table.getFilteredRowModel().rows.map((row) => row.original))}
                  >
                    <Icon name='iconExport' size='medium' />
                  </IconButton>
                </span>
              </Tooltip>
            )
          }
        />
      )}
      renderTopToolbarCustomActions={({ table }) => (
        <CurrentView
          defaultSettings={defaultViewSettings}
          organizationId={selectedOrganization?.id}
          table={table}
          tableDefinition={tableDefinition}
        />
      )}
      enableColumnActions={true}
      enableHiding={true}
      enableColumnDragging={!isMobile}
      positionGlobalFilter={'right'}
      muiTableBodyCellProps={({ row, column }) => ({
        id: `row${row.index + 1}-${column.id}`,
      })}
      tableOptions={{
        state: {
          columnFilters,
          columnOrder,
          columnVisibility,
          density,
          showColumnFilters,
          showGlobalFilter,
          isLoading,
        },
        onColumnFiltersChange: setColumnFilters,
        onColumnOrderChange: setColumnOrder,
        onColumnVisibilityChange: setColumnVisibility,
        onDensityChange,
        onShowColumnFiltersChange: setShowColumnFilters,
        onShowGlobalFilterChange: setShowGlobalFilter,
        enableColumnPinning: true,
        muiTableBodyRowProps: ({ row }) => ({
          id: `row${row.index + 1}`,
          sx: {
            '& td': { borderBottom: 'none' },
          },
        }),
        muiTableBodyProps: {
          sx: {
            '& tr:nth-of-type(odd) > td': {
              backgroundColor: theme.palette.TwClrBaseGray025,
            },
          },
        },
        muiTopToolbarProps: {
          sx: {
            ...mobileTopToolbarSx,
            position: 'relative',
            '& > .MuiBox-root': { position: 'relative' },
            '& .Mui-ToolbarDropZone': { display: 'none' },
          },
        },
      }}
      sx={{ padding: 0 }}
    />
  );
}
