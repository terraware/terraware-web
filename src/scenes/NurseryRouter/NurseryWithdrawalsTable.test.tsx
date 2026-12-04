import React from 'react';

import { rstest } from '@rstest/core';
import { getStrings } from '@terraware/web-components';
import { screen, waitFor, within } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';

import { APP_PATHS } from 'src/constants';
import { WithdrawalCustomPurposePayload } from 'src/queries/generated/withdrawalCustomPurposes';
import NurseryWithdrawalsTable from 'src/scenes/NurseryRouter/NurseryWithdrawalsTable';
import strings from 'src/strings';
import {
  buildOrganization,
  buildUser,
  captureRequests,
  mockGet,
  mockPost,
  renderWithProviders,
  server,
} from 'src/test-utils';

const CUSTOM_PURPOSES_URL = '/api/v1/withdrawalCustomPurposes';
const SEARCH_URL = '/api/v1/search';
const EMPTY_FILTER_OPTIONS = {
  facility_name: { values: [] },
  destinationName: { values: [] },
  stratumNames: { values: [] },
  substratumShortNames: { values: [] },
  batchWithdrawals_batch_species_scientificName: { values: [] },
};

const SALE = { id: 7, name: 'Sale', isArchived: false };
const RESEARCH_ARCHIVED = { id: 8, name: 'Research', isArchived: true };

const otherLabel = (name: string) => strings.formatString(strings.OTHER_COLON_X, name) as string;

type SearchRow = Record<string, unknown>;
type SearchBody = { search: { children: { operation: string }[] } };

const buildWithdrawalRow = (overrides: SearchRow = {}): SearchRow => ({
  id: '1',
  withdrawnDate: '2026-03-14',
  'purpose(raw)': 'Dead',
  facility_name: 'North Nursery',
  'totalWithdrawn(raw)': '5',
  batchWithdrawals: [
    {
      batch_species_scientificName: 'Acacia koa',
      'activeGrowthQuantityWithdrawn(raw)': '0',
      'germinatingQuantityWithdrawn(raw)': '0',
      'hardeningOffQuantityWithdrawn(raw)': '0',
      'readyQuantityWithdrawn(raw)': '5',
    },
  ],
  ...overrides,
});

/**
 * Everything the withdrawals page loads on mount. Only the main search is interesting here; the
 * rest is the table's surrounding furniture (saved views, projects, filter values, row count).
 * Search bodies are kept parsed, so a test can read the latest one as often as it needs to.
 */
const mockWithdrawalsPage = ({
  customPurposes = [SALE, RESEARCH_ARCHIVED],
  results = [] as SearchRow[],
}: { customPurposes?: WithdrawalCustomPurposePayload[]; results?: SearchRow[] } = {}) => {
  const searches: SearchBody[] = [];
  const customPurposeUrls: string[] = [];

  server.use(
    http.post(SEARCH_URL, async ({ request }) => {
      searches.push((await request.json()) as SearchBody);
      return HttpResponse.json({ status: 'ok', results });
    }),
    http.post('/api/v1/search/values', () => HttpResponse.json({ status: 'ok', results: EMPTY_FILTER_OPTIONS })),
    http.post('/api/v1/search/count', () => HttpResponse.json({ status: 'ok', count: results.length })),
    http.get(CUSTOM_PURPOSES_URL, ({ request }) => {
      customPurposeUrls.push(request.url);
      return HttpResponse.json({ status: 'ok', customPurposes });
    })
  );
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/planting-seasons', { seasons: [] });
  mockGet('/api/v1/users/me', { user: {} });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });

  return { searches, customPurposeUrls };
};

// The table persists its filters and view to localStorage, which the harness does not clear, so a
// filter one test applied would still be applied in the next.
beforeEach(() => {
  localStorage.clear();
  mockGet(CUSTOM_PURPOSES_URL, { customPurposes: [] });
});

const showFilters = async (user: UserEvent) => {
  await screen.findByRole('table');
  await user.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
};

