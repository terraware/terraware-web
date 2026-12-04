import React, { type JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { Box, IconButton, Tooltip, useTheme } from '@mui/material';
import {
  EditableTableColumn,
  EditableTableToggleGlobalFilterButtonV2,
  Icon,
  isMrtTable,
} from '@terraware/web-components';
import { Dayjs } from 'dayjs';
import {
  MRT_Cell,
  MRT_ColumnOrderState,
  MRT_PaginationState,
  MRT_SortingState,
  MRT_VisibilityState,
} from 'material-react-table';

import CurrentView from 'src/components/common/CurrentView';
import EditableTable, { EditableTableToolbar } from 'src/components/common/EditableTable';
import { mobileTopToolbarSx } from 'src/components/common/table/mobileTopToolbarSx';
import { APP_PATHS, DEFAULT_SEARCH_DEBOUNCE_MS } from 'src/constants';
import { useProjects } from 'src/hooks/useProjects';
import useTableState from 'src/hooks/useTableState';
import useWithdrawalCustomPurposes from 'src/hooks/useWithdrawalCustomPurposes';
import { useLocalization, useOrganization } from 'src/providers';
import { SearchSortOrderElement } from 'src/queries/generated/search';
import {
  SearchSeedWithdrawalPayload,
  SearchSeedWithdrawalsApiArgs,
  useLazyCountSeedWithdrawalsQuery,
  useLazySearchSeedWithdrawalsFilterOptionsQuery,
  useLazySearchSeedWithdrawalsQuery,
} from 'src/queries/search/seedWithdrawals';
import {
  exportSeedWithdrawals,
  seedWithdrawalEstimatedWeight,
  seedWithdrawalQuantity,
} from 'src/scenes/SeedsWithdrawals/exportSeedWithdrawals';
import { SeedWithdrawalPurpose } from 'src/types/Accession';
import { Project } from 'src/types/Project';
import { TABLES } from 'src/types/Tables';
import { normalizeDateFilterBounds } from 'src/utils/tableColumnFilters';
import useDebounce from 'src/utils/useDebounce';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import {
  customPurposeFilterValue,
  customPurposeIdFromFilterValue,
  resolveBuiltInPurpose,
} from 'src/utils/withdrawalCustomPurposes';
import { SeedWithdrawalPurposes, seedWithdrawalPurposeLabel } from 'src/utils/withdrawalPurposes';

const TABLE = TABLES.seedWithdrawals;

const ITEMS_PER_PAGE = 100;
const EXPORT_PAGE_SIZE = 1000;
const PROJECT_COLUMN_ID = 'projectName';
const NOTES_COLUMN_ID = 'notes';
const ESTIMATED_COUNT_COLUMN_ID = 'estimatedCount';
const ESTIMATED_WEIGHT_COLUMN_ID = 'estimatedWeightQuantity';

const DEFAULT_COLUMN_VISIBILITY: MRT_VisibilityState = {
  [ESTIMATED_COUNT_COLUMN_ID]: false,
  [ESTIMATED_WEIGHT_COLUMN_ID]: false,
  [PROJECT_COLUMN_ID]: false,
  [NOTES_COLUMN_ID]: false,
};

const DEFAULT_COLUMN_ORDER: MRT_ColumnOrderState = [
  'date',
  'accessionNumber',
  'speciesName',
  'purpose',
  'seedBankName',
  'quantity',
  'destination',
  'withdrawnByName',
  ESTIMATED_COUNT_COLUMN_ID,
  ESTIMATED_WEIGHT_COLUMN_ID,
  PROJECT_COLUMN_ID,
  NOTES_COLUMN_ID,
];

const DEFAULT_SORT_ORDER: SearchSortOrderElement[] = [{ field: 'date', direction: 'Descending' }];

const getAccessionLocation = (accessionId: number): string =>
  APP_PATHS.ACCESSIONS2_ITEM.replace(':accessionId', String(accessionId));

const getWithdrawalDetailsLocation = (withdrawalId: number): string =>
  APP_PATHS.SEEDS_WITHDRAWALS_DETAILS.replace(':withdrawalId', String(withdrawalId));

const normalizeColumnFilters = normalizeDateFilterBounds('date');

const getDateFilterValue = (dateFilterValue: unknown): { minDate?: string; maxDate?: string } | undefined => {
  if (!dateFilterValue || !Array.isArray(dateFilterValue)) {
    return undefined;
  }

  const minDate = dateFilterValue[0] ? (dateFilterValue[0] as Dayjs).format('YYYY-MM-DD') : undefined;
  const maxDate = dateFilterValue[1] ? (dateFilterValue[1] as Dayjs).format('YYYY-MM-DD') : undefined;

  return minDate || maxDate ? { minDate, maxDate } : undefined;
};

export default function SeedsWithdrawalsTable(): JSX.Element {
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();
  const { selectedOrganization } = useOrganization();
  const { strings } = useLocalization();
  const { availableProjects: projects } = useProjects();
  const numberFormatter = useNumberFormatter();

  const [searchFilterOptions, searchFilterOptionsResponse] = useLazySearchSeedWithdrawalsFilterOptionsQuery();
  const [searchSeedWithdrawals, searchSeedWithdrawalsResponse] = useLazySearchSeedWithdrawalsQuery();
  // Export needs its own trigger: reusing the one above would re-point the displayed page's
  // subscription at the full unpaginated result set.
  const [searchSeedWithdrawalsForExport] = useLazySearchSeedWithdrawalsQuery();
  const [countSeedWithdrawals, countSeedWithdrawalsResponse] = useLazyCountSeedWithdrawalsQuery();

  const rows = useMemo(() => searchSeedWithdrawalsResponse?.data?.results ?? [], [searchSeedWithdrawalsResponse]);
  const totalRowCount = useMemo(() => countSeedWithdrawalsResponse.currentData ?? 0, [countSeedWithdrawalsResponse]);

  useEffect(() => {
    if (selectedOrganization) {
      void searchFilterOptions(selectedOrganization.id);
    }
  }, [searchFilterOptions, selectedOrganization]);

  const [searchValue, setSearchValue] = useState('');
  const debouncedSearchTerm = useDebounce(searchValue, DEFAULT_SEARCH_DEBOUNCE_MS);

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
  } = useTableState(TABLE, {
    defaultColumnOrder: DEFAULT_COLUMN_ORDER,
    defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY,
    normalizeColumnFilters,
    persistedMultiSelectColumnIds: ['destination', PROJECT_COLUMN_ID, 'purpose', 'speciesName'],
    persistFilters: true,
  });

  const [pagination, setPagination] = useState<MRT_PaginationState>({
    pageIndex: 0,
    pageSize: ITEMS_PER_PAGE,
  });
  const [sorting, setSorting] = useState<MRT_SortingState>([{ id: 'date', desc: true }]);

  const { speciesOptions, seedBankOptions, destinationOptions } = useMemo(
    () => ({
      speciesOptions: searchFilterOptionsResponse.currentData?.speciesNames ?? [],
      seedBankOptions: searchFilterOptionsResponse.currentData?.seedBankNames ?? [],
      destinationOptions: searchFilterOptionsResponse.currentData?.destinations ?? [],
    }),
    [
      searchFilterOptionsResponse.currentData?.destinations,
      searchFilterOptionsResponse.currentData?.seedBankNames,
      searchFilterOptionsResponse.currentData?.speciesNames,
    ]
  );

  const uniqueProjectNames = useMemo(() => {
    const projectNames = (projects ?? []).map((project: Project) => project.name).filter((name) => !!name);
    return Array.from(new Set(projectNames)).sort();
  }, [projects]);

  // Maps a label saved by an older version of this page, when the filter persisted labels rather
  // than values, back to the purpose it stood for.
  const purposeLabelToValue = useMemo(() => {
    const map: Record<string, SeedWithdrawalPurpose> = {};
    SeedWithdrawalPurposes.forEach((purpose) => {
      map[seedWithdrawalPurposeLabel(purpose, strings)] = purpose;
    });
    return map;
  }, [strings]);

  // Archived purposes are gone from the withdrawal form but are still on past withdrawals, so the
  // filter keeps offering them.
  const {
    customPurposes,
    hasLoaded: hasLoadedCustomPurposes,
    hasFailed: customPurposesFailed,
  } = useWithdrawalCustomPurposes({
    type: 'SeedBank',
    includeArchived: true,
  });

  // The selection is persisted across sessions, locales and organizations, so the options carry
  // stable values and translate only their labels. A custom purpose that the current organization
  // doesn't have is dropped rather than sent on as a purpose the server doesn't know.
  const purposeFilterOptions = useMemo<{ label: string; value: string }[]>(
    () => [
      ...SeedWithdrawalPurposes.map((purpose) => ({
        label: seedWithdrawalPurposeLabel(purpose, strings),
        value: purpose,
      })),
      ...customPurposes.map((customPurpose) => ({
        label: seedWithdrawalPurposeLabel('Other', strings, customPurpose.name),
        value: customPurposeFilterValue(customPurpose.id),
      })),
    ],
    [customPurposes, strings]
  );

  const purposeFilterValues = useMemo(
    () => new Set(purposeFilterOptions.map((option) => option.value)),
    [purposeFilterOptions]
  );

  // The stored selection outlives the organization it was made in, and older versions of this page
  // stored labels rather than values. Rewrite what can still be resolved and drop the rest, so the
  // filter shown is the filter being searched on.
  useEffect(() => {
    if (!hasLoadedCustomPurposes) {
      return;
    }
    const selected = columnFilters.find((column) => column.id === 'purpose')?.value;
    if (!Array.isArray(selected) || selected.length === 0) {
      return;
    }
    const resolved = Array.from(
      new Set(
        selected.flatMap((value) => {
          const filterValue = String(value);
          if (purposeFilterValues.has(filterValue)) {
            return [filterValue];
          }
          const builtIn = purposeLabelToValue[filterValue];
          return builtIn ? [builtIn] : [];
        })
      )
    );
    if (resolved.length !== selected.length || resolved.some((value, index) => value !== selected[index])) {
      setColumnFilters((previous) =>
        previous.flatMap((column) =>
          column.id === 'purpose' ? (resolved.length > 0 ? [{ ...column, value: resolved }] : []) : [column]
        )
      );
    }
  }, [columnFilters, hasLoadedCustomPurposes, purposeFilterValues, purposeLabelToValue, setColumnFilters]);

  const selectionNamesACustomPurpose = useMemo(() => {
    const selected = columnFilters.find((column) => column.id === 'purpose')?.value;
    return (
      Array.isArray(selected) &&
      selected.some((value) => typeof value === 'string' && customPurposeIdFromFilterValue(value) !== undefined)
    );
  }, [columnFilters]);

  /**
   * A stored selection names a custom purpose by id, and only the organization's list turns that
   * into the name the search needs. Searching before the list settles would answer a different
   * question — every withdrawal rather than the chosen one.
   */
  const purposeFilterUnresolved = selectionNamesACustomPurpose && !hasLoadedCustomPurposes && !customPurposesFailed;

  /**
   * Whether the chosen purpose is actually being searched on. A list that failed to load leaves
   * the page readable but the selection unapplied, and an export taken then would be a file of
   * everything under a filter that says otherwise, which nothing afterwards can correct.
   */
  const purposeFilterUnapplied = selectionNamesACustomPurpose && !hasLoadedCustomPurposes;

  const accessionLinkStyles = useMemo(
    () => ({ fontSize: '16px', color: theme.palette.TwClrTxtBrand, textDecoration: 'none' }),
    [theme]
  );

  const DateCell = useCallback(
    ({ cell }: { cell: MRT_Cell<SearchSeedWithdrawalPayload> }) => {
      const row = cell.row.original;
      const value = cell.getValue() as string;
      return (
        <Link to={getWithdrawalDetailsLocation(row.id)} style={accessionLinkStyles}>
          {value}
        </Link>
      );
    },
    [accessionLinkStyles]
  );

  const AccessionNumberCell = useCallback(
    ({ cell }: { cell: MRT_Cell<SearchSeedWithdrawalPayload> }) => {
      const row = cell.row.original;
      const value = cell.getValue() as string;
      return (
        <Link to={getAccessionLocation(row.accessionId)} style={accessionLinkStyles}>
          {value}
        </Link>
      );
    },
    [accessionLinkStyles]
  );

  const PurposeCell = useCallback(
    ({ cell }: { cell: MRT_Cell<SearchSeedWithdrawalPayload> }) => (
      <span>
        {seedWithdrawalPurposeLabel(
          cell.getValue() as SeedWithdrawalPurpose | undefined,
          strings,
          cell.row.original.customPurpose
        )}
      </span>
    ),
    [strings]
  );

  const EstimatedCountCell = useCallback(
    ({ cell }: { cell: MRT_Cell<SearchSeedWithdrawalPayload> }) => {
      const value = cell.getValue() as number | undefined;
      return <span>{value !== undefined ? numberFormatter.format(value) : ''}</span>;
    },
    [numberFormatter]
  );

  const EstimatedWeightCell = useCallback(
    ({ cell }: { cell: MRT_Cell<SearchSeedWithdrawalPayload> }) => (
      <span>{seedWithdrawalEstimatedWeight(cell.row.original)}</span>
    ),
    []
  );

  const QuantityCell = useCallback(
    ({ cell }: { cell: MRT_Cell<SearchSeedWithdrawalPayload> }) => (
      <span>{seedWithdrawalQuantity(cell.row.original)}</span>
    ),
    []
  );

  const columns = useMemo<EditableTableColumn<SearchSeedWithdrawalPayload>[]>(
    () => [
      {
        id: 'date',
        header: strings.DATE,
        accessorKey: 'date',
        enableEditing: false,
        filterVariant: 'date-range',
        Cell: DateCell,
      },
      {
        id: 'accessionNumber',
        header: strings.ACCESSION,
        accessorKey: 'accessionNumber',
        enableEditing: false,
        filterVariant: 'text',
        filterFn: () => true,
        Cell: AccessionNumberCell,
      },
      {
        id: 'speciesName',
        header: strings.SPECIES,
        accessorKey: 'speciesName',
        enableEditing: false,
        filterVariant: 'multi-select',
        filterSelectOptions: speciesOptions,
        filterFn: () => true,
      },
      {
        id: 'purpose',
        header: strings.PURPOSE,
        accessorKey: 'purpose',
        enableEditing: false,
        filterVariant: 'multi-select',
        // EditableTable types this as string[] but hands it straight to material-react-table, which
        // also takes {label, value} pairs. Labelled options are what keep the stored selection
        // stable across locales.
        filterSelectOptions: purposeFilterOptions as unknown as string[],
        filterFn: () => true,
        Cell: PurposeCell,
      },
      {
        id: 'seedBankName',
        header: strings.FROM_SEED_BANK,
        accessorKey: 'seedBankName',
        enableEditing: false,
        filterVariant: 'select',
        filterSelectOptions: seedBankOptions,
        filterFn: () => true,
      },
      {
        id: 'quantity',
        header: strings.QUANTITY,
        accessorKey: 'quantity',
        enableEditing: false,
        // No filterVariant, so EditableTable leaves this column unfiltered: rows record
        // quantities in different units, and a numeric range would compare seed counts against
        // weights. Sorting is still useful within a single unit.
        Cell: QuantityCell,
      },
      {
        id: 'destination',
        header: strings.DESTINATION,
        accessorKey: 'destination',
        enableEditing: false,
        filterVariant: 'multi-select',
        filterSelectOptions: destinationOptions,
        filterFn: () => true,
      },
      {
        id: 'withdrawnByName',
        header: strings.WITHDRAWN_BY,
        accessorKey: 'withdrawnByName',
        enableEditing: false,
        filterVariant: 'text',
        filterFn: () => true,
      },
      {
        id: ESTIMATED_COUNT_COLUMN_ID,
        header: strings.ESTIMATED_SEED_COUNT,
        accessorKey: 'estimatedCount',
        enableEditing: false,
        Cell: EstimatedCountCell,
      },
      {
        id: ESTIMATED_WEIGHT_COLUMN_ID,
        header: strings.ESTIMATED_WEIGHT,
        accessorKey: 'estimatedWeightQuantity',
        enableEditing: false,
        Cell: EstimatedWeightCell,
      },
      {
        id: PROJECT_COLUMN_ID,
        header: strings.PROJECT,
        accessorKey: 'projectName',
        enableEditing: false,
        filterVariant: 'multi-select',
        filterSelectOptions: uniqueProjectNames,
        filterFn: () => true,
      },
      {
        id: NOTES_COLUMN_ID,
        header: strings.NOTES,
        accessorKey: 'notes',
        enableEditing: false,
        filterVariant: 'text',
        filterFn: () => true,
      },
    ],
    [
      strings,
      DateCell,
      AccessionNumberCell,
      speciesOptions,
      PurposeCell,
      seedBankOptions,
      QuantityCell,
      destinationOptions,
      EstimatedCountCell,
      EstimatedWeightCell,
      purposeFilterOptions,
      uniqueProjectNames,
    ]
  );

  const searchArgs: SearchSeedWithdrawalsApiArgs = useMemo(() => {
    const filterValue = (columnId: string) => columnFilters.find((column) => column.id === columnId)?.value;

    const purposeFilterValue = filterValue('purpose');
    const selectedPurposes =
      purposeFilterValue && Array.isArray(purposeFilterValue)
        ? purposeFilterValue.filter((value): value is string => typeof value === 'string')
        : undefined;
    const purposes = selectedPurposes
      ?.map((selected) => resolveBuiltInPurpose(selected, SeedWithdrawalPurposes, purposeLabelToValue))
      .filter((purpose): purpose is SeedWithdrawalPurpose => purpose !== undefined);
    const customPurposeNames = selectedPurposes
      ?.map((selected) => {
        const customPurposeId = customPurposeIdFromFilterValue(selected);
        return customPurposeId === undefined
          ? undefined
          : customPurposes.find((customPurpose) => customPurpose.id === customPurposeId)?.name;
      })
      .filter((name): name is string => name !== undefined);

    const sortOrder =
      sorting.length > 0
        ? sorting.map((sortingOption): SearchSortOrderElement => ({
            field: sortingOption.id,
            direction: sortingOption.desc ? 'Descending' : 'Ascending',
          }))
        : DEFAULT_SORT_ORDER;

    return {
      organizationId: selectedOrganization?.id,
      searchTerm: debouncedSearchTerm,
      accessionNumber: filterValue('accessionNumber') as string | undefined,
      date: getDateFilterValue(filterValue('date')),
      purposes,
      customPurposes: customPurposeNames,
      speciesNames: filterValue('speciesName') as string[] | undefined,
      seedBankName: filterValue('seedBankName') as string | undefined,
      destinations: filterValue('destination') as string[] | undefined,
      projectNames: filterValue(PROJECT_COLUMN_ID) as string[] | undefined,
      notes: filterValue(NOTES_COLUMN_ID) as string | undefined,
      withdrawnByName: filterValue('withdrawnByName') as string | undefined,
      sortOrder,
    };
  }, [columnFilters, customPurposes, debouncedSearchTerm, purposeLabelToValue, selectedOrganization?.id, sorting]);

  useEffect(() => {
    if (searchArgs.organizationId && !purposeFilterUnresolved) {
      void countSeedWithdrawals(searchArgs, true);
    }
  }, [countSeedWithdrawals, purposeFilterUnresolved, searchArgs]);

  useEffect(() => {
    if (searchArgs.organizationId && !purposeFilterUnresolved) {
      void searchSeedWithdrawals(
        {
          ...searchArgs,
          limit: pagination.pageSize,
          offset: pagination.pageIndex * pagination.pageSize,
        },
        true
      );
    }
  }, [pagination.pageIndex, pagination.pageSize, purposeFilterUnresolved, searchArgs, searchSeedWithdrawals]);

  // Anything that narrows the results has to send the user back to the first page, or the next
  // query runs with an offset past the end of a now-shorter result set and the table renders an
  // empty page under a non-zero total.
  useEffect(() => {
    setPagination((prev) => (prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }));
  }, [columnFilters, debouncedSearchTerm]);

  const onExport = useCallback(async () => {
    if (!selectedOrganization || purposeFilterUnapplied) {
      return;
    }

    const isFiltered = !!(
      debouncedSearchTerm !== '' ||
      searchArgs.accessionNumber ||
      searchArgs.date?.minDate ||
      searchArgs.date?.maxDate ||
      searchArgs.destinations?.length ||
      searchArgs.notes ||
      searchArgs.projectNames?.length ||
      searchArgs.purposes?.length ||
      searchArgs.customPurposes?.length ||
      searchArgs.seedBankName ||
      searchArgs.speciesNames?.length ||
      searchArgs.withdrawnByName
    );

    // The search service may cap how many rows one request returns, so follow the cursor it hands
    // back until it stops coming rather than trusting a single request to hold the whole log.
    const allRows: SearchSeedWithdrawalPayload[] = [];
    let cursor: string | undefined;

    for (;;) {
      const page = await searchSeedWithdrawalsForExport({
        ...searchArgs,
        limit: EXPORT_PAGE_SIZE,
        cursor,
      }).unwrap();

      allRows.push(...page.results);

      if (!page.cursor || page.results.length === 0) {
        break;
      }
      cursor = page.cursor;
    }

    void exportSeedWithdrawals({ isFiltered, seedWithdrawals: allRows });
  }, [debouncedSearchTerm, purposeFilterUnapplied, searchArgs, searchSeedWithdrawalsForExport, selectedOrganization]);

  return (
    <EditableTable
      supportsV2
      key='seeds-withdrawals-table'
      clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
      columns={columns}
      data={rows}
      enableEditing={false}
      enableSorting={true}
      enableGlobalFilter={true}
      enableColumnFilters={true}
      enableFilterByColumnMenuItem
      enableColumnOrdering={true}
      storageKey={TABLE.storageKey}
      enablePagination={true}
      enableTopToolbar={true}
      enableBottomToolbar={true}
      initialSorting={sorting}
      enableColumnActions={true}
      enableHiding={true}
      enableColumnDragging={!isMobile}
      positionGlobalFilter={'right'}
      renderToolbarInternalActions={(context) => (
        <EditableTableToolbar
          {...context}
          showGlobalFilterButton={isMrtTable(context.table)}
          showColumnFiltersButton
          showColumnsButton
          showDensityButton
          showFullScreenButton
          leadingActions={
            <>
              <Tooltip title={strings.EXPORT}>
                <span>
                  <IconButton
                    aria-label={strings.EXPORT}
                    disabled={purposeFilterUnapplied}
                    onClick={() => void onExport()}
                  >
                    <Icon name='iconExport' size='medium' />
                  </IconButton>
                </span>
              </Tooltip>
              {!isMrtTable(context.table) && (
                <Box
                  component='fieldset'
                  disabled={showGlobalFilter && !!searchValue}
                  sx={{ display: 'contents', '& button:disabled': { color: 'action.disabled' } }}
                >
                  <EditableTableToggleGlobalFilterButtonV2 table={context.table} />
                </Box>
              )}
            </>
          }
        />
      )}
      renderTopToolbarCustomActions={({ table }) => (
        <CurrentView
          defaultSettings={defaultViewSettings}
          organizationId={selectedOrganization?.id}
          table={table}
          tableDefinition={TABLE}
        />
      )}
      muiTableBodyCellProps={({ row, column }) => ({ id: `row${row.index + 1}-${column.id}` })}
      tableOptions={{
        state: {
          pagination,
          sorting,
          columnFilters,
          columnVisibility,
          showColumnFilters,
          showGlobalFilter,
          globalFilter: searchValue,
          density,
          columnOrder,
        },
        onPaginationChange: setPagination,
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        onColumnVisibilityChange: setColumnVisibility,
        onShowColumnFiltersChange: setShowColumnFilters,
        onShowGlobalFilterChange: setShowGlobalFilter,
        onGlobalFilterChange: setSearchValue,
        onColumnOrderChange: setColumnOrder,
        onDensityChange,
        manualPagination: true,
        manualSorting: true,
        manualFiltering: true,
        rowCount: totalRowCount,
        enableColumnPinning: true,
        enableGrouping: false,
        muiTableBodyProps: {
          sx: {
            '& tr:nth-of-type(odd) > td': {
              backgroundColor: theme.palette.TwClrBaseGray025,
            },
          },
        },
        muiTablePaperProps: {
          elevation: 0,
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
        muiTableBodyRowProps: {
          sx: {
            '& td': {
              borderBottom: 'none',
            },
          },
        },
      }}
      sx={{ padding: 0 }}
    />
  );
}
