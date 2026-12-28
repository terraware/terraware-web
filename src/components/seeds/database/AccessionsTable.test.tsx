import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { getStrings } from '@terraware/web-components';
import { act, screen, waitFor } from '@testing-library/react';

import strings from 'src/strings';
import { buildOrganization, buildUser, mockGet, renderWithProviders } from 'src/test-utils';
import { SearchResponseElementWithId } from 'src/types/Search';
import { TABLES } from 'src/types/Tables';

import AccessionsTable from './AccessionsTable';

const ORG_ID = 1;

const buildRow = (overrides: Partial<Record<string, unknown>> = {}): SearchResponseElementWithId => {
  const row = {
    id: '1',
    accessionNumber: 'ACC-001',
    speciesName: 'Acacia koa',
    species_id: 10,
    state: 'In Storage',
    'remainingQuantity(raw)': '100',
    ...overrides,
  };
  // The search API localizes `state`; `state(raw)` carries the enum value. They match in English.
  return { 'state(raw)': row.state, ...row } as unknown as SearchResponseElementWithId;
};

const renderTable = (
  searchResults: SearchResponseElementWithId[],
  role: 'Owner' | 'Contributor' = 'Owner',
  route?: string
) =>
  renderWithProviders(<AccessionsTable searchResults={searchResults} />, {
    organization: { selectedOrganization: buildOrganization({ id: ORG_ID, role }) },
    route,
  });

beforeEach(() => {
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
});

it('keeps Used Up rows and species columns out of the species table by default', async () => {
  const Results = () => {
    const [includeUsedUp, setIncludeUsedUp] = useState(false);
    return (
      <AccessionsTable
        searchResults={[buildRow(), buildRow({ id: '2', accessionNumber: 'ACC-002', state: 'Used Up' })]}
        speciesView={{
          accessionLink: (id) => `/accessions/${id}`,
          includeUsedUp,
          onIncludeUsedUpChange: setIncludeUsedUp,
        }}
      />
    );
  };
  const { user } = renderWithProviders(<Results />, {
    organization: { selectedOrganization: buildOrganization({ id: ORG_ID, role: 'Contributor' }) },
  });

  expect(screen.getByRole('link', { name: 'ACC-001' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'ACC-002' })).not.toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: strings.SPECIES })).not.toBeInTheDocument();

  await user.click(screen.getByRole('checkbox', { name: strings.INCLUDE_USED_UP_ACCESSIONS }));

  expect(screen.getByRole('link', { name: 'ACC-002' })).toBeVisible();
});

