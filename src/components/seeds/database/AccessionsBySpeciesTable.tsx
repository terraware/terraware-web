import React, { type JSX, useCallback, useMemo, useState } from 'react';

import { Box, CircularProgress, IconButton, Tooltip, Typography, useTheme } from '@mui/material';
import {
  EditableTableCellContext,
  EditableTableColumn,
  EditableTableRowSelectionState,
  EditableTableToolbarContext,
  isDataColumnId,
} from '@terraware/web-components';

import Card from 'src/components/common/Card';
import CurrentView from 'src/components/common/CurrentView';
import EditableTable, { EditableTableToolbar } from 'src/components/common/EditableTable';
import Link from 'src/components/common/Link';
import TfButton from 'src/components/common/button/Button';
import Icon from 'src/components/common/icon/Icon';
import { mobileTopToolbarSx } from 'src/components/common/table/mobileTopToolbarSx';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import { useProjects } from 'src/hooks/useProjects';
import useTableState from 'src/hooks/useTableState';
import { useLocalization, useOrganization, useUser } from 'src/providers/hooks';
import { speciesAccessionPath } from 'src/scenes/AccessionsRouter/speciesAccessionPaths';
import WithdrawSeedsModal from 'src/scenes/AccessionsRouter/withdraw/WithdrawSeedsModal';
import { accessionState, isWithdrawableAccessionState } from 'src/types/Accession';
import { Project } from 'src/types/Project';
import { SearchResponseElementWithId } from 'src/types/Search';
import { TABLES } from 'src/types/Tables';
import { makeCsv } from 'src/utils/csv';
import { exactMultiSelectFilterFn } from 'src/utils/tableFilters';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

type SpeciesRow = {
  id: string;
  speciesId: number | undefined;
  speciesName: string;
  species_commonName: string;
  project_name: string;
  totalSeeds: number;
  dryingSeeds: number;
  inStorageSeeds: number;
  accessionCount: number;
  usedUpAccessionCount: number;
  // Ids of this species' checked-in accessions that have a quantity available for withdrawal.
  accessionIds: number[];
};

const TABLE = TABLES.accessionsBySpecies;
const ALL_USED_UP_PRESET = 'allUsedUp';

const DEFAULT_COLUMN_OPTIONS = { sortUndefined: 'last' } as const;

const DEFAULT_COLUMN_ORDER = [
  'speciesName',
  'species_commonName',
  'project_name',
  'dryingSeeds',
  'inStorageSeeds',
  'totalSeeds',
];

type AccessionsBySpeciesTableProps = {
  searchResults: SearchResponseElementWithId[] | null | undefined;
  reloadData?: () => void;
};

export default function AccessionsBySpeciesTable(props: AccessionsBySpeciesTableProps): JSX.Element {
  const speciesPageEnabled = useFeatureEnabled('Seed Bank Species Page');

  return <SpeciesTable key={String(speciesPageEnabled)} {...props} speciesPageEnabled={speciesPageEnabled} />;
}

