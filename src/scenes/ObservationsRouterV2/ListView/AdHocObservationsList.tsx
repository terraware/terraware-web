import React, { type JSX, useCallback, useMemo } from 'react';

import { Box, IconButton, Tooltip, Typography, useTheme } from '@mui/material';
import { EditableTableColumn, Icon, getTableSettings } from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';
import { MRT_Cell, MRT_FilterFn, MRT_FilterFns, MRT_FilterOption } from 'material-react-table';

import Card from 'src/components/common/Card';
import CurrentView from 'src/components/common/CurrentView';
import EditableTable, { EditableTableToolbar } from 'src/components/common/EditableTable';
import FormattedNumber from 'src/components/common/FormattedNumber';
import Link from 'src/components/common/Link';
import { mobileTopToolbarSx } from 'src/components/common/table/mobileTopToolbarSx';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import useOrganizationPlantingSites from 'src/hooks/useOrganizationPlantingSites';
import { ALL_PLANTING_SITES, type PlantingSiteId } from 'src/hooks/useStickyPlantingSiteId';
import useTableState from 'src/hooks/useTableState';
import { useLocalization, useOrganization } from 'src/providers';
import { ObservationResultsPayload } from 'src/queries/generated/observations';
import { PlantingSitePayload } from 'src/queries/generated/plantingSites';
import useBiomassStatsColumns, {
  BIOMASS_STATS_COLUMN_IDS,
  BIOMASS_STATS_HIDDEN_BY_DEFAULT,
  BiomassStatsFields,
} from 'src/scenes/ObservationsRouterV2/biomassStatsColumns';
import {
  useAdHocCalculationsContext,
  useTrackCalculationsExported,
  useTrackCalculationsViewed,
} from 'src/scenes/ObservationsRouterV2/observationCalculationsAnalytics';
import { AdHocObservationResults, getObservationTypeLabel } from 'src/types/Observations';
import { TABLES } from 'src/types/Tables';
import { MultiPolygon } from 'src/types/Tracking';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

import { useObservationFilters } from '../ObservationFiltersProvider';
import useFilteredObservationResults from '../useFilteredObservationResults';
import useObservationExports from '../useObservationExports';
import useObservationsEmptyMessage from '../useObservationsEmptyMessage';
import SelectObservationButton from './SelectObservationButton';

const TABLE = TABLES.adHocObservations;

// The old table's fuzzy matcher turns a missing value into the text "undefined", so a blank
// calculation cell would match a search for "fine". Skip those cells, as the new table already does.
const NULL_SAFE_FUZZY = 'nullSafeFuzzy';

const nullSafeFuzzy: MRT_FilterFn<AdHocRow> = (row, columnId, filterValue, addMeta) => {
  const value = row.getValue(columnId);
  return value === null || value === undefined ? false : MRT_FilterFns.fuzzy(row, columnId, filterValue, addMeta);
};

const DEFAULT_COLUMN_ORDER = [
  'monitoringPlotNumber',
  'monitoringType',
  'completedDate',
  'liveTrees',
  'totalPlants',
  'totalSpecies',
  'plotDescription',
  'plantingSiteName',
  'stratum',
  'substratum',
  ...BIOMASS_STATS_COLUMN_IDS,
];

const DEFAULT_COLUMN_VISIBILITY = {
  ...BIOMASS_STATS_HIDDEN_BY_DEFAULT,
  plantingSiteName: false,
  plotDescription: false,
  stratum: false,
  substratum: false,
};

type AdHocRow = BiomassStatsFields & {
  completedDate?: string;
  isBiomass: boolean;
  liveTrees?: number;
  monitoringPlotId?: number;
  monitoringPlotNumber?: number;
  observationId: number;
  plantingSiteId: number;
  plantingSiteName?: string;
  plotDescription?: string;
  stratumName?: string;
  substratumName?: string;
  totalPlants?: number;
  totalSpecies?: number;
};

const toRow = (observation: ObservationResultsPayload, plantingSiteName?: string): AdHocRow => {
  const adHocPlot = observation.adHocPlot;
  const biomass = adHocPlot?.biomassMeasurements;

  return {
    ...adHocPlot?.biomassStats,
    completedDate: observation.completedTime,
    isBiomass: observation.type === 'Biomass Measurements',
    liveTrees: biomass
      ? biomass.totalLive
      : (adHocPlot?.species ?? []).reduce((total, species) => total + species.totalLive, 0),
    monitoringPlotId: adHocPlot?.monitoringPlotId,
    monitoringPlotNumber: adHocPlot?.monitoringPlotNumber,
    observationId: observation.observationId,
    plantingSiteId: observation.plantingSiteId,
    plantingSiteName,
    plotDescription: biomass?.description,
    stratumName: adHocPlot?.stratumName,
    substratumName: adHocPlot?.substratumName,
    totalPlants: biomass ? biomass.totalLive + biomass.totalDead : adHocPlot?.totalPlants,
    totalSpecies: biomass ? biomass.treeSpeciesCount : adHocPlot?.totalSpecies,
  };
};

