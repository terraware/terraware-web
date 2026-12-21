import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Grid, IconButton, Tooltip, Typography, useTheme } from '@mui/material';
import {
  Button,
  EditableTableCellContext,
  EditableTableColumn,
  EditableTableRowSelectionState,
  EditableTableToolbarContext,
  Icon,
  TableColumnType,
  isDataColumnId,
} from '@terraware/web-components';

import ProjectAssignModal from 'src/components/ProjectAssignModal';
import CurrentView from 'src/components/common/CurrentView';
import EditableTable, { EditableTableToolbar } from 'src/components/common/EditableTable';
import Link from 'src/components/common/Link';
import { mobileTopToolbarSx } from 'src/components/common/table/mobileTopToolbarSx';
import { APP_PATHS } from 'src/constants';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useProjects } from 'src/hooks/useProjects';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import useTableState from 'src/hooks/useTableState';
import { useLocalization, useOrganization } from 'src/providers';
import { useDeleteBatchMutation } from 'src/queries/generated/nurseryBatches';
import { useListBatchesForNurseryQuery, useListBatchesForSpeciesQuery } from 'src/queries/search/batches';
import { isBatchEmpty } from 'src/scenes/InventoryRouter/FilterUtils';
import { InventoryFiltersUnion } from 'src/scenes/InventoryRouter/InventoryFilter';
import { FieldNodePayload, SearchResponseElement } from 'src/types/Search';
import { TABLES, TableDefinition } from 'src/types/Tables';
import { downloadCsv } from 'src/utils/csv';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useForm from 'src/utils/useForm';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useSnackbar from 'src/utils/useSnackbar';

import BatchWithdrawModal from '../BatchWithdrawModal';
import { OriginPage } from '../InventoryBatchView';
import BatchDetailsModal from './BatchDetailsModal';
import ChangeQuantityModal from './ChangeQuantityModal';
import DeleteBatchesModal from './DeleteBatchesModal';
import QuantitiesMenu from './QuantitiesMenu';

export interface InventorySeedlingsTableProps {
  speciesId?: number;
  facilityId?: number;
  openBatchNumber: string | null;
  onUpdateOpenBatch: (batchNum: string | null) => void;
  origin: Extract<OriginPage, 'Nursery' | 'Species'>;
  columns: TableColumnType[] | (() => TableColumnType[]);
  isSelectionBulkWithdrawable: (selectedRows: SearchResponseElement[]) => boolean;
}

const TABLES_BY_ORIGIN: Record<InventorySeedlingsTableProps['origin'], TableDefinition> = {
  Nursery: TABLES.inventoryBatchesForNursery,
  Species: TABLES.inventoryBatchesForSpecies,
};

