import React, { ReactNode, useCallback } from 'react';

import { AlertProps } from '@mui/material';
import {
  EditableTableOptionsV2,
  EditableTablePropsV2,
  EditableTableShowHideColumnsButtonV2,
  EditableTableToggleDensePaddingButtonV2,
  EditableTableToggleFiltersButtonV2,
  EditableTableToggleFullScreenButtonV2,
  EditableTableToggleGlobalFilterButtonV2,
  EditableTableToolbarContext,
  EditableTableV2,
  EditableTable as WebEditableTable,
  isMrtTable,
} from '@terraware/web-components';
import { EditableTableProps } from '@terraware/web-components/components/EditableTable';
import { omit } from 'lodash';
import {
  MRT_FilterFns,
  MRT_RowData,
  MRT_ShowHideColumnsButton,
  MRT_TableOptions,
  MRT_ToggleDensePaddingButton,
  MRT_ToggleFiltersButton,
  MRT_ToggleFullScreenButton,
  MRT_ToggleGlobalFilterButton,
} from 'material-react-table';
import { MRT_Localization_EN } from 'material-react-table/locales/en';
import { MRT_Localization_ES } from 'material-react-table/locales/es';
import { MRT_Localization_FR } from 'material-react-table/locales/fr';

import { useFeatureEnabled } from 'src/features';
import { useLocalization } from 'src/providers';

import TableToolbarActions from './table/TableToolbarActions';

type SharedOptions<TData extends MRT_RowData> = Pick<
  EditableTableOptionsV2<TData> & NonNullable<EditableTableProps<TData>['tableOptions']>,
  | 'state'
  | 'initialState'
  | 'onColumnFiltersChange'
  | 'onColumnOrderChange'
  | 'onColumnPinningChange'
  | 'onColumnVisibilityChange'
  | 'onGlobalFilterChange'
  | 'onSortingChange'
  | 'onPaginationChange'
  | 'manualPagination'
  | 'manualSorting'
  | 'manualFiltering'
  | 'rowCount'
  | 'autoResetPageIndex'
  | 'getColumnCanGlobalFilter'
  | 'getRowId'
  | 'enableColumnPinning'
  | 'enableMultiRowSelection'
  | 'enableSelectAll'
  | 'onRowSelectionChange'
  | 'selectAllMode'
> &
  Pick<
    NonNullable<EditableTableProps<TData>['tableOptions']>,
    | 'defaultColumn'
    | 'displayColumnDefOptions'
    | 'enableGlobalFilterRankedResults'
    | 'enableGrouping'
    | 'localization'
    | 'muiTablePaperProps'
    | 'muiTableProps'
    | 'onShowColumnFiltersChange'
    | 'onShowGlobalFilterChange'
    | 'onDensityChange'
  > &
  Pick<
    EditableTablePropsV2<TData>,
    'muiTopToolbarProps' | 'muiTableBodyProps' | 'muiTableBodyRowProps' | 'renderEmptyRowsFallback'
  > & {
    enableRowSelection?: boolean | ((row: { original: TData }) => boolean);
    positionToolbarAlertBanner?: EditableTablePropsV2<TData>['positionToolbarAlertBanner'];
    renderToolbarAlertBannerContent?: (
      context: EditableTableToolbarContext<TData> & {
        groupedAlert: ReactNode;
        selectedAlert: ReactNode;
      }
    ) => ReactNode;
    muiToolbarAlertBannerProps?: AlertProps | ((context: EditableTableToolbarContext<TData>) => AlertProps);
  };

// renderBottomToolbarCustomActions is left out: the two tables hand it different arguments, and a
// table that supports both cannot write one callback that suits each of them.
export type SharedEditableTableProps<TData extends MRT_RowData> = Omit<
  EditableTableProps<TData>,
  'tableOptions' | 'renderBottomToolbarCustomActions' | keyof SharedCallbacks<TData> | keyof SharedDraftProps<TData>