const openPurposeFilter = async (user: UserEvent) => {
  await showFilters(user);
  await user.click(screen.getByRole('combobox', { name: `Filter by ${strings.PURPOSE}` }));
  return screen.findByRole('listbox');
};

const chooseFilterOption = async (user: UserEvent, listbox: HTMLElement, label: string) => {
  await user.click(within(listbox).getByRole('option', { name: label }));
};

/** The condition the purpose filter contributes to the search, whatever else is being filtered. */
const purposeCondition = (searches: SearchBody[]) =>
  searches[searches.length - 1]?.search.children.find((child) => child.operation === 'or');

describe('NurseryWithdrawalsTable purpose filter', () => {
  it('offers every saved custom purpose, including archived ones', async () => {
    const { customPurposeUrls } = mockWithdrawalsPage();
    const { user } = renderWithProviders(<NurseryWithdrawalsTable />);

    const listbox = await openPurposeFilter(user);

    expect(within(listbox).getByRole('option', { name: otherLabel('Sale') })).toBeInTheDocument();
    // A purpose that was archived is gone from the withdrawal form but still sits on past
    // withdrawals, which would be unreachable if the history filter dropped it too.
    expect(within(listbox).getByRole('option', { name: otherLabel('Research') })).toBeInTheDocument();
    expect(new URL(customPurposeUrls[0]).searchParams.get('includeArchived')).toBe('true');

    expect(within(listbox).getByRole('option', { name: strings.DEAD })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: strings.OTHER })).toBeInTheDocument();
  });

  it('searches for the one custom purpose the user picked', async () => {
    const { searches } = mockWithdrawalsPage();
    const { user } = renderWithProviders(<NurseryWithdrawalsTable />);

    const listbox = await openPurposeFilter(user);
    await chooseFilterOption(user, listbox, otherLabel('Sale'));

    await waitFor(() =>
      expect(purposeCondition(searches)).toEqual({
        operation: 'or',
        children: [{ operation: 'field', field: 'customPurpose', type: 'Exact', values: ['Sale'] }],
      })
    );
  });

  it('leaves the custom purposes to the server when the user picks Other', async () => {
    const { searches } = mockWithdrawalsPage();
    const { user } = renderWithProviders(<NurseryWithdrawalsTable />);

    const listbox = await openPurposeFilter(user);
    await chooseFilterOption(user, listbox, strings.OTHER);

    // Other means every Other withdrawal, named or not, so the names must not narrow it.
    await waitFor(() =>
      expect(purposeCondition(searches)).toEqual({
        operation: 'or',
        children: [{ operation: 'field', field: 'purpose(raw)', type: 'Exact', values: ['Other'] }],
      })
    );
  });

  it('asks for withdrawals matching any of a mixed selection', async () => {
    const { searches } = mockWithdrawalsPage();
    const { user } = renderWithProviders(<NurseryWithdrawalsTable />);

    const listbox = await openPurposeFilter(user);
    await chooseFilterOption(user, listbox, strings.DEAD);
    await chooseFilterOption(user, listbox, otherLabel('Sale'));

    // One OR, not two conditions that would exclude each other.
    await waitFor(() =>
      expect(purposeCondition(searches)).toEqual({
        operation: 'or',
        children: [
          { operation: 'field', field: 'purpose(raw)', type: 'Exact', values: ['Dead'] },
          { operation: 'field', field: 'customPurpose', type: 'Exact', values: ['Sale'] },
        ],
      })
    );
  });
});

