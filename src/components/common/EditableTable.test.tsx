import React, { useState } from 'react';

import { EditableTableColumn, getStrings } from '@terraware/web-components';
import { act, screen, waitFor, within } from '@testing-library/react';

import { useLocalization } from 'src/providers';
import { LocalizationContext } from 'src/providers/contexts';
import { renderWithProviders } from 'src/test-utils';
import { setTestLocale } from 'src/test-utils/setupStrings';

import EditableTable, { EditableTableToolbar } from './EditableTable';

const columns: EditableTableColumn<{ name: string }>[] = [
  { id: 'name', accessorKey: 'name', header: 'Name', filterVariant: 'text' },
];
const data = [{ name: 'Acacia koa' }, { name: 'Other species' }];

const LocalizedTable = ({ locale, empty = false }: { locale: string; empty?: boolean }) => {
  const localization = useLocalization();
  return (
    <LocalizationContext.Provider value={{ ...localization, activeLocale: locale }}>
      <EditableTable
        columns={columns}
        data={empty ? [] : data}
        clearAllFiltersLabel='Clear filters'
        enableColumnFilters
        renderToolbarInternalActions={(context) => <EditableTableToolbar {...context} showColumnFiltersButton />}
        tableOptions={{ localization: { noRecordsToDisplay: 'Custom empty message' } }}
      />
    </LocalizationContext.Provider>
  );
};

