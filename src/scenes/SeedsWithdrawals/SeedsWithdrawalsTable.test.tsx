import React from 'react';

import { rstest } from '@rstest/core';
import { getStrings } from '@terraware/web-components';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent, { UserEvent } from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';

import { WithdrawalCustomPurposePayload } from 'src/queries/generated/withdrawalCustomPurposes';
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

import SeedsWithdrawalsTable from './SeedsWithdrawalsTable';

const ORG_ID = 1;

// Mirrors EXPORT_PAGE_SIZE in the component, which is what marks a request as part of an export.
const EXPORT_PAGE_SIZE = 1000;

// The search term is debounced before it reaches a request, so polling for one has to outlast
// that debounce on a loaded machine.
const WAIT_FOR_REQUEST_MS = 5000;

/** Cursors of the captured search requests whose criteria contain `term`, oldest first. */
const cursorsFor = async (requests: Request[], term: string): Promise<(string | undefined)[]> => {
  const bodies = (await Promise.all(requests.map((request) => request.clone().json()))) as {
    cursor?: string;
    search: unknown;
  }[];
  return bodies.filter((body) => JSON.stringify(body.search).includes(term)).map((body) => body.cursor);
};

type SeedWithdrawalSearchResult = Record<string, string>;

const buildSearchResult = (overrides: Partial<SeedWithdrawalSearchResult> = {}): SeedWithdrawalSearchResult => ({
  id: '7',
  accession_id: '42',
  accession_accessionNumber: 'ACC-001',
  accession_species_scientificName: 'Acacia koa',
  accession_facility_name: 'Main Seed Bank',
  accession_project_name: 'Hawaii Restoration',
  date: '2026-03-14',
  destination: '',
  batch_facility_name: 'Kigali Nursery',
  notes: 'Shipped in two boxes',
  'purpose(raw)': 'Nursery',
  'quantity(raw)': '500',
  'units(raw)': 'Seeds',
  withdrawnBy_firstName: 'Ada',
  withdrawnBy_lastName: 'Lovelace',
  'estimatedCount(raw)': '480',
  'estimatedWeightQuantity(raw)': '12',
  'estimatedWeightUnits(raw)': 'Grams',
  ...overrides,
});

const renderTable = (results: SeedWithdrawalSearchResult[], customPurposes: WithdrawalCustomPurposePayload[] = []) => {
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/withdrawalCustomPurposes', { customPurposes });
  mockPost('/api/v1/search', { results });
  mockPost('/api/v1/search/count', { count: results.length });
  mockPost('/api/v1/search/values', {
    results: {
      accession_species_scientificName: { values: ['Acacia koa'] },
      accession_facility_name: { values: ['Main Seed Bank'] },
      destination: { values: ['Kigali Nursery'] },
      batch_facility_name: { values: ['Kigali Nursery'] },
    },
  });

  return renderWithProviders(<SeedsWithdrawalsTable />, {
    organization: { selectedOrganization: buildOrganization({ id: ORG_ID }) },
  });
};

beforeEach(() => {
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
});