describe('NurseryWithdrawalsTable restoring a saved purpose filter', () => {
  const persistFilter = (values: string[]) =>
    localStorage.setItem('nursery-withdrawals-table_columnFilters', JSON.stringify([{ id: 'purpose', value: values }]));

  it('keeps searching for a saved custom purpose that this organization still has', async () => {
    persistFilter([`customPurpose:${SALE.id}`]);
    const { searches } = mockWithdrawalsPage();
    renderWithProviders(<NurseryWithdrawalsTable />);

    await screen.findByRole('table');

    await waitFor(() =>
      expect(purposeCondition(searches)).toEqual({
        operation: 'or',
        children: [{ operation: 'field', field: 'customPurpose', type: 'Exact', values: ['Sale'] }],
      })
    );
  });

  // The filter is stored per table, not per organization, and the server rejects a purpose it does
  // not know: every search and export would fail until the user noticed and cleared the filter.
  it('drops a saved custom purpose that this organization does not have', async () => {
    persistFilter(['customPurpose:999']);
    const { searches } = mockWithdrawalsPage();
    renderWithProviders(<NurseryWithdrawalsTable />);

    await screen.findByRole('table');

    await waitFor(() => expect(searches.length).toBeGreaterThan(0));
    await waitFor(() => expect(purposeCondition(searches)).toBeUndefined());
  });

  // Earlier versions of this page stored the translated label.
  it('still understands a built-in purpose saved under its label', async () => {
    persistFilter([strings.DEAD]);
    const { searches } = mockWithdrawalsPage();
    renderWithProviders(<NurseryWithdrawalsTable />);

    await screen.findByRole('table');

    await waitFor(() =>
      expect(purposeCondition(searches)).toEqual({
        operation: 'or',
        children: [{ operation: 'field', field: 'purpose(raw)', type: 'Exact', values: ['Dead'] }],
      })
    );
  });
});

describe('NurseryWithdrawalsTable purpose column', () => {
  it('names an Other withdrawal by the purpose it was given', async () => {
    mockWithdrawalsPage({
      results: [buildWithdrawalRow({ 'purpose(raw)': 'Other', customPurpose: 'Sale' })],
    });
    renderWithProviders(<NurseryWithdrawalsTable />);

    expect(await screen.findByText(otherLabel('Sale'))).toBeInTheDocument();
  });

  it('falls back to Other for a withdrawal that was never named', async () => {
    mockWithdrawalsPage({ results: [buildWithdrawalRow({ 'purpose(raw)': 'Other' })] });
    renderWithProviders(<NurseryWithdrawalsTable />);

    const row = await screen.findByRole('row', { name: /Acacia koa/ });
    expect(within(row).getByText(strings.OTHER)).toBeInTheDocument();
  });

  /**
   * The download is an anchor carrying a data: URI, so the file the user ends up with is whatever
   * that anchor holds when it is clicked.
   */
  it('names the purpose the same way in the exported file', async () => {
    const downloads: string[] = [];
    const click = rstest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      downloads.push(decodeURIComponent((this.getAttribute('href') ?? '').replace(/^data:[^,]*,/, '')));
    });

    try {
      mockWithdrawalsPage({
        results: [buildWithdrawalRow({ 'purpose(raw)': 'Other', customPurpose: 'Sale' })],
      });
      const { user } = renderWithProviders(<NurseryWithdrawalsTable />);

      await screen.findByRole('table');
      await user.click(screen.getByRole('button', { name: strings.EXPORT }));

      await waitFor(() => expect(downloads).toHaveLength(1));
      expect(downloads[0]).toContain(otherLabel('Sale'));
    } finally {
      click.mockRestore();
    }
  });
});

it('shows valid V2 filter choices when the API returns null options', async () => {
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: { editableTableV2: true } });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/planting-seasons', { seasons: [] });
  mockPost('/api/v1/search/count', { count: 2 });
  const requests = captureRequests('post', '/api/v1/search', { results: [] });
  mockPost('/api/v1/search/values', {
    status: 'ok',
    results: {
      facility_name: { values: ['Main Nursery'], partial: false, sortValues: null },
      destinationName: { values: ['Restoration Site', '  ', null], partial: false, sortValues: null },
      stratumNames: { values: ['North Stratum', null], partial: false, sortValues: null },
      substratumShortNames: { values: ['A1', null], partial: false, sortValues: null },
      batchWithdrawals_batch_species_scientificName: { values: ['Acacia koa'], partial: false, sortValues: null },
    },
  });
  const { user } = renderWithProviders(<NurseryWithdrawalsTable />, {
    organization: { selectedOrganization: buildOrganization({ id: 1 }) },
  });
  const { FILTER, TABLE_TOGGLE_FILTERS } = getStrings();

  await waitFor(() => expect(requests.length).toBeGreaterThan(0));
  await user.click(await screen.findByRole('button', { name: TABLE_TOGGLE_FILTERS }));
  await user.click(await screen.findByRole('combobox', { name: `${FILTER}: ${strings.TO_STRATUM}` }));
  expect(await screen.findByRole('option', { name: 'North Stratum' })).toBeInTheDocument();
  expect(screen.getAllByRole('option')).toHaveLength(1);
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('combobox', { name: `${FILTER}: ${strings.DESTINATION}` }));
  expect(screen.getByRole('option', { name: 'Restoration Site' })).toBeInTheDocument();
  expect(screen.getAllByRole('option')).toHaveLength(1);
});

