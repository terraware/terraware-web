import React, { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Checkbox, CircularProgress, IconButton, Tooltip, Typography, useTheme } from '@mui/material';
import {
  EditableTableCellContext,
  EditableTableColumn,
  EditableTableToolbarContext,
  Icon,
} from '@terraware/web-components';
import { isEqual } from 'lodash';
import { MRT_ColumnFiltersState, MRT_Row, MRT_RowSelectionState } from 'material-react-table';

import Card from 'src/components/common/Card';
import CurrentView from 'src/components/common/CurrentView';
import EditableTable, { EditableTableToolbar } from 'src/components/common/EditableTable';
import Link from 'src/components/common/Link';
import TextTruncated from 'src/components/common/TextTruncated';
import Button from 'src/components/common/button/Button';
import { mobileTopToolbarSx } from 'src/components/common/table/mobileTopToolbarSx';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import useTableState from 'src/hooks/useTableState';
import { useLocalization, useOrganization, useUser } from 'src/providers/hooks';
import WithdrawSeedsModal from 'src/scenes/AccessionsRouter/withdraw/WithdrawSeedsModal';
import strings from 'src/strings';
import {
  ACCESSION_2_STATES,
  accessionState,
  isAccessionState,
  isWithdrawableAccessionState,
  stateName,
} from 'src/types/Accession';
import { Project } from 'src/types/Project';
import { SearchResponseElementWithId } from 'src/types/Search';
import { TABLES } from 'src/types/Tables';
import { makeCsv } from 'src/utils/csv';
import { getDateTimeDisplayValue } from 'src/utils/dateFormatter';
import { getAllSeedBanks } from 'src/utils/organization';
import { normalizeDateFilterBounds, removeEmptyRangeFilters } from 'src/utils/tableColumnFilters';
import { exactMultiSelectFilterFn, makeDateRangeFilterFn } from 'src/utils/tableFilters';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useQuery from 'src/utils/useQuery';
import useStateLocation, { getLocation } from 'src/utils/useStateLocation';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';

const TABLE = TABLES.accessions;

const normalizeDateBounds = normalizeDateFilterBounds('collectedTime', 'receivedDate');
const removeEmptyRanges = removeEmptyRangeFilters(
  'ageMonths',
  'ageYears',
  'totalWithdrawnCount',
  'totalWithdrawnWeightMilligrams',
  'totalWithdrawnWeightGrams',
  'totalWithdrawnWeightKilograms',
  'totalWithdrawnWeightOunces',
  'totalWithdrawnWeightPounds',
  'totalViabilityPercent',
  'estimatedWeightMilligrams',
  'estimatedWeightGrams',
  'estimatedWeightKilograms',
  'estimatedWeightOunces',
  'estimatedWeightPounds',
  'estimatedCount'
);
const normalizeColumnFilters = (filters: MRT_ColumnFiltersState) => {
  const normalized = removeEmptyRanges(normalizeDateBounds(filters));
  return isEqual(normalized, filters) ? filters : normalized;
};

const DEFAULT_VISIBLE_COLUMNS = [
  'accessionNumber',
  'speciesName',
  'project_name',
  'state',
  'collectionSiteName',
  'collectedTime',
  'ageMonths',
  'estimatedWeightGrams',
  'estimatedCount',
];

const DEFAULT_COLUMN_ORDER = [
  'accessionNumber',
  'speciesName',
  'project_name',
  'state',
  'collectionSiteName',
  'collectedTime',
  'receivedDate',
  'ageMonths',
  'estimatedWeightGrams',
  'estimatedCount',
  'facility_name',
  'subLocation_name',
  'species_commonName',
  'species_familyName',
  'collectionSiteLandowner',
  'collectionSiteNotes',
  'ageYears',
  'totalWithdrawnCount',
  'totalWithdrawnWeightMilligrams',
  'totalWithdrawnWeightGrams',
  'totalWithdrawnWeightKilograms',
  'totalWithdrawnWeightOunces',
  'totalWithdrawnWeightPounds',
  'totalViabilityPercent',
  'estimatedWeightMilligrams',
  'estimatedWeightKilograms',
  'estimatedWeightOunces',
  'estimatedWeightPounds',
  'geolocations',
  'collectors',
  'plantId',
];