describe('SeedsWithdrawalsTable', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('shows the withdrawal columns in order, with the optional ones hidden', async () => {
    renderTable([buildSearchResult()]);

    expect(await screen.findByRole('cell', { name: 'Acacia koa' })).toBeVisible();

    const expectedHeaders = [
      strings.DATE,
      strings.ACCESSION,
      strings.SPECIES,
      strings.PURPOSE,
      strings.FROM_SEED_BANK,
      strings.QUANTITY,
      strings.DESTINATION,
      strings.WITHDRAWN_BY,
    ];
    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(expectedHeaders.length);
    expectedHeaders.forEach((label, index) => {
      expect(within(headers[index]).getByText(label)).toBeVisible();
    });

    [strings.ESTIMATED_SEED_COUNT, strings.ESTIMATED_WEIGHT, strings.PROJECT, strings.NOTES].forEach((label) => {
      expect(screen.queryByRole('columnheader', { name: new RegExp(label) })).not.toBeInTheDocument();
    });
    expect(screen.queryByText('Hawaii Restoration')).not.toBeInTheDocument();
    expect(screen.queryByText('Shipped in two boxes')).not.toBeInTheDocument();
  });

  it('links the date to the withdrawal details and the accession number to the accession', async () => {
    renderTable([buildSearchResult()]);

    expect(await screen.findByRole('link', { name: '2026-03-14' })).toHaveAttribute('href', '/seeds/withdrawals/7');
    expect(screen.getByRole('link', { name: 'ACC-001' })).toHaveAttribute('href', '/accessions/42');
  });

  it('names the destination nursery in the destination column, leaving the purpose on its own', async () => {
    renderTable([
      buildSearchResult({ 'purpose(raw)': 'Nursery', destination: '', batch_facility_name: 'Kigali Nursery' }),
      buildSearchResult({
        accession_accessionNumber: 'ACC-002',
        'purpose(raw)': 'Viability Testing',
        destination: 'Lab bench 3',
        batch_id: '',
        batch_facility_name: '',
      }),
    ]);

    expect(await screen.findByRole('cell', { name: 'Kigali Nursery' })).toBeVisible();
    expect(screen.getByRole('cell', { name: strings.NURSERY })).toBeVisible();
    expect(screen.getByRole('cell', { name: strings.VIABILITY_TESTING })).toBeVisible();
    expect(screen.getByRole('cell', { name: 'Lab bench 3' })).toBeVisible();
  });

  it('shows the recorded quantity with the unit it was withdrawn in', async () => {
    renderTable([
      buildSearchResult({ 'quantity(raw)': '500', 'units(raw)': 'Seeds' }),
      buildSearchResult({
        accession_accessionNumber: 'ACC-002',
        'quantity(raw)': '12',
        'units(raw)': 'Grams',
      }),
    ]);

    expect(await screen.findByRole('cell', { name: `500 ${strings.CT}` })).toBeVisible();
    expect(screen.getByRole('cell', { name: `12 ${strings.G}` })).toBeVisible();
  });

  it('shows the empty state when there are no withdrawals', async () => {
    renderTable([]);

    expect(await screen.findByText('No records to display')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('leaves the displayed page alone when exporting', async () => {
    const pageRows = [buildSearchResult()];
    const exportOnlyRow = buildSearchResult({ accession_accessionNumber: 'ACC-EXPORT-ONLY' });
    const exportRequestCount = { value: 0 };

    mockGet('/api/v1/projects', { projects: [] });
    mockGet('/api/v1/withdrawalCustomPurposes', { customPurposes: [] });
    mockPost('/api/v1/search/count', { count: 2 });
    mockPost('/api/v1/search/values', {
      results: {
        accession_species_scientificName: { values: ['Acacia koa'] },
        accession_facility_name: { values: ['Main Seed Bank'] },
        destination: { values: ['Kigali Nursery'] },
        batch_facility_name: { values: ['Kigali Nursery'] },
      },
    });
    server.use(
      http.post('/api/v1/search', async ({ request }) => {
        const body = (await request.json()) as { count?: number };
        const isExport = body.count === EXPORT_PAGE_SIZE;
        if (isExport) {
          exportRequestCount.value += 1;
        }
        return HttpResponse.json({
          status: 'ok',
          results: isExport ? [...pageRows, exportOnlyRow] : pageRows,
        });
      })
    );

    renderWithProviders(<SeedsWithdrawalsTable />, {
      organization: { selectedOrganization: buildOrganization({ id: ORG_ID }) },
    });

    expect(await screen.findByRole('cell', { name: 'ACC-001' })).toBeVisible();
    expect(screen.queryByText('ACC-EXPORT-ONLY')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: strings.EXPORT }));
    await waitFor(() => expect(exportRequestCount.value).toBe(1));

    expect(screen.queryByText('ACC-EXPORT-ONLY')).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'ACC-001' })).toBeVisible();
  });
  it('gives the text columns a filter input, and leaves quantity unfiltered', async () => {
    renderTable([buildSearchResult()]);

    expect(await screen.findByRole('cell', { name: 'Acacia koa' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: /show.*hide filters/i }));

    expect(screen.getByPlaceholderText(new RegExp(strings.ACCESSION, 'i'))).toBeVisible();

    expect(screen.queryByPlaceholderText(new RegExp(strings.QUANTITY, 'i'))).not.toBeInTheDocument();
  });

  it('sends an open-ended server date range from the V2 filter', async () => {
    mockGet('/api/v1/users/me/preferences', { preferences: { editableTableV2: true } });
    const results = [buildSearchResult()];
    const { user } = renderTable(results);
    await screen.findByRole('cell', { name: 'Acacia koa' });
    await user.click(screen.getByRole('button', { name: /show.*hide filters/i }));
    const { FILTER, MIN } = getStrings();
    const dateField = within(await screen.findByRole('group', { name: `${FILTER}: ${strings.DATE} ${MIN}` }));
    const requests = captureRequests('post', '/api/v1/search', { results });
    await user.click(dateField.getByRole('spinbutton', { name: 'Month' }));
    await user.keyboard('02012025');
    await waitFor(async () => {
      const bodies = await Promise.all(requests.map((request) => request.clone().json()));
      expect(bodies).toContainEqual(
        expect.objectContaining({
          search: expect.objectContaining({
            children: expect.arrayContaining([
              { operation: 'field', field: 'date', type: 'Range', values: ['2025-02-01', '9999-12-31'] },
            ]),
          }),
        })
      );
    });
  });

  it.each([false, true])('returns to page one and keeps active search visible (V2: %s)', async (editableTableV2) => {
    mockGet('/api/v1/users/me/preferences', { preferences: { editableTableV2 } });
    mockGet('/api/v1/projects', { projects: [] });
    mockGet('/api/v1/withdrawalCustomPurposes', { customPurposes: [] });
    mockPost('/api/v1/search/count', { count: 250 });
    mockPost('/api/v1/search/values', {
      results: {
        accession_species_scientificName: { values: ['Acacia koa'] },
        accession_facility_name: { values: ['Main Seed Bank'] },
        destination: { values: ['Kigali Nursery'] },
      },
    });
    const requests = captureRequests('post', '/api/v1/search', { results: [buildSearchResult()] });

    const { user } = renderWithProviders(<SeedsWithdrawalsTable />, {
      organization: { selectedOrganization: buildOrganization({ id: ORG_ID }) },
    });

    const nextPageLabel = editableTableV2 ? 'Next page' : 'Go to next page';
    await waitFor(() => expect(screen.getByRole('button', { name: nextPageLabel })).toBeEnabled());
    expect(await screen.findByRole('cell', { name: 'Acacia koa' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: nextPageLabel }));
    await waitFor(async () => expect(await cursorsFor(requests, '')).toContain('100'), {
      timeout: WAIT_FOR_REQUEST_MS,
    });

    const searchToggle = screen.getByRole('button', { name: /show.*hide search/i });
    await user.click(searchToggle);
    const search = screen.getByPlaceholderText('Search');
    await user.type(search, 'koa');

    await waitFor(
      async () => {
        const cursors = await cursorsFor(requests, 'koa');
        expect(cursors.length).toBeGreaterThan(0);
        expect(Number(cursors[cursors.length - 1] ?? 0)).toBe(0);
      },
      { timeout: WAIT_FOR_REQUEST_MS }
    );
    expect(searchToggle).toBeDisabled();
    expect(search).toBeVisible();
  });
  it('follows the response cursor so a capped export still gets every row', async () => {
    // The search service caps the export at one row per request and hands back a cursor.
    const exportCursors: (string | undefined)[] = [];
    server.use(
      http.post('/api/v1/search', async ({ request }) => {
        const body = (await request.json()) as { count?: number; cursor?: string };
        if (body.count !== EXPORT_PAGE_SIZE) {
          return HttpResponse.json({ status: 'ok', results: [buildSearchResult()] });
        }
        exportCursors.push(body.cursor);
        return body.cursor === '1'
          ? HttpResponse.json({
              status: 'ok',
              results: [buildSearchResult({ accession_accessionNumber: 'ACC-SECOND-PAGE' })],
            })
          : HttpResponse.json({
              status: 'ok',
              cursor: '1',
              results: [buildSearchResult({ accession_accessionNumber: 'ACC-FIRST-PAGE' })],
            });
      })
    );

    mockGet('/api/v1/projects', { projects: [] });
    mockGet('/api/v1/withdrawalCustomPurposes', { customPurposes: [] });
    mockPost('/api/v1/search/count', { count: 2 });
    mockPost('/api/v1/search/values', {
      results: {
        accession_species_scientificName: { values: ['Acacia koa'] },
        accession_facility_name: { values: ['Main Seed Bank'] },
        destination: { values: ['Kigali Nursery'] },
      },
    });

    renderWithProviders(<SeedsWithdrawalsTable />, {
      organization: { selectedOrganization: buildOrganization({ id: ORG_ID }) },
    });

    expect(await screen.findByRole('cell', { name: 'Acacia koa' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: strings.EXPORT }));

    await waitFor(() => expect(exportCursors).toEqual([undefined, '1']), { timeout: WAIT_FOR_REQUEST_MS });
  });
  it('shows who withdrew, and the estimates once unhidden', async () => {
    renderTable([buildSearchResult()]);

    expect(await screen.findByRole('cell', { name: 'Ada Lovelace' })).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: /show.*hide columns/i }));
    await userEvent.click(await screen.findByRole('switch', { name: new RegExp(strings.ESTIMATED_SEED_COUNT) }));
    await userEvent.click(screen.getByRole('switch', { name: new RegExp(strings.ESTIMATED_WEIGHT) }));
    await userEvent.keyboard('{Escape}');

    expect(await screen.findByRole('cell', { name: '480' })).toBeVisible();
    expect(screen.getByRole('cell', { name: `12 ${strings.G}` })).toBeVisible();
  });
  it('leaves the purpose as plain text, with the batch and test reached from the details page', async () => {
    renderTable([
      buildSearchResult({
        id: '7',
        'purpose(raw)': 'Viability Testing',
        viabilityTest_id: '77',
        destination: '',
        batch_id: '',
        batch_facility_name: '',
      }),
      buildSearchResult({
        id: '8',
        accession_accessionNumber: 'ACC-002',
        'purpose(raw)': 'Nursery',
        destination: '',
        batch_id: '31',
        batch_facility_name: 'Kigali Nursery',
      }),
    ]);

    expect(await screen.findByRole('cell', { name: strings.VIABILITY_TESTING })).toBeVisible();
    expect(screen.getByRole('cell', { name: strings.NURSERY })).toBeVisible();
    [strings.VIABILITY_TESTING, strings.NURSERY, 'Kigali Nursery'].forEach((name) => {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
    });
  });
});