export default function InventorySeedlingsTable(props: InventorySeedlingsTableProps): JSX.Element {
  const { openBatchNumber, onUpdateOpenBatch, origin, columns, isSelectionBulkWithdrawable } = props;
  // Origin ID is either the facility ID or the species ID
  const originId: number | undefined = props.facilityId || props.speciesId;

  const { activeLocale, strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { findSpeciesById, isLoading: speciesLoading } = useOrganizationSpecies();
  const { availableProjects: projects } = useProjects();
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();
  const snackbar = useSnackbar();
  const navigate = useSyncNavigate();
  const numberFormatter = useNumberFormatter();
  const [deleteBatch] = useDeleteBatchMutation();
  const tableDefinition = TABLES_BY_ORIGIN[origin];

  const [filters, setFilters] = useForm<InventoryFiltersUnion>({});
  const [rowSelection, setRowSelection] = useState<EditableTableRowSelectionState>({});
  const [openDeleteModal, setOpenDeleteModal] = useState<boolean>(false);
  const [openProjectAssignModal, setOpenProjectAssignModal] = useState<boolean>(false);
  const [openNewBatchModal, setOpenNewBatchModal] = useState<boolean>(false);
  const [modalValues, setModalValues] = useState<{ type: string; openChangeQuantityModal: boolean; batch?: any }>({
    type: 'germinating',
    openChangeQuantityModal: false,
  });

  const filterEmptyBatches = useCallback(
    (unfiltered: SearchResponseElement[]) => {
      const showEmptyBatches = (filters.showEmptyBatches || [])[0] === 'true';
      return unfiltered.filter((batch: SearchResponseElement) => (showEmptyBatches ? true : !isBatchEmpty(batch)));
    },
    [filters.showEmptyBatches]
  );

  const getNonSpeciesSearchFields = useCallback(() => {
    const fields: FieldNodePayload[] = [];

    if (filters.facilityIds && filters.facilityIds.length > 0) {
      fields.push({
        operation: 'field',
        field: 'facility_id',
        type: 'Exact',
        values: filters.facilityIds.map((id) => id.toString()),
      });
    }

    if (filters.projectIds && filters.projectIds.length > 0) {
      fields.push({
        operation: 'field',
        field: 'project_id',
        type: 'Exact',
        values: filters.projectIds.map((id) => (id === null ? id : id.toString())),
      });
    }

    return fields;
  }, [filters.facilityIds, filters.projectIds]);

  const getSearchFields = useCallback(() => {
    const fields: FieldNodePayload[] = getNonSpeciesSearchFields();

    if (filters.speciesIds && filters.speciesIds.length > 0) {
      fields.push({
        operation: 'field',
        field: 'species_id',
        type: 'Exact',
        values: filters.speciesIds.map((id) => id.toString()),
      });
    }

    return fields;
  }, [getNonSpeciesSearchFields, filters.speciesIds]);

  const searchFields = useMemo(() => getSearchFields(), [getSearchFields]);
  const isNurseryOrigin = origin === 'Nursery';
  const skipSearch = !originId || isNaN(originId) || !selectedOrganization || !activeLocale;

  const { currentData: nurseryBatchResults, isFetching: nurseryBatchesLoading } = useListBatchesForNurseryQuery(
    { organizationId: selectedOrganization?.id ?? -1, nurseryId: originId ?? -1, searchFields },
    { skip: skipSearch || !isNurseryOrigin }
  );

  const { currentData: speciesBatchResults, isFetching: speciesBatchesLoading } = useListBatchesForSpeciesQuery(
    { organizationId: selectedOrganization?.id ?? -1, speciesId: originId ?? -1, searchFields },
    { skip: skipSearch || isNurseryOrigin }
  );

  // Resolve species names from the org species list so they stay fresh even if the search
  // response carries a stale (or, eventually, absent) embedded name.
  const withOrgSpecies = useCallback(
    (batch: SearchResponseElement): SearchResponseElement => {
      const orgSpecies = findSpeciesById(Number(batch.species_id));
      return orgSpecies
        ? {
            ...batch,
            species_scientificName: orgSpecies.scientificName,
            species_commonName: orgSpecies.commonName ?? batch.species_commonName,
          }
        : batch;
    },
    [findSpeciesById]
  );

  // The origin is not a column of the search results, so it is folded back into each row
  const batches = useMemo(
    (): SearchResponseElement[] =>
      isNurseryOrigin
        ? (nurseryBatchResults ?? []).map((batch) => ({ ...withOrgSpecies(batch), facilityId: originId }))
        : (speciesBatchResults ?? []).map((batch) => ({
            ...withOrgSpecies(batch),
            facilityId: batch.facility_id,
            species_id: originId,
          })),
    [isNurseryOrigin, nurseryBatchResults, originId, speciesBatchResults, withOrgSpecies]
  );

  useEffect(() => {
    if (
      (origin === 'Species' || origin === 'Nursery') &&
      batches.length > 0 &&
      batches.filter((batch: SearchResponseElement) => !isBatchEmpty(batch)).length === 0
    ) {
      setFilters({ showEmptyBatches: ['true'] });
    }
  }, [batches, origin, setFilters]);

  useEffect(() => {
    const batch = batches.find((b) => b.batchNumber === openBatchNumber);
    if (batch) {
      const batchId = batch.id as number | string;
      if (origin === 'Nursery') {
        navigate({
          pathname: APP_PATHS.INVENTORY_BATCH_FOR_NURSERY.replace(':nurseryId', `${originId}`).replace(
            ':batchId',
            `${batchId}`
          ),
        });
      } else {
        navigate({
          pathname: APP_PATHS.INVENTORY_BATCH_FOR_SPECIES.replace(':speciesId', `${originId}`).replace(
            ':batchId',
            `${batchId}`
          ),
        });
      }
    }
  }, [batches, navigate, openBatchNumber, origin, originId]);

  const filteredBatches = useMemo(() => filterEmptyBatches(batches), [batches, filterEmptyBatches]);

  const selectedRows = useMemo(
    () =>
      Object.keys(rowSelection)
        .map((id) => filteredBatches.find((batch) => String(batch.id) === id))
        .filter((row): row is SearchResponseElement => row !== undefined),
    [rowSelection, filteredBatches]
  );

  const addBatch = () => {
    setOpenNewBatchModal(true);
  };

  const deleteSelectedBatches = useCallback(() => {
    const promises = selectedRows.map((r) => deleteBatch(r.id as number).unwrap());
    void Promise.allSettled(promises).then((results) => {
      if (results.some((result) => result.status === 'rejected')) {
        snackbar.toastError();
      }
      setOpenDeleteModal(false);
    });
  }, [deleteBatch, selectedRows, snackbar]);

  const [withdrawModalBatchIds, setWithdrawModalBatchIds] = useState<number[] | undefined>(undefined);

  const bulkWithdrawSelectedRows = useCallback(() => {
    const ids = selectedRows.map((row) => Number(row.id));
    if (ids.length === 0) {
      return;
    }
    setWithdrawModalBatchIds(ids);
    return;
  }, [selectedRows]);

  const totalSelectedQuantity = useMemo<number>(
    () =>
      selectedRows.reduce(
        (total, row) => total + Number(row['totalQuantity(raw)']) + Number(row['germinatingQuantity(raw)']),
        0
      ),
    [selectedRows]
  );

  const withdrawTooltip = useMemo<string | undefined>(() => {
    if (!isSelectionBulkWithdrawable(selectedRows)) {
      return strings.WITHDRAW_SINGLE_NURSERY;
    } else if (totalSelectedQuantity === 0) {
      return strings.NO_WITHDRAWABLE_QUANTITIES_FOUND;
    }
    return undefined;
  }, [isSelectionBulkWithdrawable, selectedRows, strings, totalSelectedQuantity]);

  const handleExport = useCallback(
    (table: EditableTableToolbarContext<SearchResponseElement>['table']) => {
      const visibleColumns = table
        .getVisibleLeafColumns()
        .filter((col) => isDataColumnId(col.id) && col.id !== 'quantitiesMenu' && col.id !== 'withdraw');
      const filteredRows = table.getSortedRowModel().rows;

      const escape = (val: unknown): string => {
        const s = val === null || val === undefined ? '' : String(val).replace(/\r/g, ', ');
        return `"${s.replace(/"/g, '""')}"`;
      };

      const headers = visibleColumns.map((col) => {
        const h = col.columnDef.header;
        return escape(typeof h === 'string' ? h : col.id);
      });

      const csvLines = [
        headers.join(','),
        ...filteredRows.map((row) => visibleColumns.map((col) => escape(row.getValue(col.id))).join(',')),
      ];

      downloadCsv(strings.INVENTORY_BY_BATCH_FILENAME, csvLines.join('\n'));
    },
    [strings]
  );

  // Cell renderers
  const BatchNumberCell = useCallback(
    ({ row }: EditableTableCellContext<SearchResponseElement>) => {
      const batchId = row.original.id as number;
      const value = row.original.batchNumber as string;
      let to = APP_PATHS.INVENTORY_BATCH.replace(':batchId', String(batchId));
      if (origin === 'Nursery') {
        to = APP_PATHS.INVENTORY_BATCH_FOR_NURSERY.replace(':nurseryId', `${originId}`).replace(
          ':batchId',
          String(batchId)
        );
      } else if (origin === 'Species') {
        to = APP_PATHS.INVENTORY_BATCH_FOR_SPECIES.replace(':speciesId', `${originId}`).replace(
          ':batchId',
          String(batchId)
        );
      }
      return (
        <Link fontSize='16px' to={to}>
          {value}
        </Link>
      );
    },
    [origin, originId]
  );

  const WithdrawCell = useCallback(
    ({ row }: EditableTableCellContext<SearchResponseElement>) => {
      const batch = row.original;
      const totalQuantity = Number(batch.totalQuantity) + Number(batch.germinatingQuantity);
      return (
        <Button
          id='withdraw-batch'
          label={strings.WITHDRAW}
          onClick={() => {
            setWithdrawModalBatchIds([Number(batch.id)]);
          }}
          size='small'
          priority='secondary'
          disabled={totalQuantity === 0}
        />
      );
    },
    [strings]
  );

  const QuantityCell = useCallback(
    ({ cell }: EditableTableCellContext<SearchResponseElement>) => {
      const value = cell.getValue();
      const num = Number(value);
      return <span>{isNaN(num) ? String(value ?? '') : numberFormatter.format(num)}</span>;
    },
    [numberFormatter]
  );

  const QuantitiesMenuCell = useCallback(
    ({ row }: EditableTableCellContext<SearchResponseElement>) => {
      return <QuantitiesMenu setModalValues={setModalValues} batch={row.original} />;
    },
    [setModalValues]
  );

  const editableColumns = useMemo<EditableTableColumn<SearchResponseElement>[]>(() => {
    const cols = typeof columns === 'function' ? columns() : columns;
    return cols.map((col: TableColumnType) => {
      const columnDef: EditableTableColumn<SearchResponseElement> = {
        id: col.key,
        header: typeof col.name === 'string' ? col.name : '',
        accessorKey: col.key as keyof SearchResponseElement,
        enableEditing: false,
      };

      if (col.type === 'number') {
        columnDef.filterVariant = 'range';
        columnDef.sortingFn = 'alphanumeric';
      } else if (col.type === 'date') {
        columnDef.filterVariant = 'date-range';
      } else if (col.key === 'project_name') {
        columnDef.filterVariant = 'multi-select';
        columnDef.filterSelectOptions = (projects || [])
          .map((project) => project.name)
          .filter((name): name is string => !!name)
          .sort();
      } else if (col.key === 'species_scientificName') {
        columnDef.filterVariant = 'select';
        columnDef.filterSelectOptions = Array.from(
          new Set(
            filteredBatches
              .map((row: any) => row[col.key])
              .filter((val): val is string => typeof val === 'string' && val !== '')
          )
        ).sort();
      } else {
        columnDef.filterVariant = 'text';
      }

      if (col.key === 'batchNumber') {
        columnDef.Cell = BatchNumberCell;
      } else if (col.key === 'withdraw') {
        columnDef.Cell = WithdrawCell;
        columnDef.header = '';
        (columnDef as any).enableColumnFilter = false;
        (columnDef as any).enableSorting = false;
      } else if (col.key.includes('Quantity')) {
        columnDef.Cell = QuantityCell;
      } else if (col.key === 'quantitiesMenu') {
        columnDef.Cell = QuantitiesMenuCell;
        columnDef.header = '';
        (columnDef as any).enableColumnFilter = false;
        (columnDef as any).enableSorting = false;
      }

      return columnDef;
    });
  }, [columns, projects, filteredBatches, BatchNumberCell, WithdrawCell, QuantityCell, QuantitiesMenuCell]);

  const {
    autoResetPageIndex,
    isLoadingPage,
    columnOrder,
    columnVisibility,
    density,
    onDensityChange,
    onPaginationChange,
    pagination,
    setColumnOrder,
    setColumnVisibility,
    setShowColumnFilters,
    setShowGlobalFilter,
    showColumnFilters,
    showGlobalFilter,
  } = useTableState(tableDefinition, {
    persistPageIndex: {
      isLoading: skipSearch || speciesLoading || (isNurseryOrigin ? nurseryBatchesLoading : speciesBatchesLoading),
      scope: String(originId),
    },
  });

  return (
    <>
      <Grid
        sx={{
          backgroundColor: theme.palette.TwClrBg,
        }}
        size={12}
      >
        {openNewBatchModal && (
          <BatchDetailsModal
            onClose={() => {
              onUpdateOpenBatch(null);
              setOpenNewBatchModal(false);
            }}
            originId={originId}
            origin={origin}
          />
        )}
        <DeleteBatchesModal
          open={openDeleteModal}
          onClose={() => setOpenDeleteModal(false)}
          onSubmit={deleteSelectedBatches}
        />
        {openProjectAssignModal && (
          <ProjectAssignModal<{ id: number; projectId?: number }>
            entity={{ id: -1, projectId: undefined }}
            assignPayloadCreator={() => ({ batchIds: selectedRows.map((row) => Number(row.id)) })}
            isModalOpen={true}
            onClose={() => setOpenProjectAssignModal(false)}
          />
        )}
        {withdrawModalBatchIds && (
          <BatchWithdrawModal
            open={true}
            onClose={() => setWithdrawModalBatchIds(undefined)}
            batchIds={withdrawModalBatchIds}
          />
        )}
        {modalValues.openChangeQuantityModal && modalValues.batch && (
          <ChangeQuantityModal
            onClose={() => setModalValues({ openChangeQuantityModal: false, type: 'germinating' })}
            modalValues={modalValues}
            row={modalValues.batch}
          />
        )}
        <Grid sx={{ marginTop: theme.spacing(1) }} size={12}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Typography sx={{ fontSize: '20px', fontWeight: 600 }}>{strings.SEEDLING_BATCHES}</Typography>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Button
                id='new-batch'
                icon='plus'
                label={isMobile ? '' : strings.ADD_BATCH}
                onClick={addBatch}
                size='small'
              />
            </Box>
          </Box>

          <EditableTable
            clearAllFiltersLabel={strings.CLEAR_ALL_FILTERS}
            columns={editableColumns}
            data={filteredBatches}
            enableEditing={false}
            enableSorting={true}
            enableGlobalFilter={true}
            enableColumnFilters={true}
            enableFilterByColumnMenuItem
            stickyFilters={true}
            storageKey={tableDefinition.storageKey}
            enablePagination={true}
            enableTopToolbar={true}
            enableBottomToolbar={true}
            enableColumnActions={true}
            enableColumnOrdering
            enableHiding={true}
            enableColumnDragging={!isMobile}
            positionGlobalFilter={'right'}
            renderToolbarInternalActions={({ table }) => (
              <EditableTableToolbar
                table={table}
                leadingActions={
                  <Tooltip title={strings.EXPORT}>
                    <IconButton onClick={() => handleExport(table)}>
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
              <CurrentView organizationId={selectedOrganization?.id} table={table} tableDefinition={tableDefinition} />
            )}
            muiTableBodyCellProps={({ row, column }) => ({ id: `row${row.index + 1}-${column.id}` })}
            muiTableHeadCellProps={({ column }) => ({
              sx:
                column.id === 'quantitiesMenu' || column.id === 'withdraw'
                  ? {
                      '& > *': {
                        display: 'none !important',
                      },
                      padding: '8px',
                    }
                  : {},
            })}
            tableOptions={{
              autoResetPageIndex,
              state: {
                isLoading: isLoadingPage,
                rowSelection,
                columnOrder,
                columnVisibility,
                density,
                pagination,
                showColumnFilters,
                showGlobalFilter,
              },
              onRowSelectionChange: setRowSelection,
              onPaginationChange,
              onColumnOrderChange: setColumnOrder,
              onColumnVisibilityChange: setColumnVisibility,
              onShowColumnFiltersChange: setShowColumnFilters,
              onShowGlobalFilterChange: setShowGlobalFilter,
              onDensityChange,
              enableRowSelection: true,
              enableColumnPinning: true,
              getRowId: (row) => String(row.id),
              renderToolbarAlertBannerContent: ({ selectedAlert }) => (
                <Box
                  sx={{
                    display: 'flex',
                    gap: 1,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                  }}
                >
                  {selectedAlert}
                  <Box
                    sx={{
                      display: 'flex',
                      gap: 1,
                      alignItems: 'center',
                    }}
                  >
                    <Button
                      type='destructive'
                      onClick={() => setOpenDeleteModal(true)}
                      label={strings.DELETE}
                      priority='secondary'
                    />
                    <Button
                      type='passive'
                      onClick={() => setOpenProjectAssignModal(true)}
                      label={strings.ADD_TO_PROJECT}
                      priority='secondary'
                    />
                    <Tooltip title={withdrawTooltip || ''}>
                      <span>
                        <Button
                          type='passive'
                          onClick={bulkWithdrawSelectedRows}
                          disabled={!isSelectionBulkWithdrawable(selectedRows) || !totalSelectedQuantity}
                          label={strings.WITHDRAW}
                          priority='secondary'
                        />
                      </span>
                    </Tooltip>
                  </Box>
                </Box>
              ),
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
              muiToolbarAlertBannerProps: {
                sx: {
                  backgroundColor: theme.palette.TwClrBaseGray050,
                  '.MuiPaper-root': {
                    padding: theme.spacing(1, 3),
                  },
                  '.MuiAlert-message': {
                    padding: theme.spacing(1, 3),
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
          />
        </Grid>
      </Grid>
    </>
  );
}
