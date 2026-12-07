import React, { useState } from 'react';

import { rs } from '@rstest/core';
import { EditableTableColumn, EditableTableToolbarContext, getStrings, isMrtTable } from '@terraware/web-components';
import { screen, waitFor, within } from '@testing-library/react';
import { MRT_ToggleFiltersButton } from 'material-react-table';
import { MRT_Localization_EN } from 'material-react-table/locales/en';
import { MRT_Localization_ES } from 'material-react-table/locales/es';
import { MRT_Localization_FR } from 'material-react-table/locales/fr';

import { useFeatureEnabled } from 'src/features';
import { useLocalization } from 'src/providers';
import { LocalizationContext } from 'src/providers/contexts';
import { renderWithProviders } from 'src/test-utils';

import EditableTable, { EditableTableToolbar } from './EditableTable';

rs.mock('src/features', () => ({ useFeatureEnabled: rs.fn() }));

beforeEach(() => rs.mocked(useFeatureEnabled).mockReturnValue(false));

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
        renderToolbarInternalActions={({ table }) => <MRT_ToggleFiltersButton table={table} />}
        tableOptions={{ localization: { noRecordsToDisplay: 'Custom empty message' } }}
      />
    </LocalizationContext.Provider>
  );
};

it('switches table controls and column menus with the language while preserving filters', async () => {
  const { user, rerender } = renderWithProviders(<LocalizedTable locale='en' />);
  await user.click(screen.getByRole('button', { name: MRT_Localization_EN.showHideFilters }));
  await user.type(screen.getByRole('textbox', { name: 'Filter by Name' }), 'Acacia');
  expect(await screen.findByRole('button', { name: 'Clear filters' })).toBeVisible();

  for (const [locale, labels] of [
    ['en', MRT_Localization_EN],
    ['es', MRT_Localization_ES],
    ['fr', MRT_Localization_FR],
  ] as const) {
    rerender(<LocalizedTable locale={locale} />);
    expect(screen.getByRole('button', { name: labels.showHideFilters })).toBeVisible();
    expect(screen.getByText(labels.rowsPerPage, { exact: false })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeVisible();
    expect(screen.queryByRole('cell', { name: 'Other species' })).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Acacia koa' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: labels.columnActions }));
    expect(await screen.findByRole('menuitem', { name: labels.hideColumn.replace('{column}', 'Name') })).toBeVisible();
    await user.keyboard('{Escape}');
  }
});

it.each(['es', 'fr', 'es-MX', 'gx', 'unrecognized'])('preserves caller overrides for %s', (locale) => {
  renderWithProviders(<LocalizedTable locale={locale} empty />);
  expect(screen.getByText('Custom empty message')).toBeVisible();
});

it.each([
  [false, false],
  [false, true],
  [true, false],
  [true, true],
])('requires the feature flag (%s) and table opt-in (%s)', (flag, optIn) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(flag);
  const props = {
    columns,
    data,
    clearAllFiltersLabel: 'Clear filters',
    renderToolbarInternalActions: ({ table }: EditableTableToolbarContext<{ name: string }>) => (
      <span>{isMrtTable(table) ? 'Legacy controls' : 'V2 controls'}</span>
    ),
  };
  renderWithProviders(optIn ? <EditableTable {...props} supportsV2 /> : <EditableTable {...props} />);
  expect(screen.getByText(flag && optIn ? 'V2 controls' : 'Legacy controls')).toBeVisible();
  expect(screen.getByRole('cell', { name: 'Acacia koa' })).toBeVisible();
});

it.each([false, true])('filters through the shared toolbar (V2: %s)', async (flag) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(flag);
  const { user } = renderWithProviders(
    <EditableTable
      supportsV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear filters'
      enableColumnFilters
      showColumnFiltersButton
      tableOptions={{ initialState: { showColumnFilters: false } }}
    />
  );
  await user.click(screen.getByRole('button', { name: /filters/i }));
  await user.type(screen.getByRole('textbox'), 'Acacia');
  await waitFor(() => expect(screen.queryByRole('cell', { name: 'Other species' })).not.toBeInTheDocument());
  expect(screen.getByRole('button', { name: 'Clear filters' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByRole('cell', { name: 'Other species' })).toBeVisible();
});

it.each([false, true])('offers bulk actions only for an eligible selected row (V2: %s)', async (flag) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(flag);
  const SelectableTable = () => {
    const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
    return (
      <EditableTable
        supportsV2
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

it.each([false, true])('hides only the show-all column action (V2: %s)', async (flag) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(flag);
  const { user } = renderWithProviders(
    <EditableTable
      supportsV2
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
      name: flag ? `${labels.TABLE_COLUMN_ACTIONS}: Name` : MRT_Localization_EN.columnActions,
    })
  );
  expect(
    screen.queryByRole('menuitem', {
      name: flag ? labels.TABLE_SHOW_ALL_COLUMNS : MRT_Localization_EN.showAllColumns,
    })
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('menuitem', {
      name: (flag ? labels.TABLE_HIDE_COLUMN : MRT_Localization_EN.hideColumn).replace('{column}', 'Name'),
    })
  ).toBeVisible();
});

it.each([false, true])('opens and closes an initially hidden search (V2: %s)', async (flag) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(flag);
  const ControlledSearch = () => {
    const [showGlobalFilter, onShowGlobalFilterChange] = useState(false);
    return (
      <EditableTable
        supportsV2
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

it.each([false, true])('restores accent and acronym matches from search state (V2: %s)', (flag) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(flag);
  const props = {
    supportsV2: true as const,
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
  rs.mocked(useFeatureEnabled).mockReturnValue(true);
  const searchColumns: EditableTableColumn<{ name?: string | null }>[] = [
    { id: 'name', accessorKey: 'name', header: 'Name' },
  ];
  const props = {
    supportsV2: true as const,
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

it.each([false, true])('uses the nested empty fallback unless a top-level fallback is provided (V2: %s)', (flag) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(flag);
  const props = {
    supportsV2: true as const,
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