const CUSTOM_PURPOSES_URL = '/api/v1/withdrawalCustomPurposes';

const SALE: WithdrawalCustomPurposePayload = { id: 7, name: 'Sale', isArchived: false };
const RESEARCH_ARCHIVED: WithdrawalCustomPurposePayload = { id: 8, name: 'Research', isArchived: true };

const otherLabel = (name: string) => strings.formatString(strings.OTHER_COLON_X, name) as string;

type SearchBody = { search: { children: { operation: string }[] } };

/**
 * A custom purposes request the test holds in flight, so the page can be observed while the
 * organization's list is still on its way and then let through on demand.
 */
const deferCustomPurposes = () => {
  let settle: (outcome: WithdrawalCustomPurposePayload[] | 'failed') => void = () => undefined;
  const outcome = new Promise<WithdrawalCustomPurposePayload[] | 'failed'>((resolve) => {
    settle = resolve;
  });

  return {
    handler: http.get(CUSTOM_PURPOSES_URL, async () => {
      const settled = await outcome;
      return settled === 'failed'
        ? HttpResponse.json({ status: 'error', error: { message: 'Test failure' } }, { status: 500 })
        : HttpResponse.json({ status: 'ok', customPurposes: settled });
    }),
    respondWith: (customPurposes: WithdrawalCustomPurposePayload[]) => settle(customPurposes),
    fail: () => settle('failed'),
  };
};

