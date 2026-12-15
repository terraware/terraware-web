import {
  EditableTableColumnOrderState,
  EditableTableInstance,
  EditableTableRowData,
  getTableColumns,
} from '@terraware/web-components';
import { isEqual } from 'lodash';

import { OrganizationRole } from 'src/types/Organization';
import { User } from 'src/types/User';

import { TableSettings, isDataColumnId, nonEmptyFilters } from './tableSettings';

const GLOBAL_ROLE_PRIORITY: User['globalRoles'] = ['Super-Admin', 'Accelerator Admin', 'TF Expert', 'Read Only'];

export const getTableViewUserRole = (
  isConsole: boolean,
  user?: User,
  organizationRole?: OrganizationRole
): string | undefined =>
  isConsole ? GLOBAL_ROLE_PRIORITY.find((role) => user?.globalRoles.includes(role)) : organizationRole;

const isColumnOrderChanged = <TData extends EditableTableRowData>(
  table: EditableTableInstance<TData>,
  columnOrder: EditableTableColumnOrderState,
  defaultColumnOrder: EditableTableColumnOrderState
) => {
  const dataColumnIds = getTableColumns(table, 'definition')
    .map((column) => column.id)
    .filter(isDataColumnId);
  const normalize = (order: EditableTableColumnOrderState) => [
    ...order.filter((columnId) => dataColumnIds.includes(columnId)),
    ...dataColumnIds.filter((columnId) => !order.includes(columnId)),
  ];
  return !isEqual(normalize(columnOrder), normalize(defaultColumnOrder));
};

export const getSavedViewAnalytics = <TData extends EditableTableRowData>(
  table: EditableTableInstance<TData>,
  settings: TableSettings,
  defaults: TableSettings
) => {
  const filteredColumns = nonEmptyFilters(settings.columnFilters).map((filter) => filter.id);
  return {
    filter_count: filteredColumns.length,
    filtered_columns: filteredColumns,
    has_sort: settings.sorting.length > 0,
    has_search: !!settings.globalFilter,
    columns_reordered: isColumnOrderChanged(table, settings.columnOrder, defaults.columnOrder),
  };
};