it('restores a species search without filtering the accessions of another species', async () => {
  const Results = () => {
    const { speciesId } = useParams();
    return (
      <>
        <Link to='/accessions/species/10'>Species A</Link>
        <Link to='/accessions/species/11'>Species B</Link>
        <AccessionsTable
          searchResults={
            speciesId === '10'
              ? [buildRow(), buildRow({ id: '2', accessionNumber: 'ACC-002' })]
              : [buildRow({ id: '3', accessionNumber: 'ACC-003', species_id: 11 })]
          }
          speciesView={{
            accessionLink: (id) => `/accessions/${id}`,
            includeUsedUp: false,
            onIncludeUsedUpChange: () => undefined,
          }}
        />
      </>
    );
  };
  const { user } = renderWithProviders(<Results />, {
    organization: { selectedOrganization: buildOrganization({ id: ORG_ID, role: 'Contributor' }) },
    path: '/accessions/species/:speciesId',
    route: '/accessions/species/10',
  });

  await user.click(screen.getByRole('button', { name: getStrings().TABLE_TOGGLE_SEARCH }));
  await user.type(screen.getByRole('textbox', { name: getStrings().SEARCH }), 'ACC-001');
  expect(screen.queryByRole('link', { name: 'ACC-002' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('link', { name: 'Species B' }));
  expect(await screen.findByRole('link', { name: 'ACC-003' })).toBeVisible();

  await user.click(screen.getByRole('link', { name: 'Species A' }));
  expect(await screen.findByRole('link', { name: 'ACC-001' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'ACC-002' })).not.toBeInTheDocument();
});

describe('AccessionsTable range filters restored from storage', () => {
  const columnFiltersKey = `${TABLES.accessions.storageKey}_columnFilters`;

  afterEach(() => {
    localStorage.removeItem(columnFiltersKey);
  });

  it('restores a saved collection date range', async () => {
    localStorage.setItem(columnFiltersKey, JSON.stringify([{ id: 'collectedTime', value: ['2026-03-01', ''] }]));

    renderTable([
      buildRow({ collectedTime: '2026-03-10T12:00:00Z' }),
      buildRow({ id: '2', accessionNumber: 'ACC-002', collectedTime: '2026-02-25T12:00:00Z' }),
    ]);

    expect(await screen.findByRole('link', { name: 'ACC-001' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'ACC-002' })).not.toBeInTheDocument();
  });

  it('shows accessions without a count when the stored range was cleared', async () => {
    localStorage.setItem(columnFiltersKey, JSON.stringify([{ id: 'estimatedCount', value: ['', ''] }]));

    const { user } = renderTable([
      buildRow(),
      buildRow({ id: '2', accessionNumber: 'ACC-002', 'estimatedCount(raw)': 3, 'estimatedWeightGrams(raw)': 8 }),
      buildRow({ id: '3', accessionNumber: 'ACC-003', 'estimatedCount(raw)': 5, 'estimatedWeightGrams(raw)': 4 }),
    ]);

    expect(screen.getByRole('link', { name: 'ACC-001' })).toBeVisible();

    for (const [column, expectedOrder] of [
      [strings.COUNT, ['ACC-003', 'ACC-002', 'ACC-001']],
      [strings.WEIGHT_GRAMS, ['ACC-002', 'ACC-003', 'ACC-001']],
    ] as const) {
      const sort = screen.getByRole('button', { name: column });
      await user.click(sort);
      await user.click(sort);
      expect(screen.getByRole('columnheader', { name: column })).toHaveAttribute('aria-sort', 'descending');
      expect(screen.getAllByRole('link', { name: /^ACC-/ }).map((link) => link.textContent)).toEqual(expectedOrder);
    }
  });
});

describe('AccessionsTable saved page', () => {
  const pageIndexKey = 'accessions-database-table-pageIndex';
  const pageSizeKey = 'accessions-database-table-pageSize';

  afterEach(() => {
    sessionStorage.removeItem(pageIndexKey);
    localStorage.removeItem(pageSizeKey);
  });

  it('keeps the saved page when cached search results are refreshed', async () => {
    sessionStorage.setItem(pageIndexKey, '2');
    localStorage.setItem(pageSizeKey, '10');
    const cachedRows = Array.from({ length: 30 }, (_, index) =>
      buildRow({ id: String(index + 1), accessionNumber: `ACC-${String(index + 1).padStart(3, '0')}` })
    );
    const { rerender } = renderWithProviders(<AccessionsTable searchResults={cachedRows} isFetching />, {
      organization: { selectedOrganization: buildOrganization({ id: ORG_ID, role: 'Owner' }) },
    });

    await act(async () => {
      rerender(<AccessionsTable searchResults={cachedRows.map((row) => ({ ...row }))} isFetching={false} />);
      await Promise.resolve();
    });

    expect(screen.getByRole('link', { name: 'ACC-021' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'ACC-030' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'ACC-001' })).not.toBeInTheDocument();
    expect(sessionStorage.getItem(pageIndexKey)).toBe('2');
  });

  it('opens the last available page when the saved page no longer has any accessions', async () => {
    sessionStorage.setItem(pageIndexKey, '2');
    localStorage.setItem(pageSizeKey, '10');
    const rows = Array.from({ length: 21 }, (_, index) =>
      buildRow({ id: String(index + 1), accessionNumber: `ACC-${String(index + 1).padStart(3, '0')}` })
    );
    const { unmount } = renderTable(rows);
    expect(screen.getByRole('link', { name: 'ACC-021' })).toBeVisible();
    unmount();

    renderTable(rows.slice(0, -1));

    expect(await screen.findByRole('link', { name: 'ACC-020' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'ACC-001' })).not.toBeInTheDocument();
    expect(sessionStorage.getItem(pageIndexKey)).toBe('1');
  });
});

describe('AccessionsTable status filter', () => {
  const columnFiltersKey = `${TABLES.accessions.storageKey}_columnFilters`;

  const localizedRows = () => [
    buildRow({ id: '1', accessionNumber: 'ACC-001', state: 'Stocké', 'state(raw)': 'In Storage' }),
    buildRow({ id: '2', accessionNumber: 'ACC-002', state: 'Séchage', 'state(raw)': 'Drying' }),
  ];

  afterEach(() => {
    localStorage.removeItem(columnFiltersKey);
  });

  it('matches rows by raw status when the displayed status is localized', async () => {
    localStorage.setItem(columnFiltersKey, JSON.stringify([{ id: 'state', value: ['In Storage'] }]));

    renderTable(localizedRows());

    expect(await screen.findByRole('link', { name: 'ACC-001' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'ACC-002' })).not.toBeInTheDocument();
  });

  it('discards a status filter saved as a localized label instead of hiding every row', async () => {
    localStorage.setItem(columnFiltersKey, JSON.stringify([{ id: 'state', value: ['Stocké'] }]));

    renderTable(localizedRows());

    expect(await screen.findByRole('link', { name: 'ACC-001' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'ACC-002' })).toBeVisible();
  });

  it('applies the status filter from the dashboard over a stale localized filter', async () => {
    localStorage.setItem(columnFiltersKey, JSON.stringify([{ id: 'state', value: ['Stocké'] }]));

    renderTable(localizedRows(), 'Owner', '/seeds/accessions?accessions_filter_state=Drying');

    await waitFor(() => expect(screen.queryByRole('link', { name: 'ACC-001' })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'ACC-002' })).toBeVisible();
  });

  it('shows dashboard drilldown rows without applying the saved table filters', async () => {
    localStorage.setItem(columnFiltersKey, JSON.stringify([{ id: 'state', value: ['In Storage'] }]));
    const rows = [buildRow({ state: 'Processing' })];

    const { user } = renderWithProviders(
      <>
        <Link to='/accessions'>Clear dashboard drilldown</Link>
        <AccessionsTable searchResults={rows} />
      </>,
      { route: '/accessions?stage=Processing' }
    );

    expect(await screen.findByRole('link', { name: 'ACC-001' })).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'Clear dashboard drilldown' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'ACC-001' })).not.toBeInTheDocument());
  });
});