/**
 * The same page as `renderTable`, with the search bodies kept parsed so a test can read the latest
 * one as often as it needs to, and with the custom purpose requests recorded.
 */
const renderTableRecordingSearches = ({
  customPurposes = [SALE, RESEARCH_ARCHIVED],
  customPurposesHandler,
  results = [] as SeedWithdrawalSearchResult[],
}: {
  customPurposes?: WithdrawalCustomPurposePayload[];
  customPurposesHandler?: ReturnType<typeof deferCustomPurposes>['handler'];
  results?: SeedWithdrawalSearchResult[];
} = {}) => {
  const searches: SearchBody[] = [];
  const customPurposeUrls: string[] = [];

  mockGet('/api/v1/projects', { projects: [] });
  mockPost('/api/v1/search/count', { count: results.length });
  mockPost('/api/v1/search/values', {
    results: {
      accession_species_scientificName: { values: ['Acacia koa'] },
      accession_facility_name: { values: ['Main Seed Bank'] },
      destination: { values: ['Kigali Nursery'] },
      batch_facility_name: { values: ['Kigali Nursery'] },
    },
  });
  server.use(
    http.post('/api/v1/search', async ({ request }) => {
      searches.push((await request.json()) as SearchBody);
      return HttpResponse.json({ status: 'ok', results });
    }),
    customPurposesHandler ??
      http.get(CUSTOM_PURPOSES_URL, ({ request }) => {
        customPurposeUrls.push(request.url);
        return HttpResponse.json({ status: 'ok', customPurposes });
      })
  );

  return {
    ...renderWithProviders(<SeedsWithdrawalsTable />, {
      organization: { selectedOrganization: buildOrganization({ id: ORG_ID }) },
    }),
    searches,
    customPurposeUrls,
  };
};