function SpeciesTable({
  searchResults,
  reloadData,
  speciesPageEnabled,
}: AccessionsBySpeciesTableProps & { speciesPageEnabled: boolean }): JSX.Element {
  const { activeLocale, strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { user, isAllowed } = useUser();
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const numberFormatter = useNumberFormatter();
  const { availableProjects: projects } = useProjects();
  // Contributors cannot edit accessions, so they must not reach the withdrawal flow (its mutation
  // would be rejected). Gate the selection/withdraw entry point on the same permission the
  // Accession Details withdraw button uses.
  const canWithdraw = isAllowed('EDIT_ACCESSION', { organization: selectedOrganization });

  const [rowSelection, setRowSelection] = useState<EditableTableRowSelectionState>({});
  const [withdrawAccessionIds, setWithdrawAccessionIds] = useState<number[]>();

  const uniqueProjectNames = useMemo(
    () =>
      (projects || [])
        .map((p: Project) => p.name)
        .filter((name): name is string => !!name)
        .sort(),
    [projects]
  );

  const {
    columnFilters,
    columnOrder,
    columnVisibility,
    defaultViewSettings,
    density,
    globalFilter,
    hasColumnFilterState,
    hasGlobalFilterState,
    onDensityChange,
    onPaginationChange,
    pagination,
    setColumnFilters,
    setColumnOrder,
    setColumnVisibility,
    setGlobalFilter,
    setShowColumnFilters,
    setShowGlobalFilter,
    setSorting,
    showColumnFilters,
    showGlobalFilter,
    sorting,
  } = useTableState(TABLE, {
    defaultColumnOrder: DEFAULT_COLUMN_ORDER,
    defaultColumnVisibility: { dryingSeeds: false, inStorageSeeds: false },
    defaultSorting: [{ id: 'speciesName', desc: false }],
    persistedMultiSelectColumnIds: ['project_name', 'speciesName'],
    persistFilters: speciesPageEnabled,
    persistGlobalFilter: speciesPageEnabled,
  });

  const [showAllUsedUp, setShowAllUsedUp] = useState(false);
  const presetViews = useMemo(
    () => [{ label: strings.INCLUDE_SPECIES_WITH_ALL_ACCESSIONS_USED_UP, value: ALL_USED_UP_PRESET }],
    [strings]
  );
  const handlePresetChange = useCallback((preset: string) => setShowAllUsedUp(preset === ALL_USED_UP_PRESET), []);

  const allSpeciesRows = useMemo<SpeciesRow[]>(() => {
    if (!searchResults) {
      return [];
    }
    const grouped = new Map<string, SpeciesRow>();
    for (const accession of searchResults) {
      const speciesId = accession.species_id as number | undefined;
      const speciesName = (accession.speciesName as string) ?? '';
      // Skip accessions that have neither a species ID nor a species name.
      if (speciesId === undefined && !speciesName) {
        continue;
      }
      const key = speciesId !== undefined ? `id:${speciesId}` : `name:${speciesName}`;
      const existing = grouped.get(key);
      const seeds = Number(accession['estimatedCount(raw)'] ?? 0) || 0;
      const state = accessionState(accession);
      const isUsedUp = state === 'Used Up';
      const hasWithdrawableQuantity = Number(accession['remainingQuantity(raw)']) > 0;
      const isWithdrawable = isWithdrawableAccessionState(state) && hasWithdrawableQuantity;
      const isDrying = state === 'Drying';
      const isInStorage = state === 'In Storage';
      const projectName = (accession.project_name as string) ?? '';
      const accessionId = accession.id !== undefined ? Number(accession.id) : undefined;
      if (existing) {
        existing.totalSeeds += seeds;
        existing.accessionCount += 1;
        if (isUsedUp) {
          existing.usedUpAccessionCount += 1;
        }
        if (isWithdrawable && accessionId !== undefined) {
          existing.accessionIds.push(accessionId);
        }
        if (isDrying) {
          existing.dryingSeeds += seeds;
        }
        if (isInStorage) {
          existing.inStorageSeeds += seeds;
        }
        if (projectName && !existing.project_name.split(', ').includes(projectName)) {
          existing.project_name = existing.project_name ? `${existing.project_name}, ${projectName}` : projectName;
        }
      } else {
        grouped.set(key, {
          id: key,
          speciesId,
          speciesName,
          species_commonName: (accession.species_commonName as string) ?? '',
          project_name: projectName,
          totalSeeds: seeds,
          dryingSeeds: isDrying ? seeds : 0,
          inStorageSeeds: isInStorage ? seeds : 0,
          accessionCount: 1,
          usedUpAccessionCount: isUsedUp ? 1 : 0,
          accessionIds: isWithdrawable && accessionId !== undefined ? [accessionId] : [],
        });
      }
    }
    return Array.from(grouped.values());
  }, [searchResults]);

  const speciesRows = useMemo<SpeciesRow[]>(() => {
    if (showAllUsedUp) {
      return allSpeciesRows;
    }

    return allSpeciesRows.filter((row) => row.usedUpAccessionCount < row.accessionCount);
  }, [allSpeciesRows, showAllUsedUp]);

  const selectedSpeciesRows = useMemo(
    () =>
      Object.keys(rowSelection)
        .map((id) => speciesRows.find((row) => row.id === id))
        .filter((row): row is SpeciesRow => row !== undefined),
    [rowSelection, speciesRows]
  );

  // A bulk withdrawal is single-species. Selecting one species row withdraws from all its
  // eligible accessions; selecting two rows means two species, which is not allowed.
  const isSelectionBulkWithdrawable =
    selectedSpeciesRows.length === 1 && selectedSpeciesRows[0].accessionIds.length > 0;

  const withdrawTooltip = isSelectionBulkWithdrawable ? undefined : strings.WITHDRAW_SAME_SPECIES_ONLY;

  const bulkWithdrawSelectedRows = useCallback(() => {
    if (selectedSpeciesRows.length === 1 && selectedSpeciesRows[0].accessionIds.length > 0) {
      setWithdrawAccessionIds(selectedSpeciesRows[0].accessionIds);
    }
  }, [selectedSpeciesRows]);

  const onWithdrawn = useCallback(() => {
    setRowSelection({});
    reloadData?.();
  }, [reloadData]);

  const canSelectRow = useCallback(
    ({ original }: { original: SpeciesRow }) =>
      original.accessionIds.length > 0 &&
      (selectedSpeciesRows.length === 0 || selectedSpeciesRows[0].id === original.id),
    [selectedSpeciesRows]
  );

  const renderRowSelectionCheckbox = useCallback(
    ({ row, checkbox }: { row: SpeciesRow; checkbox: React.ReactNode }) => {
      if (canSelectRow({ original: row })) {
        return checkbox;
      }
      const tooltip =
        row.accessionIds.length === 0
          ? strings.WITHDRAW_ACCESSION_NOT_AVAILABLE
          : strings.BULK_WITHDRAW_ONE_SPECIES_TOOLTIP;
      return (
        <Tooltip title={tooltip}>
          <span>{checkbox}</span>
        </Tooltip>
      );
    },
    [canSelectRow, strings]
  );

  const uniqueSpeciesNames = useMemo(
    () => Array.from(new Set(speciesRows.map((r) => r.speciesName).filter((name): name is string => !!name))).sort(),
    [speciesRows]
  );

  const SpeciesNameCell = useCallback(
    ({ row: { original: row } }: EditableTableCellContext<SpeciesRow>) => {
      if (row.speciesId === undefined) {
        return <span>{row.speciesName || strings.DELETED_SPECIES}</span>;
      }
      const speciesId = String(row.speciesId);
      const to = speciesPageEnabled
        ? speciesAccessionPath(speciesId)
        : `${APP_PATHS.ACCESSIONS}?${new URLSearchParams({ tab: 'byAccession', speciesId }).toString()}`;
      return (
        <Link fontSize='16px' to={to}>
          {row.speciesName}
        </Link>
      );
    },
    [speciesPageEnabled, strings]
  );

  const SpeciesNumericCell = useCallback(
    ({ cell }: EditableTableCellContext<SpeciesRow>) => {
      const value = cell.getValue() as number | undefined | null;
      return value !== undefined && value !== null ? <span>{numberFormatter.format(value)}</span> : null;
    },
    [numberFormatter]
  );

  const speciesColumns = useMemo<EditableTableColumn<SpeciesRow>[]>(() => {
    if (!activeLocale) {
      return [];
    }
    return [
      {
        id: 'speciesName',
        header: strings.SPECIES,
        accessorKey: 'speciesName',
        filterVariant: 'multi-select',
        filterSelectOptions: uniqueSpeciesNames,
        filterFn: exactMultiSelectFilterFn,
        Cell: SpeciesNameCell,
      },
      {
        id: 'species_commonName',
        header: strings.COMMON_NAME,
        accessorKey: 'species_commonName',
        filterVariant: 'text',
      },
      {
        id: 'project_name',
        header: strings.PROJECT,
        accessorKey: 'project_name',
        filterVariant: 'multi-select',
        filterSelectOptions: uniqueProjectNames,
        filterFn: (row, _columnId, filterValue: string[]) => {
          if (!filterValue.length) {
            return true;
          }
          const cellValue = row.project_name ?? '';
          const rowProjects = cellValue
            .split(', ')
            .map((p) => p.trim())
            .filter((p) => p.length > 0);
          return rowProjects.some((p) => filterValue.includes(p));
        },
      },
      {
        id: 'dryingSeeds',
        header: strings.DRYING,
        accessorKey: 'dryingSeeds',
        filterVariant: 'range',
        Cell: SpeciesNumericCell,
      },
      {
        id: 'inStorageSeeds',
        header: strings.IN_STORAGE,
        accessorKey: 'inStorageSeeds',
        filterVariant: 'range',
        Cell: SpeciesNumericCell,
      },
      {
        id: 'totalSeeds',
        header: strings.TOTAL_SEEDS,
        accessorKey: 'totalSeeds',
        filterVariant: 'range',
        Cell: SpeciesNumericCell,
      },
    ];
  }, [activeLocale, strings, uniqueProjectNames, uniqueSpeciesNames, SpeciesNameCell, SpeciesNumericCell]);

  const downloadReportHandler = useCallback(
    (table: EditableTableToolbarContext<SpeciesRow>['table']) => {
      const filteredRows = table.getSortedRowModel().rows;
      const visibleColumns = table
        .getVisibleLeafColumns()
        .filter((col) => isDataColumnId(col.id) && typeof col.columnDef.header === 'string');
      const csvColumns = visibleColumns.map((col) => ({
        key: col.id,
        displayLabel: col.columnDef.header as string,
      }));
      const csvData = filteredRows.map((row) => {
        const rowData: Record<string, string> = {};
        visibleColumns.forEach((col) => {
          const value = row.getValue(col.id);
          rowData[col.id] = value !== null && value !== undefined ? String(value) : '';
        });
        return rowData;
      });
      const blob = makeCsv(csvColumns, csvData);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `${strings.ACCESSIONS_BY_SPECIES_FILENAME}.csv`);
      link.click();
      URL.revokeObjectURL(url);
    },
    [strings]
  );

  if (searchResults === undefined) {
    return (
      <Card>
        <Box sx={{ display: 'flex', justifyContent: 'center', padding: '32px' }}>
          <CircularProgress />
        </Box>
      </Card>
    );
  } else if (searchResults === null) {
    return (
      <Card>
        <Box sx={{ padding: '32px', textAlign: 'center' }}>{strings.GENERIC_ERROR}</Box>
      </Card>
    );
  }

  return (
    <Card>
      {canWithdraw && user && withdrawAccessionIds && (
        <WithdrawSeedsModal
          open={withdrawAccessionIds !== undefined}
          onClose={() => setWithdrawAccessionIds(undefined)}
          accessionIds={withdrawAccessionIds}
          user={user}
          onWithdrawn={onWithdrawn}
        />
      )}
      <EditableTable
        clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
        columns={speciesColumns}
        data={speciesRows}
        enableEditing={false}
        enableGlobalFilter={true}
        enableColumnFilters={true}
        enableFilterByColumnMenuItem
        enableColumnOrdering={true}
        storageKey={TABLE.storageKey}
        enableColumnActions={true}
        enableHiding={true}
        enableColumnDragging={!isMobile}
        positionGlobalFilter={'right'}
        renderRowSelectionCheckbox={renderRowSelectionCheckbox}
        renderToolbarInternalActions={({ table }) => (
          <EditableTableToolbar
            table={table}
            leadingActions={
              <Tooltip title={strings.EXPORT}>
                <IconButton onClick={() => downloadReportHandler(table)}>
                  <Icon name='iconExport' size='medium' />
                </IconButton>
              </Tooltip>
            }
            showGlobalFilterButton
            showColumnFiltersButton
            showColumnsButton
            showDensityButton
            showFullScreenButton
          />
        )}
        renderTopToolbarCustomActions={({ table }) => (
          <CurrentView
            defaultSettings={defaultViewSettings}
            onPresetChange={handlePresetChange}
            organizationId={selectedOrganization?.id}
            presetViews={presetViews}
            preserveFiltersOnRestore={
              speciesPageEnabled
                ? { columnFilters: hasColumnFilterState, globalFilter: hasGlobalFilterState }
                : undefined
            }
            table={table}
            tableDefinition={TABLE}
          />
        )}
        muiTableBodyCellProps={({ row, column, table }) => {
          const visualIndex = table.getSortedRowModel().rows.findIndex((r) => r.id === row.id);
          return { id: `row${visualIndex + 1}-${column.id}` };
        }}
        tableOptions={{
          defaultColumn: DEFAULT_COLUMN_OPTIONS,
          state: {
            sorting,
            columnOrder,
            columnVisibility,
            density,
            columnFilters,
            pagination,
            showColumnFilters,
            showGlobalFilter,
            ...(speciesPageEnabled ? { globalFilter } : {}),
            ...(canWithdraw ? { rowSelection } : {}),
          },
          onSortingChange: setSorting,
          onPaginationChange,
          onColumnOrderChange: setColumnOrder,
          onColumnVisibilityChange: setColumnVisibility,
          onColumnFiltersChange: setColumnFilters,
          onShowColumnFiltersChange: setShowColumnFilters,
          onShowGlobalFilterChange: setShowGlobalFilter,
          ...(speciesPageEnabled ? { onGlobalFilterChange: setGlobalFilter } : {}),
          onDensityChange,
          enableColumnPinning: true,
          getRowId: (row) => row.id,
          ...(canWithdraw
            ? {
                enableRowSelection: canSelectRow,
                onRowSelectionChange: setRowSelection,
                renderToolbarAlertBannerContent: ({ selectedAlert }: { selectedAlert: React.ReactNode }) => (
                  <Box
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      width: '100%',
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        gap: 1,
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: theme.spacing(1, 3),
                      }}
                    >
                      {selectedAlert}
                      <Tooltip title={withdrawTooltip || ''}>
                        <span>
                          <TfButton
                            type='productive'
                            onClick={bulkWithdrawSelectedRows}
                            disabled={!isSelectionBulkWithdrawable}
                            label={strings.WITHDRAW}
                            priority='secondary'
                          />
                        </span>
                      </Tooltip>
                    </Box>
                    {isSelectionBulkWithdrawable && (
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1,
                          backgroundColor: theme.palette.TwClrBgSuccessTertiary,
                          padding: theme.spacing(1.5, 3),
                        }}
                      >
                        <Icon name='info' size='medium' fillColor={theme.palette.TwClrIcnSuccess} />
                        <Typography
                          color={theme.palette.TwClrTxtSuccess}
                          sx={{
                            fontSize: '14px',
                          }}
                        >
                          {strings
                            .formatString(strings.BULK_WITHDRAW_SPECIES_BANNER, selectedSpeciesRows[0].speciesName)
                            .toString()}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                ),
                muiToolbarAlertBannerProps: {
                  sx: {
                    backgroundColor: theme.palette.TwClrBaseGray050,
                    padding: 0,
                    '.MuiAlert-message': { padding: 0, flexGrow: 1, width: '100%', maxWidth: 'none' },
                  },
                },
              }
            : {}),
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
              '& > .MuiBox-root': {
                position: 'relative',
              },
              '& .Mui-ToolbarDropZone': {
                display: 'none',
              },
            },
          },
        }}
        sx={{ padding: 0 }}
      />
    </Card>
  );
}