> &
  SharedCallbacks<TData> &
  SharedDraftProps<TData> & {
    supportsV2: true;
    columns: (EditableTableProps<TData>['columns'][number] &
      Pick<EditableTablePropsV2<TData>['columns'][number], 'sortUndefined'>)[];
    tableOptions?: SharedOptions<TData>;
    renderMrtToolbarInternalActions?: (context: EditableTableToolbarContext<TData>) => React.ReactNode;
    mrtDraftOptions?: Pick<
      MRT_TableOptions<TData>,
      | 'createDisplayMode'
      | 'positionCreatingRow'
      | 'renderBottomToolbarCustomActions'
      | 'muiTableBodyRowProps'
      | 'enableRowActions'
      | 'positionActionsColumn'
      | 'displayColumnDefOptions'
    >;
    enableFilterByColumnMenuItem?: boolean;
    enableShowAllColumnsMenuItem?: boolean;
    showColumnFiltersButton?: boolean;
    renderEmptyRowsFallback?: EditableTablePropsV2<TData>['renderEmptyRowsFallback'];
    renderRowSelectionCheckbox?: EditableTablePropsV2<TData>['renderRowSelectionCheckbox'];
  };

type SharedDraftProps<TData extends MRT_RowData> = Pick<
  EditableTablePropsV2<TData>,
  | 'creatingRow'
  | 'canSaveCreatingRow'
  | 'onCreatingRowSave'
  | 'onCreatingRowCancel'
  | 'renderBottomToolbarCustomActions'
>;

type SharedCallbacks<TData extends MRT_RowData> = Pick<
  EditableTablePropsV2<TData>,
  'renderToolbarInternalActions' | 'renderTopToolbarCustomActions' | 'muiTableHeadCellProps' | 'muiTableBodyCellProps'
>;

type Props<TData extends MRT_RowData> =
  (EditableTableProps<TData> & { supportsV2?: false }) | SharedEditableTableProps<TData>;

