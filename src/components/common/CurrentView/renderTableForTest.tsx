import React from 'react';

import {
  EditableTable,
  EditableTableInstance,
  EditableTableProps,
  EditableTableRowData,
} from '@terraware/web-components';

import { renderWithProviders } from 'src/test-utils';

export const renderTableForTest = <TData extends EditableTableRowData>(
  props: Omit<EditableTableProps<TData>, 'clearAllFiltersLabel'>
) => {
  let current!: EditableTableInstance<TData>;
  renderWithProviders(
    <EditableTable
      clearAllFiltersLabel='Clear filters'
      {...props}
      renderTopToolbarCustomActions={({ table }) => {
        current = table;
        return null;
      }}
    />
  );
  return { current };
};