it('applies the planting date from the URL to both V2 list and export requests', async () => {
  const date = '2025-02-01';
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: { editableTableV2: true } });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/planting-seasons', { seasons: [] });
  mockPost('/api/v1/search/count', { count: 23 });
  mockPost('/api/v1/search/values', { results: EMPTY_FILTER_OPTIONS });
  const requests = captureRequests('post', '/api/v1/search', { results: [] });
  const { user } = renderWithProviders(<NurseryWithdrawalsTable />, {
    route: `${APP_PATHS.NURSERY_WITHDRAWALS}?plantingDate=${date}`,
    organization: { selectedOrganization: buildOrganization({ id: 1 }) },
  });

  const dateCriteria = {
    operation: 'field',
    field: 'plantingDateRequest_date',
    type: 'Range',
    values: [date, date],
  };
  const expectRequest = async (count: number) => {
    await waitFor(async () => {
      const bodies = await Promise.all(requests.map((request) => request.clone().json()));
      expect(bodies).toContainEqual(
        expect.objectContaining({
          count,
          search: expect.objectContaining({ children: expect.arrayContaining([dateCriteria]) }),
        })
      );
    });
  };

  await expectRequest(100);
  await user.click(screen.getByRole('button', { name: /show.*hide filters/i }));
  const { FILTER, MIN } = getStrings();
  const minField = within(await screen.findByRole('group', { name: `${FILTER}: ${strings.PLANTING_DATE} ${MIN}` }));
  expect(minField.getByRole('spinbutton', { name: 'Month' })).toHaveTextContent('02');
  expect(minField.getByRole('spinbutton', { name: 'Day' })).toHaveTextContent('01');
  expect(minField.getByRole('spinbutton', { name: 'Year' })).toHaveTextContent('2025');
  await user.click(screen.getByRole('button', { name: strings.EXPORT }));
  await expectRequest(23);
});

it.each([false, true])('starts a new search on page one from page three (V2: %s)', async (editableTableV2) => {
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: { editableTableV2 } });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/planting-seasons', { seasons: [] });
  mockPost('/api/v1/search/count', { count: 250 });
  mockPost('/api/v1/search/values', { results: EMPTY_FILTER_OPTIONS });
  const requests = captureRequests('post', '/api/v1/search', { results: [] });
  const { user } = renderWithProviders(<NurseryWithdrawalsTable />, {
    organization: { selectedOrganization: buildOrganization({ id: 1 }) },
  });
  const nextPage = () => screen.getByRole('button', { name: /next page/i });
  const waitForPage = (cursor: string, term?: string) =>
    waitFor(async () => {
      const bodies = await Promise.all(requests.map((request) => request.clone().json()));
      expect(
        bodies.filter((body) => !term || JSON.stringify(body.search).includes(term)).map((body) => body.cursor)
      ).toContain(cursor);
    });

  await waitFor(() => expect(nextPage()).toBeEnabled());
  await user.click(nextPage());
  await waitForPage('100');
  await user.click(nextPage());
  await waitForPage('200');
  await user.click(screen.getByRole('button', { name: /show.*hide search/i }));
  await user.type(screen.getByPlaceholderText(/search/i), 'koa');
  await waitForPage('0', 'koa');
});

afterEach(() => localStorage.clear());