const DEFAULT_COLUMN_VISIBILITY = Object.fromEntries(
  DEFAULT_COLUMN_ORDER.filter((col) => !DEFAULT_VISIBLE_COLUMNS.includes(col)).map((col) => [col, false])
);

type AccessionsTableProps = {
  searchResults: SearchResponseElementWithId[] | null | undefined;
  isFetching?: boolean;
  projects?: Project[];
  reloadData?: () => void;
};

const speciesKey = (row: SearchResponseElementWithId): string =>
  row.species_id !== undefined && row.species_id !== null
    ? `id:${String(row.species_id)}`
    : `name:${String(row.speciesName ?? '')}`;

const hasWithdrawableQuantity = (row: SearchResponseElementWithId): boolean =>
  Number(row['remainingQuantity(raw)']) > 0;

const isWithdrawable = (row: SearchResponseElementWithId): boolean =>
  isWithdrawableAccessionState(accessionState(row)) && hasWithdrawableQuantity(row);

const unavailableTooltip = (row: SearchResponseElementWithId): string => {
  if (accessionState(row) === 'Awaiting Check-In') {
    return strings.WITHDRAW_ACCESSION_AWAITING_CHECK_IN;
  }
  if (accessionState(row) === 'Used Up') {
    return strings.WITHDRAW_ACCESSION_USED_UP;
  }
  if (!hasWithdrawableQuantity(row)) {
    return strings.WITHDRAW_ACCESSION_NO_QUANTITY;
  }
  return strings.WITHDRAW_ACCESSION_NOT_AVAILABLE;
};