export type AdHocObservationsListProps = {
  plantingSiteId?: PlantingSiteId;
};

const AdHocObservationsList = ({ plantingSiteId }: AdHocObservationsListProps): JSX.Element => {
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();
  const { strings } = useLocalization();
  const defaultTimezone = useDefaultTimeZone().get().id;
  const { activeFilterCount, observationType } = useObservationFilters();
  const { downloadAdHocObservationsZip } = useObservationExports();
  const biomassCalculationsEnabled = useFeatureEnabled('Scheduled Biomass Monitoring Observations');
  const useV2 = useFeatureEnabled('Editable Table V2');
  const biomassStatsColumns = useBiomassStatsColumns<AdHocRow>();
  const tableState = useTableState(TABLE, {
    defaultColumnOrder: DEFAULT_COLUMN_ORDER,
    defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY,
  });

  const {
    emptyState,
    isFetching: isLoading,
    observations,
  } = useFilteredObservationResults({
    observationType,
    plantingSiteId,
    plotType: 'adHoc',
  });
  const emptyMessage = useObservationsEmptyMessage(emptyState);

  const { selectedOrganization } = useOrganization();
  const { plantingSites, isSuccess: plantingSitesLoaded } = useOrganizationPlantingSites({ full: true });

  const plantingSitesById = useMemo(
    () =>
      plantingSites.reduce(
        (sites, site) => {
          sites[site.id] = site;
          return sites;
        },
        {} as { [siteId: number]: PlantingSitePayload }
      ),
    [plantingSites]
  );
  const plantingSiteNames = useMemo(
    () =>
      plantingSites.reduce(
        (names, site) => {
          names[site.id] = site.name;
          return names;
        },
        {} as { [siteId: number]: string }
      ),
    [plantingSites]
  );

  const rows = useMemo(
    () =>
      observations
        .filter(
          (observation) => observation.type !== 'Biomass Measurements' || observation.adHocPlot?.biomassMeasurements
        )
        .map((observation) => toRow(observation, plantingSiteNames[observation.plantingSiteId])),
    [observations, plantingSiteNames]
  );

  // Both events report on the calculations, so neither fires while the columns and the file they
  // describe are still behind the flag.
  const analytics = useAdHocCalculationsContext(plantingSiteId);
  const calculationsAnalytics = biomassCalculationsEnabled ? analytics : undefined;
  useTrackCalculationsViewed(calculationsAnalytics, rows.length > 0);
  const trackExported = useTrackCalculationsExported(calculationsAnalytics);

  const showSelectObservation = typeof plantingSiteId === 'number';
  const showSiteName = plantingSiteId === ALL_PLANTING_SITES;

  const PlotNumberCell = useCallback(
    ({ cell }: { cell: MRT_Cell<AdHocRow> }) => {
      const row = cell.row.original;
      const url = APP_PATHS.OBSERVATION_DETAILS_V2.replace(':observationId', row.observationId.toString());
      return (
        <Box>
          <Box alignItems='center' display='flex' gap={1}>
            <Link fontSize='16px' to={url}>
              {row.monitoringPlotNumber}
            </Link>
            {showSelectObservation && row.monitoringPlotId !== undefined && (
              <SelectObservationButton
                adHocPlot={{ monitoringPlotId: row.monitoringPlotId, plantingSiteId: row.plantingSiteId }}
                observationId={row.observationId}
              />
            )}
          </Box>
          {showSiteName && (
            <Typography color={theme.palette.TwClrTxtSecondary} fontSize='14px'>
              {row.plantingSiteName}
            </Typography>
          )}
        </Box>
      );
    },
    [showSelectObservation, showSiteName, theme]
  );

  const CompletedDateCell = useCallback(
    ({ cell }: { cell: MRT_Cell<AdHocRow> }) => {
      const dateStr = cell.row.original.completedDate;
      return dateStr ? <span>{getDateDisplayValue(dateStr, defaultTimezone)}</span> : null;
    },
    [defaultTimezone]
  );

  const NumberCell = useCallback(({ cell }: { cell: MRT_Cell<AdHocRow> }) => {
    const value = cell.getValue() as number | undefined;
    return typeof value === 'number' ? <FormattedNumber value={value} /> : null;
  }, []);

  const columns = useMemo(
    (): EditableTableColumn<AdHocRow>[] => [
      {
        id: 'monitoringPlotNumber',
        header: strings.PLOT,
        accessorKey: 'monitoringPlotNumber',
        size: showSelectObservation ? 160 : undefined,
        Cell: PlotNumberCell,
      },
      {
        id: 'monitoringType',
        header: strings.MONITORING_TYPE,
        accessorFn: (row) => getObservationTypeLabel(row.isBiomass ? 'Biomass Measurements' : 'Monitoring', strings),
      },
      {
        id: 'plotDescription',
        header: strings.PLOT_DESCRIPTION,
        accessorKey: 'plotDescription',
      },
      {
        id: 'plantingSiteName',
        header: strings.PLANTING_SITE,
        accessorKey: 'plantingSiteName',
      },
      {
        id: 'stratum',
        header: strings.STRATUM,
        accessorKey: 'stratumName',
      },
      {
        id: 'substratum',
        header: strings.SUBSTRATUM,
        accessorKey: 'substratumName',
      },
      {
        id: 'completedDate',
        header: strings.DATE_OBSERVED,
        accessorKey: 'completedDate',
        Cell: CompletedDateCell,
      },
      {
        id: 'liveTrees',
        header: strings.LIVE_PLANTS,
        accessorKey: 'liveTrees',
        Cell: NumberCell,
      },
      {
        id: 'totalPlants',
        header: strings.TOTAL_PLANTS,
        accessorKey: 'totalPlants',
        Cell: NumberCell,
      },
      {
        id: 'totalSpecies',
        header: strings.SPECIES,
        accessorKey: 'totalSpecies',
        Cell: NumberCell,
      },
      ...(biomassCalculationsEnabled ? biomassStatsColumns : []),
    ],
    [
      biomassCalculationsEnabled,
      biomassStatsColumns,
      strings,
      showSelectObservation,
      PlotNumberCell,
      CompletedDateCell,
      NumberCell,
    ]
  );

  /**
   * Search options the old table needs and the new one does not.
   *
   * The old table decides which columns take part in search from the first row alone, so a column
   * drops out as soon as the first ad hoc plot has nothing in it: the calculations of a plant
   * monitoring plot, or the description of one. Look for the first row that has a value instead,
   * which is the rule the new table already follows.
   */
  const legacySearchOptions = useMemo(
    () =>
      useV2
        ? {}
        : {
            getColumnCanGlobalFilter: (column: { id: string }) => {
              const definition = columns.find(({ id }) => id === column.id);
              if (!definition) {
                return false;
              }
              return rows.some((row) => {
                const value = definition.accessorFn
                  ? definition.accessorFn(row)
                  : definition.accessorKey && row[definition.accessorKey];
                return typeof value === 'string' || typeof value === 'number';
              });
            },
            filterFns: { [NULL_SAFE_FUZZY]: nullSafeFuzzy },
            globalFilterFn: NULL_SAFE_FUZZY as MRT_FilterOption,
          },
    [columns, rows, useV2]
  );

  const onExport = useCallback(
    async (filteredRows: AdHocRow[], hasTableFilters: boolean) => {
      const siteName =
        typeof plantingSiteId === 'number'
          ? (plantingSiteNames[plantingSiteId] ?? strings.ALL_PLANTING_SITES)
          : strings.ALL_PLANTING_SITES;
      const visibleIds = new Set(filteredRows.map((row) => row.observationId));
      const monitoringResults = observations
        .filter(
          (observation) =>
            visibleIds.has(observation.observationId) &&
            observation.type !== 'Biomass Measurements' &&
            observation.adHocPlot
        )
        .map((observation): AdHocObservationResults => {
          const adHocPlot = observation.adHocPlot!;
          const site = plantingSites.find(({ id }) => id === observation.plantingSiteId);
          return {
            ...observation,
            adHocPlot,
            boundary: adHocPlot.boundary as unknown as MultiPolygon,
            plantingSiteName: site?.name ?? '',
            strata: observation.strata as AdHocObservationResults['strata'],
            timeZone: site?.timeZone ?? defaultTimezone,
            totalLive: observation.species.reduce((total, species) => total + species.totalLive, 0),
            totalPlants: observation.totalPlants,
          };
        });
      const biomassRows = filteredRows.filter((row) => row.isBiomass);
      const biomassCalculationsRows = biomassCalculationsEnabled
        ? biomassRows.map((row) => ({
            ...row,
            dateObserved: row.completedDate ? getDateDisplayValue(row.completedDate, defaultTimezone) : undefined,
          }))
        : [];
      await downloadAdHocObservationsZip({
        adHocObservationsResults: monitoringResults,
        hasFilters: activeFilterCount > 0 || hasTableFilters,
        biomassCalculationsRows,
        biomassObservationIds: biomassRows.map((row) => row.observationId),
        siteName,
        plantingSitesById,
      });
      // The archive only carries a calculations file when there were biomass rows to put in it, and
      // the plant monitoring rows of a mixed list are not in that file.
      if (biomassCalculationsRows.length > 0) {
        trackExported(biomassCalculationsRows.length);
      }
    },
    [
      activeFilterCount,
      biomassCalculationsEnabled,
      defaultTimezone,
      downloadAdHocObservationsZip,
      observations,
      plantingSiteId,
      plantingSiteNames,
      plantingSites,
      plantingSitesById,
      strings.ALL_PLANTING_SITES,
      trackExported,
    ]
  );

  return (
    <Card radius={'8px'} style={{ width: '100%' }}>
      <EditableTable<AdHocRow>
        supportsV2
        clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
        columns={columns}
        data={rows}
        enableBottomToolbar={false}
        enableColumnFilters={false}
        enableColumnOrdering
        enableEditing={false}
        enableGlobalFilter
        enablePagination={false}
        enableSorting
        enableTopToolbar
        initialSorting={[{ id: 'completedDate', desc: true }]}
        storageKey={TABLE.storageKey}
        sx={{ padding: 0 }}
        enableColumnActions={true}
        enableColumnDragging={!isMobile}
        enableHiding={true}
        positionGlobalFilter={'right' as const}
        renderEmptyRowsFallback={() =>
          emptyMessage ? (
            <Typography padding={theme.spacing(4)} textAlign='center'>
              {emptyMessage}
            </Typography>
          ) : null
        }
        renderToolbarInternalActions={({ table }) => (
          <EditableTableToolbar
            table={table}
            showGlobalFilterButton
            showColumnsButton
            showDensityButton
            showFullScreenButton
            leadingActions={
              plantingSitesLoaded &&
              rows.length > 0 && (
                <Tooltip title={strings.EXPORT}>
                  <IconButton
                    disabled={table.getFilteredRowModel().rows.length === 0}
                    onClick={() => {
                      const { columnFilters, globalFilter } = getTableSettings(table);
                      void onExport(
                        table.getFilteredRowModel().rows.map((row) => row.original),
                        columnFilters.length > 0 || Boolean(globalFilter)
                      );
                    }}
                  >
                    <Icon name='iconExport' size='medium' />
                  </IconButton>
                </Tooltip>
              )
            }
          />
        )}
        renderTopToolbarCustomActions={({ table }) => (
          <CurrentView
            defaultSettings={tableState.defaultViewSettings}
            organizationId={selectedOrganization?.id}
            table={table}
            tableDefinition={TABLE}
          />
        )}
        tableOptions={{
          enableGlobalFilterRankedResults: false,
          ...legacySearchOptions,
          defaultColumn: { enableEditing: false },
          enableColumnPinning: true,
          enableGrouping: false,
          muiTableBodyProps: {
            sx: {
              '& tr:nth-of-type(odd) > td': {
                backgroundColor: theme.palette.TwClrBaseGray025,
              },
            },
          },
          muiTableBodyRowProps: ({ row }) => ({
            id: `row${row.index + 1}`,
            sx: {
              '& td': {
                borderBottom: 'none',
              },
            },
          }),
          muiTablePaperProps: { elevation: 0 },
          muiTopToolbarProps: { sx: mobileTopToolbarSx },
          state: {
            columnOrder: tableState.columnOrder,
            columnVisibility: tableState.columnVisibility,
            density: tableState.density,
            showGlobalFilter: tableState.showGlobalFilter,
            isLoading,
          },
          onColumnOrderChange: tableState.setColumnOrder,
          onColumnVisibilityChange: tableState.setColumnVisibility,
          onDensityChange: tableState.onDensityChange,
          onShowGlobalFilterChange: tableState.setShowGlobalFilter,
        }}
      />
    </Card>
  );
};

export default AdHocObservationsList;
