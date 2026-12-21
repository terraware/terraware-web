import { type JSX, useCallback, useEffect, useMemo } from 'react';
import { useParams } from 'react-router';

import { IconButton, Tooltip, Typography, useTheme } from '@mui/material';
import {
  EditableTableCellContext,
  EditableTableColumn,
  EditableTableColumnFiltersState,
  Icon,
} from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import PendingSurvivalRate from 'src/components/SurvivalRate/PendingSurvivalRate';
import Card from 'src/components/common/Card';
import CurrentView from 'src/components/common/CurrentView';
import EditableTable, { EditableTableToolbar } from 'src/components/common/EditableTable';
import Link from 'src/components/common/Link';
import TableRowPopupMenu from 'src/components/common/table/TableRowPopupMenu';
import { mobileTopToolbarSx } from 'src/components/common/table/mobileTopToolbarSx';
import { APP_PATHS } from 'src/constants';
import { useGetOneObservationResults } from 'src/hooks/observations';
import useTableState from 'src/hooks/useTableState';
import { useLocalization, useOrganization } from 'src/providers/hooks';
import { useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import { useReassignPlotModal } from 'src/scenes/ObservationsRouterV2/Reassign';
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
import { ObservationState, getPlotStatus } from 'src/types/Observations';
import { TABLES } from 'src/types/Tables';
import { getBiomassPlotTotals, getObservationSpeciesLivePlantsCount } from 'src/utils/observation';
import { isManagerOrHigher } from 'src/utils/organization';
import { normalizeDateFilterBounds, removeEmptyRangeFilters } from 'src/utils/tableColumnFilters';
import { makeDateRangeFilterFn } from 'src/utils/tableFilters';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

const normalizeDateBounds = normalizeDateFilterBounds('completedDate');
const removeEmptyRanges = removeEmptyRangeFilters(
  'plantingDensity',
  'survivalRate',
  'monitoringPlotNumber',
  'totalLive',
  'totalPlants',
  'totalSpecies',
  ...BIOMASS_STATS_COLUMN_IDS
);
const normalizeColumnFilters = (filters: EditableTableColumnFiltersState) =>
  removeEmptyRanges(normalizeDateBounds(filters));

type MonitoringPlotRow = BiomassStatsFields & {
  observationId: number;
  observationState: ObservationState;
  monitoringPlotId: number;
  monitoringPlotNumber: number;
  stratumName: string;
  substratumName: string;
  completedDate?: string;
  status: string;
  isPermanent?: boolean;
  sizeMeters?: number;
  totalLive?: number;
  totalPlants?: number;
  totalSpecies?: number;
  plantingDensity?: number;
  survivalRate?: number;
  survivalRatePending?: boolean;
};

const MonitoringPlotActionsMenuContent = ({ row }: { row: MonitoringPlotRow }): JSX.Element => {
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { openReassignPlotModal } = useReassignPlotModal();
  const replaceObservationPlotEnabled = isManagerOrHigher(selectedOrganization);

  return (
    <TableRowPopupMenu
      menuItems={[
        {
          disabled: !replaceObservationPlotEnabled || !!row.completedDate || row.observationState === 'Abandoned',
          label: strings.REQUEST_REASSIGNMENT,
          onClick: () => {
            openReassignPlotModal(row.observationId, row.monitoringPlotId, row.isPermanent === true);
          },
        },
      ]}
    />
  );
};

type MonitoringPlotListProps = {
  isBiomass?: boolean;
};

export default function MonitoringPlotList({ isBiomass = false }: MonitoringPlotListProps): JSX.Element {
  const { isMobile } = useDeviceInfo();
  const tableDefinition = isBiomass ? TABLES.biomassObservationMonitoringPlots : TABLES.observationMonitoringPlots;
  const theme = useTheme();
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const biomassStatsColumns = useBiomassStatsColumns<MonitoringPlotRow>();
  const { downloadPlotCalculationsCsv } = useObservationExports();
  const defaultTimeZone = useDefaultTimeZone().get().id;
  const params = useParams<{ observationId: string; stratumName: string }>();
  const observationId = Number(params.observationId);
  const stratumName = params.stratumName;
  const replaceObservationPlotEnabled = isManagerOrHigher(selectedOrganization);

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
    normalizeColumnFilters,
    persistFilters: true,
    defaultColumnVisibility: isBiomass ? BIOMASS_STATS_HIDDEN_BY_DEFAULT : {},
    defaultColumnOrder: [
      'monitoringPlotNumber',
      'substratumName',
      'completedDate',
      'status',
      'isPermanent',
      'totalLive',
      'totalPlants',
      'totalSpecies',
      'plantingDensity',
      'survivalRate',
      ...BIOMASS_STATS_COLUMN_IDS,
      'actionsMenu',
    ],
  });

  const { data: observationResultsResponse, isLoading } = useGetOneObservationResults({ observationId });
  const [getPlantingSite, plantingSiteResponse] = useLazyGetPlantingSiteQuery();

  const observationResult = useMemo(
    () => observationResultsResponse?.observation,
    [observationResultsResponse?.observation]
  );

  const stratumResult = useMemo(
    () => observationResult?.strata.find((stratum) => stratum.name === stratumName),
    [observationResult, stratumName]
  );

  useEffect(() => {
    if (observationResult) {
      void getPlantingSite({ id: observationResult.plantingSiteId, includeZones: false }, true);
    }
  }, [getPlantingSite, observationResult]);

  const plantingSite = useMemo(() => plantingSiteResponse.data?.site, [plantingSiteResponse.data?.site]);
  const timeZone = useMemo(() => plantingSite?.timeZone ?? defaultTimeZone, [defaultTimeZone, plantingSite?.timeZone]);

  const rows = useMemo((): MonitoringPlotRow[] => {
    if (observationResult && stratumResult) {
      return stratumResult.substrata.flatMap((substratum) =>
        substratum.monitoringPlots.map((plot): MonitoringPlotRow => {
          const counts = isBiomass
            ? getBiomassPlotTotals(plot)
            : {
                totalLive: getObservationSpeciesLivePlantsCount(plot.species),
                totalPlants: plot.totalPlants,
                totalSpecies: plot.totalSpecies,
              };
          return {
            ...plot.biomassStats,
            observationId,
            observationState: observationResult.state,
            monitoringPlotId: plot.monitoringPlotId,
            monitoringPlotNumber: plot.monitoringPlotNumber,
            stratumName: stratumResult.name,
            substratumName: substratum.name,
            completedDate: plot.completedTime,
            status: getPlotStatus(plot.status, strings),
            isPermanent: plot.isPermanent,
            sizeMeters: plot.sizeMeters,
            totalLive: counts.totalLive,
            totalPlants: counts.totalPlants,
            totalSpecies: counts.totalSpecies,
            plantingDensity: plot.plantingDensity,
            survivalRate: plot.survivalRate,
            survivalRatePending: plot.pending,
          };
        })
      );
    } else {
      return [];
    }
  }, [isBiomass, observationId, observationResult, stratumResult, strings]);

  const hasSmallPlots = useMemo(() => rows.some((row) => row.sizeMeters === 25), [rows]);

  const analytics = useObservationCalculationsContext('monitoring_plots', isBiomass ? observationResult : undefined);
  useTrackCalculationsViewed(analytics, rows.length > 0);
  const trackExported = useTrackCalculationsExported(analytics);

  const onExport = useCallback(
    async (exportedRows: MonitoringPlotRow[]) => {
      await downloadPlotCalculationsCsv(
        observationId,
        exportedRows.map((row) => ({
          ...row,
          dateObserved: row.completedDate ? getDateDisplayValue(row.completedDate, timeZone) : undefined,
          plotType: row.isPermanent === true ? strings.PERMANENT : strings.TEMPORARY,
        }))
      );
      trackExported(exportedRows.length);
    },
    [downloadPlotCalculationsCsv, observationId, strings, timeZone, trackExported]
  );

  const PlotNumberCell = useCallback(({ row: { original } }: EditableTableCellContext<MonitoringPlotRow>) => {
    const row = original;
    const url = APP_PATHS.OBSERVATION_MONITORING_PLOT_DETAILS_V2.replace(':observationId', row.observationId.toString())
      .replace(':stratumName', row.stratumName)
      .replace(':monitoringPlotId', row.monitoringPlotId.toString());
    return (
      <Link fontSize='16px' to={url}>
        {row.monitoringPlotNumber}
        {row.sizeMeters === 25 ? '*' : ''}
      </Link>
    );
  }, []);

  const TextCell = useCallback(({ cell }: EditableTableCellContext<MonitoringPlotRow>) => {
    const value = cell.getValue() as string | undefined;
    return value !== undefined && value !== null ? <p style={{ margin: 0 }}>{value}</p> : null;
  }, []);

  const CompletedDateCell = useCallback(
    ({ row: { original } }: EditableTableCellContext<MonitoringPlotRow>) => {
      const dateStr = original.completedDate;
      return dateStr ? <p style={{ margin: 0 }}>{getDateDisplayValue(dateStr, timeZone)}</p> : null;
    },
    [timeZone]
  );

  const NumberCell = useCallback(({ cell, column, row: { original } }: EditableTableCellContext<MonitoringPlotRow>) => {
    const value = cell.getValue() as number | undefined;
    const row = original;
    const columnId = column.id as keyof MonitoringPlotRow;
    const NO_DATA_FIELDS: (keyof MonitoringPlotRow)[] = ['totalPlants', 'totalSpecies'];
    if (!row.completedDate && value === 0 && NO_DATA_FIELDS.includes(columnId)) {
      return <p style={{ margin: 0 }}>{''}</p>;
    }
    return typeof value === 'number' ? <p style={{ margin: 0 }}>{value}</p> : null;
  }, []);

  const SurvivalRateCell = useCallback(({ cell, row: { original } }: EditableTableCellContext<MonitoringPlotRow>) => {
    const value = cell.getValue() as number | undefined;
    return value !== undefined && value !== null ? (
      <p style={{ margin: 0 }}>
        <PendingSurvivalRate pending={original.survivalRatePending}>{`${value}%`}</PendingSurvivalRate>
      </p>
    ) : (
      <p style={{ margin: 0 }}>{''}</p>
    );
  }, []);

  const IsPermanentCell = useCallback(({ cell }: EditableTableCellContext<MonitoringPlotRow>) => {
    const value = cell.getValue() as string;
    return <p style={{ margin: 0 }}>{value}</p>;
  }, []);

  const ActionsMenuCell = useCallback(
    ({ row: { original } }: EditableTableCellContext<MonitoringPlotRow>) => (
      <MonitoringPlotActionsMenuContent row={original} />
    ),
    []
  );

  const uniqueStatuses = useMemo(() => Array.from(new Set(rows.map((r) => r.status).filter(Boolean))).sort(), [rows]);

  const columns = useMemo<EditableTableColumn<MonitoringPlotRow>[]>(() => {
    const typeColumns: EditableTableColumn<MonitoringPlotRow>[] = isBiomass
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

    const defaultColumns: EditableTableColumn<MonitoringPlotRow>[] = [
      {
        id: 'monitoringPlotNumber',
        header: strings.MONITORING_PLOT,
        accessorKey: 'monitoringPlotNumber',
        filterVariant: 'range',
        Cell: PlotNumberCell,
      },
      {
        id: 'substratumName',
        header: strings.SUBSTRATUM,
        accessorKey: 'substratumName',
        filterVariant: 'text',
        Cell: TextCell,
      },
      {
        id: 'completedDate',
        header: strings.DATE,
        accessorFn: (row) => {
          const dateStr = row.completedDate;
          if (!dateStr) {
            return null;
          }
          const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (!match) {
            return null;
          }
          return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        },
        filterVariant: 'date-range',
        filterFn: makeDateRangeFilterFn<MonitoringPlotRow>('completedDate'),
        Cell: CompletedDateCell,
      },
      {
        id: 'status',
        header: strings.STATUS,
        accessorKey: 'status',
        filterVariant: 'select',
        filterSelectOptions: uniqueStatuses,
        Cell: TextCell,
      },
      {
        id: 'isPermanent',
        header: strings.MONITORING_PLOT_TYPE,
        accessorFn: (row) => (row.isPermanent === true ? strings.PERMANENT : strings.TEMPORARY),
        filterVariant: 'select',
        filterSelectOptions: [strings.PERMANENT, strings.TEMPORARY],
        Cell: IsPermanentCell,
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

    if (replaceObservationPlotEnabled) {
      return [
        ...defaultColumns,
        {
          id: 'actionsMenu',
          header: '',
          accessorFn: () => null,
          enableHiding: false,
          enableSorting: false,
          enableColumnDragging: false,
          enableColumnActions: false,
          Cell: ActionsMenuCell,
        },
      ];
    }

    return defaultColumns;
  }, [
    biomassStatsColumns,
    isBiomass,
    strings,
    uniqueStatuses,
    replaceObservationPlotEnabled,
    PlotNumberCell,
    TextCell,
    CompletedDateCell,
    NumberCell,
    SurvivalRateCell,
    IsPermanentCell,
    ActionsMenuCell,
  ]);

  return (
    <Card radius={'8px'} style={{ width: '100%' }}>
      <EditableTable
        key='observation-stratum-monitoring-plot-table'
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
        initialSorting={[{ id: 'monitoringPlotNumber', desc: false }]}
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
            columnOrder: [...columnOrder.filter((id) => id !== 'actionsMenu'), 'actionsMenu'],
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
      {hasSmallPlots && (
        <Typography
          sx={{
            fontSize: '14px',
            padding: '8px 16px',
          }}
        >
          {strings.PLOTS_SIZE_NOTE}
        </Typography>
      )}
    </Card>
  );
}