export const EditableTableToolbar = <TData extends MRT_RowData>({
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
    {showGlobalFilterButton &&
      (isMrtTable(table) ? (
        <MRT_ToggleGlobalFilterButton table={table} />
      ) : (
        <EditableTableToggleGlobalFilterButtonV2 table={table} />
      ))}
    {showColumnFiltersButton &&
      (isMrtTable(table) ? (
        <MRT_ToggleFiltersButton table={table} />
      ) : (
        <EditableTableToggleFiltersButtonV2 table={table} />
      ))}
    {showColumnsButton &&
      (isMrtTable(table) ? (
        <MRT_ShowHideColumnsButton table={table} />
      ) : (
        <EditableTableShowHideColumnsButtonV2 table={table} />
      ))}
    {children}
    {showDensityButton &&
      (isMrtTable(table) ? (
        <MRT_ToggleDensePaddingButton table={table} />
      ) : (
        <EditableTableToggleDensePaddingButtonV2 table={table} />
      ))}
    {showFullScreenButton &&
      (isMrtTable(table) ? (
        <MRT_ToggleFullScreenButton table={table} />
      ) : (
        <EditableTableToggleFullScreenButtonV2 table={table} />
      ))}
  </TableToolbarActions>
);

const EditableTable = <TData extends MRT_RowData>(props: Props<TData>) => {
  const useV2 = useFeatureEnabled('Editable Table V2');
  const showFilters = props.supportsV2 && (props.showColumnFiltersButton ?? props.enableColumnFilters);
  const hideShowAllColumns = props.supportsV2 && props.enableShowAllColumnsMenuItem === false;
  const { showDensityButton, showFullScreenButton } = props;
  const hasSharedControls =
    props.supportsV2 &&
    (props.showColumnFiltersButton !== undefined ||
      showDensityButton !== undefined ||
      showFullScreenButton !== undefined);
  const renderSharedToolbar = useCallback(
    ({ table }: EditableTableToolbarContext<TData>) => (
      <EditableTableToolbar
        table={table}
        showColumnFiltersButton={showFilters}
        showDensityButton={showDensityButton}
        showFullScreenButton={showFullScreenButton}
      />
    ),
    [showDensityButton, showFilters, showFullScreenButton]
  );
  const renderColumnActionsMenuItems = useCallback(
    ({
      internalColumnMenuItems,
      column,
      table,
    }: Parameters<NonNullable<MRT_TableOptions<TData>['renderColumnActionsMenuItems']>>[0]) => {
      if (!isMrtTable(table)) {
        return internalColumnMenuItems;
      }
      const label = table.options.localization.showAllColumns?.replace('{column}', String(column.columnDef.header));
      return internalColumnMenuItems.filter(
        (item) => !React.isValidElement<{ label?: string }>(item) || !label || item.props.label !== label
      );
    },
    []
  );
  const { activeLocale } = useLocalization();
  const language = activeLocale?.replace(/[-_].*/, '');
  const localization =
    language === 'es'
      ? MRT_Localization_ES
      : language === 'fr' || language === 'gx'
        ? MRT_Localization_FR
        : MRT_Localization_EN;

  const positionGlobalFilter = props.positionGlobalFilter ?? 'right';

  if (props.supportsV2 && useV2) {
    const {
      defaultColumn,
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
    } = props.tableOptions ?? {};
    return (
      <EditableTableV2
        {...props}
        positionGlobalFilter={positionGlobalFilter}
        showColumnFiltersButton={showFilters}
        showColumnFilters={state?.showColumnFilters}
        onShowColumnFiltersChange={onShowColumnFiltersChange}
        showGlobalFilter={state?.showGlobalFilter}
        onShowGlobalFilterChange={onShowGlobalFilterChange}
        density={state?.density}
        onDensityChange={onDensityChange}
        isLoading={state?.isLoading}
        showLoadingProgress={state?.showProgressBars}
        enableHeaderColumnDragging={props.enableColumnDragging}
        enableColumnPinning={enableColumnPinning ?? props.enableColumnPinning}
        muiTopToolbarProps={muiTopToolbarProps}
        muiTableBodyProps={muiTableBodyProps}
        muiTableBodyRowProps={muiTableBodyRowProps}
        muiToolbarAlertBannerProps={muiToolbarAlertBannerProps}
        positionToolbarAlertBanner={positionToolbarAlertBanner}
        renderEmptyRowsFallback={
          props.renderEmptyRowsFallback ??
          renderEmptyRowsFallback ??
          (tableLocalization?.noRecordsToDisplay ? () => tableLocalization.noRecordsToDisplay : undefined)
        }
        renderToolbarAlertBannerContent={renderToolbarAlertBannerContent}
        tableOptions={{
          ...omit(options, [
            'displayColumnDefOptions',
            'enableGlobalFilterRankedResults',
            'enableGrouping',
            'muiTablePaperProps',
            'muiTableProps',
          ]),
          ...(defaultColumn?.sortUndefined !== undefined && {
            defaultColumn: { sortUndefined: defaultColumn.sortUndefined },
          }),
          globalFilterFn: (row, columnId, value, addMeta) => {
            const cellValue = row.getValue(columnId);
            if (cellValue === null || cellValue === undefined) {
              return false;
            }
            return MRT_FilterFns.fuzzy(
              row as unknown as Parameters<typeof MRT_FilterFns.fuzzy>[0],
              columnId,
              value,
              (meta) => addMeta?.(meta)
            );
          },
          state,
          initialState,
        }}
      />
    );
  }

  return (
    <WebEditableTable
      {...props}
      columns={
        props.supportsV2 && props.mrtDraftOptions?.enableRowActions
          ? props.columns.filter((column) => column.id !== 'mrt-row-actions')
          : props.columns
      }
      positionGlobalFilter={positionGlobalFilter}
      renderBottomToolbarCustomActions={
        props.supportsV2
          ? props.mrtDraftOptions?.renderBottomToolbarCustomActions
          : props.renderBottomToolbarCustomActions
      }
      renderToolbarInternalActions={
        (props.supportsV2 ? props.renderMrtToolbarInternalActions : undefined) ??
        props.renderToolbarInternalActions ??
        (hasSharedControls ? renderSharedToolbar : undefined)
      }
      tableOptions={{
        ...props.tableOptions,
        ...(props.supportsV2 ? props.mrtDraftOptions : undefined),
        ...(props.supportsV2 && props.renderEmptyRowsFallback
          ? { renderEmptyRowsFallback: props.renderEmptyRowsFallback }
          : {}),
        ...(hideShowAllColumns && { renderColumnActionsMenuItems }),
        localization: { ...localization, ...props.tableOptions?.localization },
      }}
    />
  );
};

export default EditableTable;