export default function AccessionsTable({
  searchResults,
  isFetching = false,
  projects,
  reloadData,
}: AccessionsTableProps): JSX.Element {
  const { activeLocale } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { user, isAllowed } = useUser();
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  // Contributors cannot edit accessions, so they must not reach the withdrawal flow (its mutation
  // would be rejected). Gate the selection/withdraw entry point on the same permission the
  // Accession Details withdraw button uses.
  const canWithdraw = isAllowed('EDIT_ACCESSION', { organization: selectedOrganization });

  const [rowSelection, setRowSelection] = useState<MRT_RowSelectionState>({});
  const [withdrawAccessionIds, setWithdrawAccessionIds] = useState<number[]>();

  const selectedRows = useMemo(
    () =>
      Object.keys(rowSelection)
        .map((id) => (searchResults ?? []).find((row) => String(row.id) === id))
        .filter((row): row is SearchResponseElementWithId => row !== undefined),
    [rowSelection, searchResults]
  );

  const isSelectionBulkWithdrawable = useMemo(
    () =>
      selectedRows.length >= 1 &&
      new Set(selectedRows.map(speciesKey)).size === 1 &&
      selectedRows.every(isWithdrawable),
    [selectedRows]
  );

  // The species of the current selection; once a row is picked, other species can't be added.
  const selectionSpeciesKey = selectedRows.length > 0 ? speciesKey(selectedRows[0]) : undefined;

  // Whether every selected row shares one species. Drives the info banner and is kept separate from
  // isSelectionBulkWithdrawable, which additionally requires a withdrawable state for the button.
  const oneSpeciesSelected = useMemo(
    () => selectedRows.length > 0 && new Set(selectedRows.map(speciesKey)).size === 1,
    [selectedRows]
  );

  const withdrawTooltip = isSelectionBulkWithdrawable ? undefined : strings.WITHDRAW_SAME_SPECIES_ONLY;

  const canSelectRow = useCallback(
    ({ original }: { original: SearchResponseElementWithId }) =>
      isWithdrawable(original) && (selectionSpeciesKey === undefined || speciesKey(original) === selectionSpeciesKey),
    [selectionSpeciesKey]
  );

  const renderRowSelectionCheckbox = useCallback(
    ({ row, checkbox }: { row: SearchResponseElementWithId; checkbox: React.ReactNode }) => {
      if (canSelectRow({ original: row })) {
        return checkbox;
      }
      const tooltip = isWithdrawable(row) ? strings.BULK_WITHDRAW_ONE_SPECIES_TOOLTIP : unavailableTooltip(row);
      return (
        <Tooltip title={tooltip}>
          <span>{checkbox}</span>
        </Tooltip>
      );
    },
    [canSelectRow]
  );

  const SelectRowCheckboxCell = useCallback(
    ({ row }: { row: MRT_Row<SearchResponseElementWithId> }) =>
      renderRowSelectionCheckbox({
        row: row.original,
        checkbox: (
          <Checkbox
            size='small'
            checked={row.getIsSelected()}
            disabled={!canSelectRow(row)}
            onChange={row.getToggleSelectedHandler()}
            inputProps={{ 'aria-label': 'Toggle select row' }}
          />
        ),
      }),
    [canSelectRow, renderRowSelectionCheckbox]
  );

  const bulkWithdrawSelectedRows = useCallback(() => {
    const ids = selectedRows.map((row) => Number(row.id));
    if (ids.length > 0) {
      setWithdrawAccessionIds(ids);
    }
  }, [selectedRows]);

  const onWithdrawn = useCallback(() => {
    setRowSelection({});
    reloadData?.();
  }, [reloadData]);
  const locationTimeZone = useLocationTimeZone();
  const facilityNameToTz = useMemo(
    () =>
      Object.fromEntries(
        (selectedOrganization ? getAllSeedBanks(selectedOrganization) : []).map((sb) => [
          sb.name,
          locationTimeZone.get(sb).id,
        ])
      ),
    [selectedOrganization, locationTimeZone]
  );
  const navigate = useSyncNavigate();
  const query = useQuery();
  const location = useStateLocation();
  const numberFormatter = useNumberFormatter();

  const {
    autoResetPageIndex,
    isLoadingPage,
    columnFilters,
    columnOrder,
    columnVisibility,
    defaultViewSettings,
    density,
    onDensityChange,
    onPaginationChange,
    pagination,
    setColumnFilters,
    setColumnOrder,
    setColumnVisibility,
    setShowColumnFilters,
    setShowGlobalFilter,
    setSorting,
    showColumnFilters,
    showGlobalFilter,
    sorting,
  } = useTableState(TABLE, {
    defaultColumnOrder: DEFAULT_COLUMN_ORDER,
    defaultColumnVisibility: DEFAULT_COLUMN_VISIBILITY,
    defaultSorting: [{ id: 'accessionNumber', desc: false }],
    persistedMultiSelectColumnIds: ['facility_name', 'project_name', 'state', 'subLocation_name', 'speciesName'],
    persistFilters: true,
    normalizeColumnFilters,
    persistSorting: true,
    persistPageIndex: { isLoading: isFetching || !searchResults },
  });

  useEffect(() => {
    const facilityId = query.get('facilityId');
    const subLocationName = query.get('subLocationName');
    const filterState = query.get('accessions_filter_state');
    const speciesId = query.get('speciesId');

    if (!facilityId && !subLocationName && !filterState && !speciesId) {
      return;
    }

    let resolvedSpeciesName: string | undefined;
    if (speciesId) {
      if (!searchResults) {
        return;
      }
      const match = searchResults.find((r) => String(r.species_id) === speciesId);
      resolvedSpeciesName = match?.speciesName as string | undefined;
    }

    const urlFilters: MRT_ColumnFiltersState = [];

    if (subLocationName) {
      urlFilters.push({ id: 'subLocation_name', value: [subLocationName] });
      query.delete('subLocationName');
    }

    if (facilityId && selectedOrganization) {
      const seedBanks = getAllSeedBanks(selectedOrganization);
      const facility = seedBanks.find((sb) => sb?.id === parseInt(facilityId, 10));
      if (facility) {
        urlFilters.push({ id: 'facility_name', value: [facility.name] });
      }
      query.delete('facilityId');
    }

    if (filterState) {
      urlFilters.push({ id: 'state', value: [filterState] });
      query.delete('accessions_filter_state');
    }

    if (speciesId && resolvedSpeciesName) {
      urlFilters.push({ id: 'speciesName', value: [resolvedSpeciesName] });
      query.delete('speciesId');
    }

    if (urlFilters.length > 0) {
      setColumnFilters((prev) => {
        // If coming from dashboard leave only the state filter.
        if (filterState) {
          return urlFilters;
        }
        const newIds = new Set(urlFilters.map((f) => f.id));
        return [...prev.filter((f) => !newIds.has(f.id)), ...urlFilters];
      });
      setShowColumnFilters(true);
      navigate(getLocation(location.pathname, location, query.toString()), { replace: true });
    }
  }, [location, navigate, query, searchResults, selectedOrganization, setColumnFilters, setShowColumnFilters]);

  useEffect(() => {
    setColumnFilters((prev) => {
      const stateFilter = prev.find((filter) => filter.id === 'state');
      if (!Array.isArray(stateFilter?.value)) {
        return prev;
      }
      const knownStates = (stateFilter.value as unknown[]).filter(isAccessionState);
      if (knownStates.length === stateFilter.value.length) {
        return prev;
      }
      return prev.map((filter) => (filter.id === 'state' ? { ...filter, value: knownStates } : filter));
    });
  }, [columnFilters, setColumnFilters]);

  const stateFilterOptions = useMemo(
    () =>
      (activeLocale
        ? ACCESSION_2_STATES.map((state) => ({ label: stateName(state), value: state }))
        : []) as unknown as string[],
    [activeLocale]
  );

  const uniqueFacilityNames = useMemo(
    () => Array.from(new Set(searchResults?.map((r) => r.facility_name as string).filter(Boolean))).sort(),
    [searchResults]
  );

  const uniqueSubLocationNames = useMemo(
    () => Array.from(new Set(searchResults?.map((r) => r.subLocation_name as string).filter(Boolean))).sort(),
    [searchResults]
  );

  const uniqueSpeciesNames = useMemo(
    () => Array.from(new Set(searchResults?.map((r) => r.speciesName as string).filter(Boolean))).sort(),
    [searchResults]
  );

  const uniqueProjectNames = useMemo(
    () =>
      (projects || [])
        .map((p: Project) => p.name)
        .filter((name): name is string => !!name)
        .sort(),
    [projects]
  );

  const AccessionNumberCell = useCallback(
    ({ cell, row: { original: row } }: EditableTableCellContext<SearchResponseElementWithId>) => {
      const value = cell.getValue() as string;
      return (
        <Link fontSize='16px' to={APP_PATHS.ACCESSIONS2_ITEM.replace(':accessionId', String(row.id))}>
          {value}
        </Link>
      );
    },
    []
  );

  const ViabilityCell = useCallback(
    ({ cell }: EditableTableCellContext<SearchResponseElementWithId>) => {
      const value = cell.getValue() as number | undefined | null;
      return value !== undefined && value !== null ? <span>{`${numberFormatter.format(value)}%`}</span> : null;
    },
    [numberFormatter]
  );

  const NumericCell = useCallback(
    ({ cell }: EditableTableCellContext<SearchResponseElementWithId>) => {
      const value = cell.getValue() as number | undefined | null;
      return value !== undefined && value !== null ? <span>{numberFormatter.format(value)}</span> : null;
    },
    [numberFormatter]
  );

  const GeolocationCell = useCallback(({ cell }: EditableTableCellContext<SearchResponseElementWithId>) => {
    const value = cell.getValue() as string;
    const list = value ? value.split(', ') : [];
    return list.length > 0 ? (
      <TextTruncated
        fontSize={16}
        stringList={list}
        listSeparator={strings.LIST_SEPARATOR_SECONDARY}
        moreText={strings.TRUNCATED_TEXT_MORE_LINK}
      />
    ) : null;
  }, []);

  const CollectorsCell = useCallback(({ cell }: EditableTableCellContext<SearchResponseElementWithId>) => {
    const value = cell.getValue() as string;
    const list = value ? value.split(', ') : [];
    return list.length > 0 ? (
      <TextTruncated
        fontSize={16}
        stringList={list}
        listSeparator={strings.LIST_SEPARATOR}
        moreText={strings.TRUNCATED_TEXT_MORE_LINK}
      />
    ) : null;
  }, []);

  const editableColumns = useMemo<EditableTableColumn<SearchResponseElementWithId>[]>(() => {
    if (!activeLocale) {
      return [];
    }

    return [
      {
        id: 'accessionNumber',
        header: strings.ACCESSION,
        accessorKey: 'accessionNumber',
        filterVariant: 'text',
        Cell: AccessionNumberCell,
      },
      {
        id: 'state',
        header: strings.STATUS,
        accessorKey: 'state',
        filterVariant: 'multi-select',
        filterSelectOptions: stateFilterOptions,
        filterFn: (row: SearchResponseElementWithId, _columnId: string, filterValue: string[]) => {
          if (!filterValue.length) {
            return true;
          }
          const original = (row as unknown as Partial<MRT_Row<SearchResponseElementWithId>>).original ?? row;
          return filterValue.includes(accessionState(original) ?? '');
        },
      },
      {
        id: 'facility_name',
        header: strings.SEED_BANKS,
        accessorKey: 'facility_name',
        filterVariant: 'multi-select',
        filterSelectOptions: uniqueFacilityNames,
      },
      {
        id: 'subLocation_name',
        header: strings.SUB_LOCATION,
        accessorKey: 'subLocation_name',
        filterVariant: 'multi-select',
        filterSelectOptions: uniqueSubLocationNames,
      },
      {
        id: 'speciesName',
        header: strings.SPECIES,
        accessorKey: 'speciesName',
        filterVariant: 'multi-select',
        filterSelectOptions: uniqueSpeciesNames,
        filterFn: exactMultiSelectFilterFn,
      },
      {
        id: 'project_name',
        header: strings.PROJECT,
        accessorKey: 'project_name',
        filterVariant: 'multi-select',
        filterSelectOptions: uniqueProjectNames,
      },
      {
        id: 'species_commonName',
        header: strings.COMMON_NAME,
        accessorKey: 'species_commonName',
        filterVariant: 'text',
      },
      {
        id: 'species_familyName',
        header: strings.FAMILY,
        accessorKey: 'species_familyName',
        filterVariant: 'text',
      },
      {
        id: 'collectedTime',
        header: strings.COLLECTION_TIME,
        accessorFn: (row) => {
          const dateTimeStr = (row as Record<string, unknown>).collectedTime as string | null;
          if (!dateTimeStr) {
            return null;
          }
          const facilityName = (row as Record<string, unknown>).facility_name as string | undefined;
          const tz = facilityName ? facilityNameToTz[facilityName] : undefined;
          return getDateTimeDisplayValue(new Date(dateTimeStr).getTime(), tz, activeLocale);
        },
        filterVariant: 'date-range',
        filterFn: makeDateRangeFilterFn<SearchResponseElementWithId>('collectedTime'),
        Cell: ({ row: { original } }: EditableTableCellContext<SearchResponseElementWithId>) => {
          const dateTimeStr = (original as Record<string, unknown>).collectedTime as string | null;
          const facilityName = (original as Record<string, unknown>).facility_name as string | undefined;
          const tz = facilityName ? facilityNameToTz[facilityName] : undefined;
          return dateTimeStr ? (
            <span>{getDateTimeDisplayValue(new Date(dateTimeStr).getTime(), tz, activeLocale)}</span>
          ) : null;
        },
      },
      {
        id: 'receivedDate',
        header: strings.RECEIVED_DATE,
        accessorFn: (row) => {
          const dateStr = (row as Record<string, unknown>).receivedDate as string | null;
          if (!dateStr) {
            return null;
          }
          const [y, m, d] = dateStr.split('-').map(Number);
          return new Date(y, m - 1, d);
        },
        filterVariant: 'date-range',
        filterFn: makeDateRangeFilterFn<SearchResponseElementWithId>('receivedDate'),
        Cell: ({ row: { original } }: EditableTableCellContext<SearchResponseElementWithId>) => {
          const dateStr = (original as Record<string, unknown>).receivedDate as string | null;
          return dateStr ? <span>{dateStr}</span> : null;
        },
      },
      {
        id: 'collectionSiteName',
        header: strings.COLLECTING_SITE,
        accessorKey: 'collectionSiteName',
        filterVariant: 'text',
      },
      {
        id: 'collectionSiteLandowner',
        header: strings.LANDOWNER,
        accessorKey: 'collectionSiteLandowner',
        filterVariant: 'text',
      },
      {
        id: 'collectionSiteNotes',
        header: strings.NOTES,
        accessorKey: 'collectionSiteNotes',
        filterVariant: 'text',
      },
      {
        id: 'ageMonths',
        header: strings.AGE_MONTHS,
        accessorFn: (row) => row['ageMonths(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'ageYears',
        header: strings.AGE_YEARS,
        accessorFn: (row) => row['ageYears(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'totalWithdrawnCount',
        header: strings.TOTAL_WITHDRAWN_COUNT,
        accessorFn: (row) => row['totalWithdrawnCount(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'totalWithdrawnWeightMilligrams',
        header: strings.TOTAL_WITHDRAWN_WEIGHT_MILLIGRAMS,
        accessorFn: (row) => row['totalWithdrawnWeightMilligrams(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'totalWithdrawnWeightGrams',
        header: strings.TOTAL_WITHDRAWN_WEIGHT_GRAMS,
        accessorFn: (row) => row['totalWithdrawnWeightGrams(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'totalWithdrawnWeightKilograms',
        header: strings.TOTAL_WITHDRAWN_WEIGHT_KILOGRAMS,
        accessorFn: (row) => row['totalWithdrawnWeightKilograms(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'totalWithdrawnWeightOunces',
        header: strings.TOTAL_WITHDRAWN_WEIGHT_OUNCES,
        accessorFn: (row) => row['totalWithdrawnWeightOunces(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'totalWithdrawnWeightPounds',
        header: strings.TOTAL_WITHDRAWN_WEIGHT_POUNDS,
        accessorFn: (row) => row['totalWithdrawnWeightPounds(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'totalViabilityPercent',
        header: strings.VIABILITY,
        accessorFn: (row) => row['totalViabilityPercent(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: ViabilityCell,
      },
      {
        id: 'estimatedWeightMilligrams',
        header: strings.WEIGHT_MILLIGRAMS,
        accessorFn: (row) => row['estimatedWeightMilligrams(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'estimatedWeightGrams',
        header: strings.WEIGHT_GRAMS,
        accessorFn: (row) => row['estimatedWeightGrams(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'estimatedWeightKilograms',
        header: strings.WEIGHT_KILOGRAMS,
        accessorFn: (row) => row['estimatedWeightKilograms(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'estimatedWeightOunces',
        header: strings.WEIGHT_OUNCES,
        accessorFn: (row) => row['estimatedWeightOunces(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'estimatedWeightPounds',
        header: strings.WEIGHT_POUNDS,
        accessorFn: (row) => row['estimatedWeightPounds(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'estimatedCount',
        header: strings.COUNT,
        accessorFn: (row) => row['estimatedCount(raw)'] as number | undefined,
        filterVariant: 'range',
        Cell: NumericCell,
      },
      {
        id: 'geolocations',
        header: strings.LATITUDE_LONGITUDE,
        accessorFn: (row) => {
          const geolocations = (row.geolocations || []) as any[];
          return geolocations.map((gl) => gl.coordinates as string).join(', ');
        },
        filterVariant: 'text',
        Cell: GeolocationCell,
      },
      {
        id: 'collectors',
        header: strings.COLLECTORS_COLUMN,
        accessorFn: (row) => {
          const collectors = (row.collectors || []) as { name?: string; position?: string }[];
          return collectors
            .slice()
            .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0))
            .map((collector) => collector.name)
            .filter(Boolean)
            .join(', ');
        },
        filterVariant: 'text',
        Cell: CollectorsCell,
      },
      {
        id: 'plantId',
        header: strings.PLANT_ID,
        accessorKey: 'plantId',
        filterVariant: 'text',
      },
    ];
  }, [
    activeLocale,
    facilityNameToTz,
    stateFilterOptions,
    uniqueFacilityNames,
    uniqueSubLocationNames,
    uniqueSpeciesNames,
    uniqueProjectNames,
    AccessionNumberCell,
    ViabilityCell,
    NumericCell,
    GeolocationCell,
    CollectorsCell,
  ]);

  const downloadReportHandler = useCallback(
    (table: EditableTableToolbarContext<SearchResponseElementWithId>['table']) => {
      const filteredRows = table.getSortedRowModel().rows;
      const visibleColumns = table
        .getVisibleLeafColumns()
        .filter((col) => !col.id.startsWith('mrt-') && typeof col.columnDef.header === 'string');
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
      link.setAttribute('download', `${strings.ACCESSIONS_BY_ACCESSION_FILENAME}.csv`);
      link.click();
      URL.revokeObjectURL(url);
    },
    []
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
        supportsV2
        clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
        columns={editableColumns}
        data={searchResults}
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
            organizationId={selectedOrganization?.id}
            table={table}
            tableDefinition={TABLE}
          />
        )}
        muiTableBodyCellProps={({ row, column, table }) => {
          const visualIndex = table.getSortedRowModel().rows.findIndex((r) => r.id === row.id);
          return { id: `row${visualIndex + 1}-${column.id}` };
        }}
        tableOptions={{
          enableGlobalFilterRankedResults: false,
          autoResetPageIndex,
          defaultColumn: {
            enableEditing: false,
            filterVariant: 'text',
            sortUndefined: 'last',
          },
          state: {
            isLoading: isLoadingPage,
            sorting,
            columnOrder,
            columnVisibility,
            density,
            columnFilters,
            pagination,
            showColumnFilters,
            showGlobalFilter,
            ...(canWithdraw ? { rowSelection } : {}),
          },
          onSortingChange: setSorting,
          onPaginationChange,
          onColumnOrderChange: setColumnOrder,
          onColumnVisibilityChange: setColumnVisibility,
          onColumnFiltersChange: setColumnFilters,
          onShowColumnFiltersChange: setShowColumnFilters,
          onShowGlobalFilterChange: setShowGlobalFilter,
          onDensityChange,
          enableColumnPinning: true,
          getRowId: (row) => String(row.id),
          ...(canWithdraw
            ? {
                enableRowSelection: canSelectRow,
                displayColumnDefOptions: { 'mrt-row-select': { Cell: SelectRowCheckboxCell } },
                onRowSelectionChange: setRowSelection,
                renderToolbarAlertBannerContent: ({ selectedAlert }: { selectedAlert: React.ReactNode }) => (
                  <Box display='flex' flexDirection='column' width='100%'>
                    <Box
                      display='flex'
                      gap={1}
                      alignItems='center'
                      justifyContent='space-between'
                      width='100%'
                      padding={theme.spacing(1, 3)}
                    >
                      {selectedAlert}
                      <Tooltip title={withdrawTooltip || ''}>
                        <span>
                          <Button
                            type='productive'
                            onClick={bulkWithdrawSelectedRows}
                            disabled={!isSelectionBulkWithdrawable}
                            label={strings.WITHDRAW}
                            priority='secondary'
                          />
                        </span>
                      </Tooltip>
                    </Box>
                    {oneSpeciesSelected && (
                      <Box
                        display='flex'
                        alignItems='center'
                        gap={1}
                        sx={{ backgroundColor: theme.palette.TwClrBgSuccessTertiary, padding: theme.spacing(1.5, 3) }}
                      >
                        <Icon name='info' size='medium' fillColor={theme.palette.TwClrIcnSuccess} />
                        <Typography fontSize='14px' color={theme.palette.TwClrTxtSuccess}>
                          {strings
                            .formatString(
                              strings.BULK_WITHDRAW_SPECIES_BANNER,
                              String(selectedRows[0].speciesName ?? '')
                            )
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
        }}
        sx={{ padding: 0 }}
      />
    </Card>
  );
}