const openPurposeFilter = async (user: UserEvent) => {
  await screen.findByRole('table');
  await user.click(screen.getByRole('button', { name: /show.*hide filters/i }));
  await user.click(screen.getByRole('combobox', { name: `Filter by ${strings.PURPOSE}` }));
  return screen.findByRole('listbox');
};

const chooseFilterOption = async (user: UserEvent, listbox: HTMLElement, label: string) =>
  user.click(within(listbox).getByRole('option', { name: label }));

/** The condition the purpose filter contributes to the search, whatever else is being filtered. */
const purposeCondition = (searches: SearchBody[]) =>
  searches[searches.length - 1]?.search.children.find((child) => child.operation === 'or');

describe('SeedsWithdrawalsTable purpose column', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('names an Other withdrawal by the purpose it was given', async () => {
    renderTable([buildSearchResult({ 'purpose(raw)': 'Other', customPurpose: 'Sale' })]);

    expect(await screen.findByRole('cell', { name: otherLabel('Sale') })).toBeVisible();
  });

  it('falls back to Other for a withdrawal that was never named', async () => {
    renderTable([buildSearchResult({ 'purpose(raw)': 'Other' })]);

    expect(await screen.findByRole('cell', { name: strings.OTHER })).toBeVisible();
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
      const { user } = renderTableRecordingSearches({
        results: [buildSearchResult({ 'purpose(raw)': 'Other', customPurpose: 'Sale' })],
      });

      await screen.findByRole('table');
      await user.click(screen.getByRole('button', { name: strings.EXPORT }));

      await waitFor(() => expect(downloads).toHaveLength(1), { timeout: WAIT_FOR_REQUEST_MS });
      expect(downloads[0]).toContain(otherLabel('Sale'));
    } finally {
      click.mockRestore();
    }
  });

  // The export is named after what it holds, and a custom purpose narrows it as much as any other
  // filter does: calling that file the whole log would misrepresent it.
  it('marks an export filtered by a custom purpose as filtered', async () => {
    const filenames: string[] = [];
    const click = rstest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      filenames.push(this.getAttribute('download') ?? '');
    });

    try {
      const { user } = renderTableRecordingSearches({
        results: [buildSearchResult({ 'purpose(raw)': 'Other', customPurpose: 'Sale' })],
      });

      const listbox = await openPurposeFilter(user);
      await chooseFilterOption(user, listbox, otherLabel('Sale'));
      await user.keyboard('{Escape}');
      await user.click(screen.getByRole('button', { name: strings.EXPORT }));

      await waitFor(() => expect(filenames).toHaveLength(1), { timeout: WAIT_FOR_REQUEST_MS });
      expect(filenames[0]).toContain(strings.FILTERED_LOWERCASE);
    } finally {
      click.mockRestore();
    }
  });
});

