import React, { ReactNode, useEffect } from 'react';

import {
  EditableTableInstanceV2,
  EditableTableOptionsV2,
  EditableTablePropsV2,
  EditableTableShowHideColumnsButtonV2,
  EditableTableToggleDensePaddingButtonV2,
  EditableTableToggleFiltersButtonV2,
  EditableTableToggleFullScreenButtonV2,
  EditableTableToggleGlobalFilterButtonV2,
  EditableTableV2 as WebEditableTable,
} from '@terraware/web-components';
import { MRT_FilterFns, MRT_RowData } from 'material-react-table';

import TableToolbarActions from './table/TableToolbarActions';

type ToolbarContext<TData extends MRT_RowData> = { table: EditableTableInstanceV2<TData> };

const RestoreValidPage = <TData extends MRT_RowData>({
  table,
  isLoading,
}: ToolbarContext<TData> & { isLoading: boolean }) => {
  const pageIndex = table.store.state.pagination.pageIndex;
  const lastPageIndex = Math.max(0, table.getPageCount() - 1);

  useEffect(() => {
    if (!isLoading && pageIndex > lastPageIndex) {
      table.setPageIndex(lastPageIndex);
    }
  }, [isLoading, lastPageIndex, pageIndex, table]);

  return null;
};

export const globalFilterFn = (
  row: { getValue: (columnId: string) => unknown },
  columnId: string,
  value: Parameters<typeof MRT_FilterFns.fuzzy>[2],
  addMeta?: Parameters<typeof MRT_FilterFns.fuzzy>[3]
) => {
  const cellValue = row.getValue(columnId);
  if (cellValue === null || cellValue === undefined) {
    return false;
  }
  return MRT_FilterFns.fuzzy(row as unknown as Parameters<typeof MRT_FilterFns.fuzzy>[0], columnId, value, (meta) =>
    addMeta?.(meta)
  );
};

type TableOptions<TData extends MRT_RowData> = Omit<EditableTableOptionsV2<TData>, 'state' | 'enableRowSelection'> &
  Pick<
    EditableTablePropsV2<TData>,
    | 'onShowColumnFiltersChange'
    | 'onShowGlobalFilterChange'
    | 'onDensityChange'
    | 'muiTopToolbarProps'
    | 'muiTableBodyProps'
    | 'muiTableBodyRowProps'
    | 'muiToolbarAlertBannerProps'
    | 'positionToolbarAlertBanner'
    | 'renderEmptyRowsFallback'
    | 'renderToolbarAlertBannerContent'
  > & {
    state?: EditableTableOptionsV2<TData>['state'] &
      Partial<Pick<EditableTablePropsV2<TData>, 'showColumnFilters' | 'showGlobalFilter' | 'density' | 'isLoading'>> & {
        showProgressBars?: boolean;
      };
    enableRowSelection?: boolean | ((row: { original: TData }) => boolean);
    localization?: { noRecordsToDisplay?: ReactNode };
  };

export type EditableTableProps<TData extends MRT_RowData> = Omit<
  EditableTablePropsV2<TData>,
  'tableOptions' | 'renderToolbarInternalActions'
> & {
  tableOptions?: TableOptions<TData>;
  renderToolbarInternalActions?: (context: ToolbarContext<TData>) => ReactNode;
};

export const EditableTableToolbar = <TData extends MRT_RowData>({
  table,
  children,
  leadingActions,
  showGlobalFilterButton,
  showColumnFiltersButton,
  showColumnsButton,
  showDensityButton,
  showFullScreenButton,
}: ToolbarContext<TData> & {
  children?: ReactNode;
  leadingActions?: ReactNode;
  showGlobalFilterButton?: boolean;
  showColumnFiltersButton?: boolean;
  showColumnsButton?: boolean;
  showDensityButton?: boolean;
  showFullScreenButton?: boolean;
}) => (
  <TableToolbarActions>
    {leadingActions}
    {showGlobalFilterButton && <EditableTableToggleGlobalFilterButtonV2 table={table} />}
    {showColumnFiltersButton && <EditableTableToggleFiltersButtonV2 table={table} />}
    {showColumnsButton && <EditableTableShowHideColumnsButtonV2 table={table} />}
    {children}
    {showDensityButton && <EditableTableToggleDensePaddingButtonV2 table={table} />}
    {showFullScreenButton && <EditableTableToggleFullScreenButtonV2 table={table} />}
  </TableToolbarActions>
);