describe('AccessionsTable bulk withdrawal', () => {
  it('shows no selection for a contributor', async () => {
    // Contributors cannot edit accessions, so the withdrawal entry point must stay hidden.
    renderTable([buildRow({ id: '1' }), buildRow({ id: '2', accessionNumber: 'ACC-002' })], 'Contributor');

    expect(await screen.findByRole('link', { name: 'ACC-001' })).toBeVisible();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: strings.WITHDRAW })).not.toBeInTheDocument();
  });

  it('shows the species banner and enables the Withdraw button when same-species rows are selected', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', accessionNumber: 'ACC-001', species_id: 10, speciesName: 'Acacia koa' }),
      buildRow({ id: '2', accessionNumber: 'ACC-002', species_id: 10, speciesName: 'Acacia koa' }),
    ]);

    await user.click(screen.getByRole('checkbox', { name: getStrings().TABLE_SELECT_ALL_ROWS }));

    expect(
      screen.getByText(strings.formatString(strings.BULK_WITHDRAW_SPECIES_BANNER, 'Acacia koa').toString())
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeEnabled();
  });

  it('blocks withdrawal when the selected rows are of different species', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', accessionNumber: 'ACC-001', species_id: 10, speciesName: 'Acacia koa' }),
      buildRow({ id: '2', accessionNumber: 'ACC-002', species_id: 20, speciesName: 'Metrosideros polymorpha' }),
    ]);

    await user.click(screen.getByRole('checkbox', { name: getStrings().TABLE_SELECT_ALL_ROWS }));

    expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeDisabled();
    expect(
      screen.queryByText(strings.formatString(strings.BULK_WITHDRAW_SPECIES_BANNER, 'Acacia koa').toString())
    ).not.toBeInTheDocument();
  });

  it('blocks withdrawal for different legacy species without species IDs', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', accessionNumber: 'ACC-001', species_id: undefined, speciesName: 'Acacia koa' }),
      buildRow({
        id: '2',
        accessionNumber: 'ACC-002',
        species_id: undefined,
        speciesName: 'Metrosideros polymorpha',
      }),
    ]);

    await user.click(screen.getByRole('checkbox', { name: getStrings().TABLE_SELECT_ALL_ROWS }));

    expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeDisabled();
  });

  it('explains that an accession is unavailable until it is checked in', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', accessionNumber: 'ACC-001', species_id: 10, speciesName: 'Acacia koa', state: 'In Storage' }),
      buildRow({
        id: '2',
        accessionNumber: 'ACC-002',
        species_id: 10,
        speciesName: 'Acacia koa',
        state: 'Awaiting Check-In',
      }),
    ]);

    // Awaiting Check-In accessions can't be withdrawn, so their checkbox is disabled up front.
    const rowCheckboxes = screen.getAllByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW });
    expect(rowCheckboxes[0]).toBeEnabled();
    expect(rowCheckboxes[1]).toBeDisabled();

    await user.hover(screen.getByLabelText(strings.WITHDRAW_ACCESSION_AWAITING_CHECK_IN));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(strings.WITHDRAW_ACCESSION_AWAITING_CHECK_IN);
  });

  it('explains that a checked-in accession without quantity is unavailable', async () => {
    const { user } = renderTable([
      buildRow({
        id: '1',
        accessionNumber: 'ACC-001',
        state: 'In Storage',
        'remainingQuantity(raw)': undefined,
      }),
    ]);

    const checkbox = screen.getByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW });
    expect(checkbox).toBeDisabled();

    await user.hover(screen.getByLabelText(strings.WITHDRAW_ACCESSION_NO_QUANTITY));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(strings.WITHDRAW_ACCESSION_NO_QUANTITY);
  });

  it('explains that a checked-in accession with zero remaining quantity is unavailable', async () => {
    const { user } = renderTable([
      buildRow({
        id: '1',
        accessionNumber: 'ACC-001',
        state: 'In Storage',
        'remainingQuantity(raw)': '0',
      }),
    ]);

    expect(screen.getByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW })).toBeDisabled();

    await user.hover(screen.getByLabelText(strings.WITHDRAW_ACCESSION_NO_QUANTITY));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(strings.WITHDRAW_ACCESSION_NO_QUANTITY);
  });

  it('explains that a used-up accession is unavailable', async () => {
    const { user } = renderTable([buildRow({ id: '1', accessionNumber: 'ACC-001', state: 'Used Up' })]);

    const checkbox = screen.getByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW });
    expect(checkbox).toBeDisabled();

    await user.hover(screen.getByLabelText(strings.WITHDRAW_ACCESSION_USED_UP));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(strings.WITHDRAW_ACCESSION_USED_UP);
  });

  it('disables different-species checkboxes once a row is selected', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', accessionNumber: 'ACC-001', species_id: 10, speciesName: 'Acacia koa' }),
      buildRow({ id: '2', accessionNumber: 'ACC-002', species_id: 10, speciesName: 'Acacia koa' }),
      buildRow({ id: '3', accessionNumber: 'ACC-003', species_id: 20, speciesName: 'Metrosideros polymorpha' }),
    ]);

    const rowCheckboxes = screen.getAllByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW });
    await user.click(rowCheckboxes[0]);

    const after = screen.getAllByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW });
    // Same-species row stays selectable; the different-species row is disabled.
    expect(after[1]).toBeEnabled();
    expect(after[2]).toBeDisabled();
  });

  it('disables a different legacy species without a species ID once a row is selected', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', accessionNumber: 'ACC-001', species_id: undefined, speciesName: 'Acacia koa' }),
      buildRow({
        id: '2',
        accessionNumber: 'ACC-002',
        species_id: undefined,
        speciesName: 'Metrosideros polymorpha',
      }),
    ]);

    const rowCheckboxes = screen.getAllByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW });
    await user.click(rowCheckboxes[0]);

    expect(screen.getAllByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW })[1]).toBeDisabled();
  });

  it('keeps the species banner while selecting additional same-species rows', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', accessionNumber: 'ACC-001', species_id: 10, speciesName: 'Acacia koa' }),
      buildRow({ id: '2', accessionNumber: 'ACC-002', species_id: 10, speciesName: 'Acacia koa' }),
    ]);

    const bannerText = strings.formatString(strings.BULK_WITHDRAW_SPECIES_BANNER, 'Acacia koa').toString();
    const rowCheckboxes = screen.getAllByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW });

    await user.click(rowCheckboxes[0]);
    expect(screen.getByText(bannerText)).toBeInTheDocument();

    await user.click(rowCheckboxes[1]);
    // The banner persists as more same-species rows are added, not only after the first.
    expect(screen.getByText(bannerText)).toBeInTheDocument();
  });
});
