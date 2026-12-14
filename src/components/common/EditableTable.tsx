import React, { ReactNode, useEffect } from 'react';

import { rankItem, rankings } from '@tanstack/match-sorter-utils';
import {
  EditableTableGlobalFilterFn,
  EditableTableInstance,
  EditableTableOptions,
  EditableTableRowData,
  EditableTableShowHideColumnsButton,
  EditableTableToggleDensePaddingButton,
  EditableTableToggleFiltersButton,
  EditableTableToggleFullScreenButton,
  EditableTableToggleGlobalFilterButton,
  EditableTableToolbarContext,
  EditableTable as WebEditableTable,
  EditableTableProps as WebEditableTableProps,
} from '@terraware/web-components';

import TableToolbarActions from './table/TableToolbarActions';

const RestoreValidPage = <TData extends EditableTableRowData>({
  table,
  isLoading,
}: EditableTableToolbarContext<TData> & { isLoading: boolean }) => {
  const pageIndex = table.store.state.pagination.pageIndex;
  const lastPageIndex = Math.max(0, table.getPageCount() - 1);

  useEffect(() => {
    if (!isLoading && pageIndex > lastPageIndex) {
      table.setPageIndex(lastPageIndex);
    }
  }, [isLoading, lastPageIndex, pageIndex, table]);

  return null;
};

export const globalFilterFn = <TData extends EditableTableRowData>(
  ...[row, columnId, value, addMeta]: Parameters<EditableTableGlobalFilterFn<TData>>
) => {
  const cellValue = row.getValue(columnId);
  if (cellValue === null || cellValue === undefined) {
    return false;
  }
  const ranking = rankItem(cellValue, value, { threshold: rankings.MATCHES });
  addMeta?.(ranking);
  return ranking.passed;
};

type TableOptions<TData extends EditableTableRowData> = Omit<
  EditableTableOptions<TData>,
  'state' | 'enableRowSelection'
> &
  Pick<
    WebEditableTableProps<TData>,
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
    state?: EditableTableOptions<TData>['state'] &
      Partial<
        Pick<WebEditableTableProps<TData>, 'showColumnFilters' | 'showGlobalFilter' | 'density' | 'isLoading'>
      > & {
        showProgressBars?: boolean;
      };
    enableRowSelection?: boolean | ((row: { original: TData }) => boolean);
    localization?: { noRecordsToDisplay?: ReactNode };
  };

export type EditableTableProps<TData extends EditableTableRowData> = Omit<
  WebEditableTableProps<TData>,
  'tableOptions' | 'renderToolbarInternalActions'
> & {
  tableOptions?: TableOptions<TData>;
  renderToolbarInternalActions?: (context: EditableTableToolbarContext<TData>) => ReactNode;
};

export const EditableTableToolbar = <TData extends EditableTableRowData>({
  table,
  children,
  leadingActions,
  showGlobalFilterButton,
  showColumnFiltersButton,
  showColumnsButton,
  showDensityButton,
  showFullScreenButton,
}: EditableTableToolbarContext<TData> & {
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
    {showGlobalFilterButton && <EditableTableToggleGlobalFilterButton table={table} />}
    {showColumnFiltersButton && <EditableTableToggleFiltersButton table={table} />}
    {showColumnsButton && <EditableTableShowHideColumnsButton table={table} />}
    {children}
    {showDensityButton && <EditableTableToggleDensePaddingButton table={table} />}
    {showFullScreenButton && <EditableTableToggleFullScreenButton table={table} />}
  </TableToolbarActions>
);

const EditableTable = <TData extends EditableTableRowData>(props: EditableTableProps<TData>) => {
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
        (({ table }) => renderToolbarInternalActions({ table: table as EditableTableInstance<TData> }))
      }
      renderTopToolbarCustomActions={
        clampPageIndex
          ? (context) => (
              <>
                <RestoreValidPage table={context.table as EditableTableInstance<TData>} isLoading={isLoading} />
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