const EditableTable = <TData extends MRT_RowData>(props: EditableTableProps<TData>) => {
  const { renderToolbarInternalActions, renderTopToolbarCustomActions, tableOptions } = props;
  const {
    state,
    initialState,
    enableColumnPinning,
    muiTopToolbarProps,
    muiTableBodyProps,
    muiTableBodyRowProps,
    muiToolbarAlertBannerProps,
    localization: tableLocalization,
    positionToolbarAlertBanner,
    renderEmptyRowsFallback,
    renderToolbarAlertBannerContent,
    onShowColumnFiltersChange,
    onShowGlobalFilterChange,
    onDensityChange,
    ...options
  } = tableOptions ?? {};
  const isLoading = state?.isLoading ?? props.isLoading ?? false;
  const clampPageIndex =
    props.enablePagination !== false && !options.manualPagination && options.autoResetPageIndex !== undefined;

  return (
    <WebEditableTable<TData>
      {...props}
      renderToolbarInternalActions={
        renderToolbarInternalActions &&
        (({ table }) => renderToolbarInternalActions({ table: table as EditableTableInstanceV2<TData> }))
      }
      renderTopToolbarCustomActions={
        clampPageIndex
          ? (context) => (
              <>
                <RestoreValidPage table={context.table as EditableTableInstanceV2<TData>} isLoading={isLoading} />
                {renderTopToolbarCustomActions?.(context)}
              </>
            )
          : renderTopToolbarCustomActions
      }
      positionGlobalFilter={props.positionGlobalFilter ?? 'right'}
      showColumnFiltersButton={props.showColumnFiltersButton ?? props.enableColumnFilters}
      showColumnFilters={state?.showColumnFilters ?? props.showColumnFilters}
      onShowColumnFiltersChange={onShowColumnFiltersChange ?? props.onShowColumnFiltersChange}
      showGlobalFilter={state?.showGlobalFilter ?? props.showGlobalFilter}
      onShowGlobalFilterChange={onShowGlobalFilterChange ?? props.onShowGlobalFilterChange}
      density={state?.density ?? props.density}
      onDensityChange={onDensityChange ?? props.onDensityChange}
      isLoading={isLoading}
      showLoadingProgress={state?.showProgressBars ?? props.showLoadingProgress}
      enableHeaderColumnDragging={props.enableHeaderColumnDragging ?? props.enableColumnDragging}
      enableColumnPinning={enableColumnPinning ?? props.enableColumnPinning}
      muiTopToolbarProps={muiTopToolbarProps ?? props.muiTopToolbarProps}
      muiTableBodyProps={muiTableBodyProps ?? props.muiTableBodyProps}
      muiTableBodyRowProps={muiTableBodyRowProps ?? props.muiTableBodyRowProps}
      muiToolbarAlertBannerProps={muiToolbarAlertBannerProps ?? props.muiToolbarAlertBannerProps}
      positionToolbarAlertBanner={positionToolbarAlertBanner ?? props.positionToolbarAlertBanner}
      renderEmptyRowsFallback={
        props.renderEmptyRowsFallback ??
        renderEmptyRowsFallback ??
        (tableLocalization?.noRecordsToDisplay ? () => tableLocalization.noRecordsToDisplay : undefined)
      }
      renderToolbarAlertBannerContent={renderToolbarAlertBannerContent ?? props.renderToolbarAlertBannerContent}
      tableOptions={{
        ...options,
        globalFilterFn,
        state,
        initialState,
      }}
    />
  );
};

export default EditableTable;