it('switches table controls and column menus with the language while preserving filters', async () => {
  const { user, rerender } = renderWithProviders(<LocalizedTable locale='en' />);
  await user.click(screen.getByRole('button', { name: getStrings().TABLE_TOGGLE_FILTERS }));
  await user.type(screen.getByRole('textbox', { name: `${getStrings().FILTER}: Name` }), 'Acacia');
  expect(await screen.findByRole('button', { name: 'Clear filters' })).toBeVisible();

  for (const locale of ['en', 'es', 'fr']) {
    act(() => {
      setTestLocale(locale);
      rerender(<LocalizedTable locale={locale} />);
    });
    const labels = getStrings();
    expect(screen.getByRole('button', { name: labels.TABLE_TOGGLE_FILTERS })).toBeVisible();
    expect(screen.getByText(labels.ROWS_PER_PAGE, { exact: false })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeVisible();
    expect(screen.queryByRole('cell', { name: 'Other species' })).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Acacia koa' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: `${labels.TABLE_COLUMN_ACTIONS}: Name` }));
    expect(
      await screen.findByRole('menuitem', { name: labels.TABLE_HIDE_COLUMN.replace('{column}', 'Name') })
    ).toBeVisible();
    await user.keyboard('{Escape}');
  }
});

it.each(['es', 'fr', 'es-MX', 'gx', 'unrecognized'])('preserves caller overrides for %s', (locale) => {
  renderWithProviders(<LocalizedTable locale={locale} empty />);
  expect(screen.getByText('Custom empty message')).toBeVisible();
});

it('filters through the shared toolbar', async () => {
  const { user } = renderWithProviders(
    <EditableTable
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear filters'
      enableColumnFilters
      showColumnFiltersButton
    />
  );
  await user.click(screen.getByRole('button', { name: /filters/i }));
  await user.type(screen.getByRole('textbox'), 'Acacia');
  await waitFor(() => expect(screen.queryByRole('cell', { name: 'Other species' })).not.toBeInTheDocument());
  expect(screen.getByRole('button', { name: 'Clear filters' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByRole('cell', { name: 'Other species' })).toBeVisible();
});

it('offers bulk actions only for an eligible selected row', async () => {
  const SelectableTable = () => {
    const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
    return (
      <EditableTable
        columns={columns}
        data={data}
        clearAllFiltersLabel='Clear filters'
        tableOptions={{
          enableRowSelection: ({ original }) => original.name === 'Acacia koa',
          getRowId: (row) => row.name,
          onRowSelectionChange: setRowSelection,
          state: { rowSelection },
          renderToolbarAlertBannerContent: ({ selectedAlert }) => (
            <>
              {selectedAlert}
              {rowSelection['Acacia koa'] && <button type='button'>Withdraw</button>}
            </>
          ),
        }}
      />
    );
  };
  const { user } = renderWithProviders(<SelectableTable />);
  expect(within(screen.getByRole('row', { name: /Other species/ })).getByRole('checkbox')).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Withdraw' })).not.toBeInTheDocument();
  await user.click(within(screen.getByRole('row', { name: /Acacia koa/ })).getByRole('checkbox'));
  expect(await screen.findByRole('button', { name: 'Withdraw' })).toBeVisible();
});

it('hides only the show-all column action', async () => {
  const { user } = renderWithProviders(
    <EditableTable
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear filters'
      enableColumnActions
      enableHiding
      enableShowAllColumnsMenuItem={false}
    />
  );
  const labels = getStrings();
  await user.click(
    screen.getByRole('button', {
      name: `${labels.TABLE_COLUMN_ACTIONS}: Name`,
    })
  );
  expect(
    screen.queryByRole('menuitem', {
      name: labels.TABLE_SHOW_ALL_COLUMNS,
    })
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('menuitem', {
      name: labels.TABLE_HIDE_COLUMN.replace('{column}', 'Name'),
    })
  ).toBeVisible();
});

it('opens and closes an initially hidden search', async () => {
  const ControlledSearch = () => {
    const [showGlobalFilter, onShowGlobalFilterChange] = useState(false);
    return (
      <EditableTable
        columns={columns}
        data={data}
        clearAllFiltersLabel='Clear filters'
        enableGlobalFilter
        tableOptions={{ state: { showGlobalFilter }, onShowGlobalFilterChange }}
        renderToolbarInternalActions={(context) => <EditableTableToolbar {...context} showGlobalFilterButton />}
      />
    );
  };
  const { user } = renderWithProviders(<ControlledSearch />);
  const toggle = screen.getByRole('button', { name: /show\/hide search/i });
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  await user.click(toggle);
  expect(await screen.findByRole('textbox')).toBeVisible();
  await user.click(toggle);
  await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
});

it('restores accent and acronym matches from search state', () => {
  const props = {
    columns,
    data: [{ name: 'Café' }, { name: 'Pacific Coast' }, { name: 'River' }],
    clearAllFiltersLabel: 'Clear filters',
    enableGlobalFilter: true,
  };
  const { rerender } = renderWithProviders(
    <EditableTable {...props} tableOptions={{ state: { globalFilter: 'cafe' } }} />
  );
  expect(screen.getByRole('cell', { name: 'Café' })).toBeVisible();
  expect(screen.queryByRole('cell', { name: 'Pacific Coast' })).not.toBeInTheDocument();

  rerender(<EditableTable {...props} tableOptions={{ state: { globalFilter: 'PC' } }} />);
  expect(screen.getByRole('cell', { name: 'Pacific Coast' })).toBeVisible();
  expect(screen.queryByRole('cell', { name: 'Café' })).not.toBeInTheDocument();
});

it('does not match blank cells as the strings undefined or null in V2 search', () => {
  const searchColumns: EditableTableColumn<{ name?: string | null }>[] = [
    { id: 'name', accessorKey: 'name', header: 'Name' },
  ];
  const props = {
    columns: searchColumns,
    data: [{ name: 'Delta' }, { name: 'Nursery' }, {}, { name: null }],
    clearAllFiltersLabel: 'Clear filters',
    enableGlobalFilter: true,
  };
  const { rerender } = renderWithProviders(
    <EditableTable {...props} tableOptions={{ state: { globalFilter: 'de' } }} />
  );
  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Delta']);

  rerender(<EditableTable {...props} tableOptions={{ state: { globalFilter: 'nu' } }} />);
  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Nursery']);
});

it('uses the nested empty fallback unless a top-level fallback is provided', () => {
  const props = {
    columns,
    data: [],
    clearAllFiltersLabel: 'Clear filters',
    tableOptions: { renderEmptyRowsFallback: () => 'Nested empty message' },
  };
  const { rerender } = renderWithProviders(<EditableTable {...props} />);
  expect(screen.getByText('Nested empty message')).toBeVisible();
  rerender(<EditableTable {...props} renderEmptyRowsFallback={() => 'Top-level empty message'} />);
  expect(screen.getByText('Top-level empty message')).toBeVisible();
  expect(screen.queryByText('Nested empty message')).not.toBeInTheDocument();
});