describe('SeedsWithdrawalsTable purpose filter', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('offers the seed bank custom purposes, including archived ones', async () => {
    const { user, customPurposeUrls } = renderTableRecordingSearches();

    const listbox = await openPurposeFilter(user);

    expect(within(listbox).getByRole('option', { name: otherLabel('Sale') })).toBeInTheDocument();
    // A purpose that was archived is gone from the withdrawal form but still sits on past
    // withdrawals, which would be unreachable if the history filter dropped it too.
    expect(within(listbox).getByRole('option', { name: otherLabel('Research') })).toBeInTheDocument();

    // Nursery and seed bank withdrawals keep separate lists of names.
    const params = new URL(customPurposeUrls[0]).searchParams;
    expect(params.get('type')).toBe('SeedBank');
    expect(params.get('includeArchived')).toBe('true');

    expect(within(listbox).getByRole('option', { name: strings.NURSERY })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: strings.OTHER })).toBeInTheDocument();
  });

  it('searches for the one custom purpose the user picked', async () => {
    const { user, searches } = renderTableRecordingSearches();

    const listbox = await openPurposeFilter(user);
    await chooseFilterOption(user, listbox, otherLabel('Sale'));

    await waitFor(
      () =>
        expect(purposeCondition(searches)).toEqual({
          operation: 'or',
          children: [{ operation: 'field', field: 'customPurpose', type: 'Exact', values: ['Sale'] }],
        }),
      { timeout: WAIT_FOR_REQUEST_MS }
    );
  });

  it('leaves the custom purposes to the server when the user picks Other', async () => {
    const { user, searches } = renderTableRecordingSearches();

    const listbox = await openPurposeFilter(user);
    await chooseFilterOption(user, listbox, strings.OTHER);

    // Other means every Other withdrawal, named or not, so the names must not narrow it.
    await waitFor(
      () =>
        expect(purposeCondition(searches)).toEqual({
          operation: 'or',
          children: [{ operation: 'field', field: 'purpose(raw)', type: 'Exact', values: ['Other'] }],
        }),
      { timeout: WAIT_FOR_REQUEST_MS }
    );
  });

  it('asks for withdrawals matching any of a mixed selection', async () => {
    const { user, searches } = renderTableRecordingSearches();

    const listbox = await openPurposeFilter(user);
    await chooseFilterOption(user, listbox, strings.NURSERY);
    await chooseFilterOption(user, listbox, otherLabel('Sale'));

    // One OR, not two conditions that would exclude each other.
    await waitFor(
      () =>
        expect(purposeCondition(searches)).toEqual({
          operation: 'or',
          children: [
            { operation: 'field', field: 'purpose(raw)', type: 'Exact', values: ['Nursery'] },
            { operation: 'field', field: 'customPurpose', type: 'Exact', values: ['Sale'] },
          ],
        }),
      { timeout: WAIT_FOR_REQUEST_MS }
    );
  });
});

describe('SeedsWithdrawalsTable restoring a saved purpose filter', () => {
  afterEach(() => {
    localStorage.clear();
  });

  const FILTERS_STORAGE_KEY = 'seeds-withdrawals-table_columnFilters';

  const persistFilter = (values: string[]) =>
    localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify([{ id: 'purpose', value: values }]));

  /** What the page has left in browser storage for the purpose filter, as the next visit will read it. */
  const storedPurposeFilter = (): unknown => {
    const stored = JSON.parse(localStorage.getItem(FILTERS_STORAGE_KEY) ?? '[]') as { id: string; value: unknown }[];
    return stored.find((column) => column.id === 'purpose')?.value;
  };

  it('keeps searching for a saved custom purpose that this organization still has', async () => {
    persistFilter([`customPurpose:${SALE.id}`]);
    const { searches, user } = renderTableRecordingSearches();

    await screen.findByRole('table');

    await waitFor(
      () =>
        expect(purposeCondition(searches)).toEqual({
          operation: 'or',
          children: [{ operation: 'field', field: 'customPurpose', type: 'Exact', values: ['Sale'] }],
        }),
      { timeout: WAIT_FOR_REQUEST_MS }
    );

    await user.click(screen.getByRole('button', { name: /show.*hide filters/i }));
    expect(screen.getByRole('combobox', { name: `Filter by ${strings.PURPOSE}` })).toHaveTextContent(
      otherLabel('Sale')
    );
  });

  // The filter is stored per table, not per organization, and the server rejects a purpose it does
  // not know: every search and export would fail until the user noticed and cleared the filter.
  it('drops a saved custom purpose that this organization does not have', async () => {
    persistFilter(['customPurpose:999']);
    const { searches, user } = renderTableRecordingSearches();

    await screen.findByRole('table');

    await waitFor(() => expect(searches.length).toBeGreaterThan(0), { timeout: WAIT_FOR_REQUEST_MS });
    await waitFor(() => expect(purposeCondition(searches)).toBeUndefined(), { timeout: WAIT_FOR_REQUEST_MS });

    // Back to its placeholder: the filter shown is the filter being searched on.
    await user.click(screen.getByRole('button', { name: /show.*hide filters/i }));
    expect(screen.getByRole('combobox', { name: `Filter by ${strings.PURPOSE}` })).toHaveTextContent(
      `Filter by ${strings.PURPOSE}`
    );
  });

  /**
   * A saved selection names its custom purpose by id, and only the organization's list says what
   * that id is called. Searching before the list arrives would quietly answer a different question
   * — every withdrawal rather than the chosen one — and an export taken in that moment hands the
   * user the whole log in a file they believe is filtered, which nothing can take back.
   */
  it('searches for nothing while the saved custom purpose is still unresolved', async () => {
    const customPurposesRequest = deferCustomPurposes();
    persistFilter([`customPurpose:${SALE.id}`]);
    const { searches } = renderTableRecordingSearches({
      customPurposesHandler: customPurposesRequest.handler,
      results: [buildSearchResult()],
    });

    await screen.findByRole('table');
    await waitFor(() => expect(screen.getByRole('button', { name: strings.EXPORT })).toBeDisabled());

    expect(searches).toHaveLength(0);
    expect(screen.queryByRole('cell', { name: 'ACC-001' })).not.toBeInTheDocument();
  });

  it('searches and exports the saved custom purpose once the list arrives', async () => {
    const downloads: { filename: string; contents: string }[] = [];
    const click = rstest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      downloads.push({
        filename: this.getAttribute('download') ?? '',
        contents: decodeURIComponent((this.getAttribute('href') ?? '').replace(/^data:[^,]*,/, '')),
      });
    });

    try {
      const customPurposesRequest = deferCustomPurposes();
      persistFilter([`customPurpose:${SALE.id}`]);
      const { searches, user } = renderTableRecordingSearches({
        customPurposesHandler: customPurposesRequest.handler,
        results: [buildSearchResult({ 'purpose(raw)': 'Other', customPurpose: 'Sale' })],
      });

      await screen.findByRole('table');
      expect(searches).toHaveLength(0);

      customPurposesRequest.respondWith([SALE, RESEARCH_ARCHIVED]);

      await waitFor(
        () =>
          expect(purposeCondition(searches)).toEqual({
            operation: 'or',
            children: [{ operation: 'field', field: 'customPurpose', type: 'Exact', values: ['Sale'] }],
          }),
        { timeout: WAIT_FOR_REQUEST_MS }
      );

      await user.click(screen.getByRole('button', { name: strings.EXPORT }));

      await waitFor(() => expect(downloads).toHaveLength(1), { timeout: WAIT_FOR_REQUEST_MS });
      expect(downloads[0].filename).toContain(strings.FILTERED_LOWERCASE);
      expect(downloads[0].contents).toContain(otherLabel('Sale'));
    } finally {
      click.mockRestore();
    }
  });

  /**
   * A list that failed is never going to resolve anything, so the page stops waiting and becomes
   * readable. What it shows is everything, though, under a filter that says otherwise, so the
   * export stays out of reach — and the selection itself is left alone, because pruning it would
   * write the pruned version back to storage and lose a valid filter over one failed request.
   */
  it('stays readable but unexportable when the custom purpose list fails to load', async () => {
    const customPurposesRequest = deferCustomPurposes();
    persistFilter([`customPurpose:${SALE.id}`]);
    const { searches } = renderTableRecordingSearches({
      customPurposesHandler: customPurposesRequest.handler,
      results: [buildSearchResult()],
    });

    await screen.findByRole('table');
    customPurposesRequest.fail();

    await waitFor(() => expect(searches.length).toBeGreaterThan(0), { timeout: WAIT_FOR_REQUEST_MS });
    await waitFor(() => expect(purposeCondition(searches)).toBeUndefined(), { timeout: WAIT_FOR_REQUEST_MS });

    expect(screen.getByRole('button', { name: strings.EXPORT })).toBeDisabled();
    expect(storedPurposeFilter()).toEqual([`customPurpose:${SALE.id}`]);
  });

  // The failure costs the user nothing beyond that visit: the saved filter is still there to be
  // applied the next time the list comes back.
  it('applies the saved custom purpose again on the next visit after a failed load', async () => {
    const failedRequest = deferCustomPurposes();
    persistFilter([`customPurpose:${SALE.id}`]);
    const { searches: searchesAfterFailure, unmount } = renderTableRecordingSearches({
      customPurposesHandler: failedRequest.handler,
      results: [buildSearchResult()],
    });

    await screen.findByRole('table');
    failedRequest.fail();
    await waitFor(() => expect(searchesAfterFailure.length).toBeGreaterThan(0), { timeout: WAIT_FOR_REQUEST_MS });
    unmount();

    const { searches, user } = renderTableRecordingSearches({
      results: [buildSearchResult({ 'purpose(raw)': 'Other', customPurpose: 'Sale' })],
    });

    await waitFor(
      () =>
        expect(purposeCondition(searches)).toEqual({
          operation: 'or',
          children: [{ operation: 'field', field: 'customPurpose', type: 'Exact', values: ['Sale'] }],
        }),
      { timeout: WAIT_FOR_REQUEST_MS }
    );

    expect(screen.getByRole('button', { name: strings.EXPORT })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /show.*hide filters/i }));
    expect(screen.getByRole('combobox', { name: `Filter by ${strings.PURPOSE}` })).toHaveTextContent(
      otherLabel('Sale')
    );
  });

  // Earlier versions of this page stored the translated label.
  it('still understands a built-in purpose saved under its label', async () => {
    persistFilter([strings.VIABILITY_TESTING]);
    const { searches } = renderTableRecordingSearches();

    await screen.findByRole('table');

    await waitFor(
      () =>
        expect(purposeCondition(searches)).toEqual({
          operation: 'or',
          children: [{ operation: 'field', field: 'purpose(raw)', type: 'Exact', values: ['Viability Testing'] }],
        }),
      { timeout: WAIT_FOR_REQUEST_MS }
    );
  });
});
