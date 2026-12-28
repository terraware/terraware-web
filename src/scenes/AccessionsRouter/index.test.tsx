import { getStrings } from '@terraware/web-components';
import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';

import { SavedTableViewPayload } from 'src/queries/generated/savedTableViews';
import { SeedBankSpeciesSummaryPayload, api as seedBankSummaryApi } from 'src/queries/generated/seedBankSummary';
import strings from 'src/strings';
import {
  buildAccession,
  buildOrganization,
  buildSeedBank,
  buildSpecies,
  buildUser,
  mockError,
  mockGet,
  mockPost,
  renderWithProviders,
  server,
} from 'src/test-utils';
import { FieldNodePayload, SearchRequestPayload, getChildNodes, isFieldNodePayload } from 'src/types/Search';
import { TABLES } from 'src/types/Tables';

import AccessionsRouter from '.';

const koa = buildSpecies({ id: 10, scientificName: 'Acacia koa', commonName: 'Koa' });
const otherSpecies = buildSpecies({ id: 11, scientificName: 'Metrosideros polymorpha' });
const koaSummaryPath = `/api/v1/seedbank/species/${koa.id}/summary`;
const usedUpAccession = {
  id: '42',
  accessionNumber: 'ACC-042',
  species_id: koa.id,
  speciesName: koa.scientificName,
  state: 'Used Up',
  'state(raw)': 'Used Up',
};

const renderAccessions = (
  seedBankSpeciesPage: boolean,
  views: SavedTableViewPayload[] = [],
  route = '/accessions?tab=bySpecies'
) => {
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: { seedBankSpeciesPage } });
  mockGet('/api/v1/users/me/savedTableViews', { views });
  mockGet('/api/v1/species', { species: [koa, otherSpecies] });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/organizations/:organizationId/users', { users: [] });
  mockGet('/api/v2/seedbank/accessions/42', {
    accession: buildAccession({
      accessionNumber: usedUpAccession.accessionNumber,
      speciesId: koa.id,
      state: 'Used Up',
    }),
  });
  mockPost('/api/v1/events/list', { events: [] });
  const speciesSearches: FieldNodePayload[][] = [];
  const accessionSearches: FieldNodePayload[][] = [];
  const searchRequests: SearchRequestPayload[] = [];
  server.use(
    http.post('*/api/v1/search', async ({ request }) => {
      const payload = (await request.json()) as SearchRequestPayload;
      const nodes = getChildNodes(payload.search) ?? [];
      const fields = nodes.filter(isFieldNodePayload);
      if (payload.fields.includes('estimatedCount(raw)')) {
        accessionSearches.push(fields);
        searchRequests.push(payload);
      }
      const speciesFilter = fields.find((field) => field.field === 'species_id');
      if (speciesFilter) {
        speciesSearches.push(fields);
      }
      const otherAccession = {
        id: '43',
        accessionNumber: 'ACC-043',
        species_id: otherSpecies.id,
        speciesName: otherSpecies.scientificName,
        state: 'In Storage',
        'state(raw)': 'In Storage',
      };
      const results = fields.some((field) => field.field === 'state(raw)')
        ? []
        : speciesFilter
          ? nodes.some((node) => node.operation === 'not')
            ? []
            : [usedUpAccession]
          : [usedUpAccession, otherAccession];
      return HttpResponse.json({ status: 'ok', results });
    })
  );

  return {
    ...renderWithProviders(<AccessionsRouter />, {
      path: '/accessions/*',
      route,
      organization: { selectedOrganization: buildOrganization({ id: 2, facilities: [buildSeedBank()] }) },
    }),
    speciesSearches,
    accessionSearches,
    searchRequests,
  };
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it.each([
  ['projectId=7&attention=aging', '7', 'aging(raw)', 'true'],
  ['noProject=true&attention=uncounted', null, 'uncounted(raw)', 'true'],
  ['projectId=7&attention=missingSpecies', '7', 'missingSpecies(raw)', 'true'],
  ['noProject=true&stage=Used+Up', null, 'state(raw)', 'Used Up'],
])('applies the accession drilldown %s to the search request', async (query, projectValue, field, value) => {
  const { accessionSearches } = renderAccessions(false, [], `/accessions?tab=byAccession&facilityId=1&${query}`);
  await waitFor(() =>
    expect(accessionSearches[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'project_id', values: [projectValue], type: 'Exact' }),
        expect.objectContaining({ field, values: [value], type: 'Exact' }),
        expect.objectContaining({ field: 'facility_id', values: ['1'], type: 'Exact' }),
      ])
    )
  );
});

it('filters the dashboard species drilldown to active accessions in the selected seed bank', async () => {
  const { searchRequests } = renderAccessions(
    false,
    [],
    '/accessions?tab=byAccession&activeOnly=true&speciesId=10&facilityId=1'
  );
  await waitFor(() =>
    expect(getChildNodes(searchRequests[0]?.search)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'species_id', values: ['10'] }),
        expect.objectContaining({ field: 'facility_id', values: ['1'] }),
        { operation: 'not', child: { operation: 'field', field: 'state(raw)', type: 'Exact', values: ['Used Up'] } },
      ])
    )
  );
});

it('shows current stalled limits and clears the drilldown when requested', async () => {
  mockGet('/api/v1/seedbank/stalledLimits', {
    awaitingCheckInDays: 30,
    awaitingProcessingDays: 60,
    processingDays: 90,
    dryingDays: 120,
  });
  const { accessionSearches, user } = renderAccessions(false, [], '/accessions?tab=byAccession&attention=stalled');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    `${strings.DRYING}: ${strings.formatString(strings.X_DAYS, 120).toString()}`
  );
  expect(accessionSearches[0]).toContainEqual(
    expect.objectContaining({ field: 'stalled(raw)', values: ['true'], type: 'Exact' })
  );
  await user.click(screen.getByRole('button', { name: strings.CLEAR_ALL_FILTERS }));
  await waitFor(() =>
    expect(accessionSearches.at(-1)).toEqual([
      expect.objectContaining({ field: 'facility_organization_id', values: ['2'] }),
    ])
  );
});

it('keeps the filtered Accessions link when the species page is disabled', async () => {
  localStorage.setItem(`${TABLES.accessionsBySpecies.storageKey}-currentView`, JSON.stringify({ preset: 'allUsedUp' }));
  const { user, searchRequests } = renderAccessions(false, [], '/accessions?tab=bySpecies');

  expect(await screen.findByRole('link', { name: otherSpecies.scientificName })).toHaveAttribute(
    'href',
    '/accessions?tab=byAccession&speciesId=11'
  );
  await user.click(screen.getByRole('link', { name: koa.scientificName }));
  expect(await screen.findByRole('link', { name: usedUpAccession.accessionNumber })).toBeVisible();
  expect(searchRequests.flatMap(({ search }) => getChildNodes(search) ?? [])).not.toContainEqual(
    expect.objectContaining({ operation: 'not' })
  );
});

it('keeps the dashboard seed bank when switching accession tabs', async () => {
  const { user, searchRequests } = renderAccessions(false, [], '/accessions?tab=bySpecies&dashboard=true&facilityId=1');
  await screen.findByRole('link', { name: otherSpecies.scientificName });
  await user.click(screen.getByRole('tab', { name: strings.BY_ACCESSION }));
  await screen.findByRole('link', { name: usedUpAccession.accessionNumber });
  expect(screen.getByRole('button', { name: strings.CLEAR_ALL_FILTERS })).toBeVisible();
  await user.click(screen.getByRole('tab', { name: strings.BY_SPECIES }));
  await screen.findByRole('link', { name: otherSpecies.scientificName });
  for (const { search } of searchRequests) {
    expect(getChildNodes(search)).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'facility_id', values: ['1'] })])
    );
  }
});

it.each([
  { persistedSearch: undefined, showsOtherSpecies: false, scenario: 'no persisted search' },
  { persistedSearch: '', showsOtherSpecies: true, scenario: 'an explicitly cleared search' },
])('restores the selected By Species view with $scenario', async ({ persistedSearch, showsOtherSpecies }) => {
  const { stableId, storageKey } = TABLES.accessionsBySpecies;
  const viewName = 'Koa only';
  localStorage.setItem(`${storageKey}-currentView`, JSON.stringify({ preset: 'allUsedUp', savedViewId: '1' }));
  if (persistedSearch !== undefined) {
    localStorage.setItem(`${storageKey}-globalFilter`, persistedSearch);
  }
  renderAccessions(true, [
    {
      id: 1,
      name: viewName,
      tableName: stableId,
      baseView: 'allUsedUp',
      settings: { globalFilter: koa.scientificName },
    },
  ]);

  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: new RegExp(strings.CURRENT_VIEW) })).toHaveTextContent(viewName)
  );
  expect(await screen.findByRole('link', { name: koa.scientificName })).toBeVisible();
  const otherSpeciesLink = screen.queryByRole('link', { name: otherSpecies.scientificName });
  if (showsOtherSpecies) {
    expect(otherSpeciesLink).toBeVisible();
  } else {
    expect(otherSpeciesLink).not.toBeInTheDocument();
  }
});

it('opens a species with only Used Up accessions and returns to the filtered By Species tab', async () => {
  const summary: SeedBankSpeciesSummaryPayload = {
    speciesId: koa.id,
    timeInState: {
      awaitingCheckIn: { accessionCount: 3, medianDays: 21 },
      awaitingProcessing: { accessionCount: 0 },
      processing: { accessionCount: 0 },
      drying: { accessionCount: 0 },
      inStorage: { accessionCount: 0 },
    },
  };
  mockGet(koaSummaryPath, { summary });
  const { speciesSearches, user } = renderAccessions(true);

  await screen.findByRole('link', { name: otherSpecies.scientificName });
  await user.click(screen.getByRole('combobox', { name: new RegExp(strings.CURRENT_VIEW) }));
  await user.click(await screen.findByRole('option', { name: strings.INCLUDE_SPECIES_WITH_ALL_ACCESSIONS_USED_UP }));
  await user.click(screen.getByRole('button', { name: getStrings().TABLE_TOGGLE_SEARCH }));
  await user.type(screen.getByRole('textbox', { name: getStrings().SEARCH }), koa.scientificName);
  expect(screen.queryByRole('link', { name: otherSpecies.scientificName })).not.toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: koa.scientificName }));

  expect(await screen.findByRole('heading', { name: 'Acacia koa (Koa)' })).toBeVisible();
  expect(await screen.findByText(strings.formatString(strings.X_DAYS_MEDIAN, 21).toString())).toBeVisible();
  const accessionLink = await screen.findByRole('link', { name: usedUpAccession.accessionNumber });
  expect(screen.getByRole('checkbox', { name: strings.INCLUDE_USED_UP_ACCESSIONS })).toBeChecked();
  expect(speciesSearches[0]).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ field: 'facility_organization_id', values: ['2'] }),
      expect.objectContaining({ field: 'species_id', type: 'Exact', values: ['10'] }),
    ])
  );
  await user.click(accessionLink);
  const backToSpecies = await screen.findByRole('link', { name: koa.scientificName });
  expect(backToSpecies).toHaveAttribute('href', '/accessions/species/10');
  await user.click(backToSpecies);

  await screen.findByRole('heading', { name: 'Acacia koa (Koa)' });
  await user.click(screen.getByRole('link', { name: strings.ACCESSIONS }));

  expect(await screen.findByRole('tab', { name: strings.BY_SPECIES, selected: true })).toBeVisible();
  expect(await screen.findByRole('link', { name: koa.scientificName })).toBeVisible();
  expect(screen.getByRole('textbox', { name: getStrings().SEARCH })).toHaveValue(koa.scientificName);
  expect(screen.queryByRole('link', { name: otherSpecies.scientificName })).not.toBeInTheDocument();
});

it.each([
  ['has no median data', () => mockGet(koaSummaryPath, { summary: { speciesId: koa.id } })],
  ['fails to load', () => mockError('get', koaSummaryPath)],
])('still lists the species accessions when the summary %s', async (_scenario, mockSummary) => {
  mockSummary();
  const { store } = renderAccessions(true, [], `/accessions/species/${koa.id}`);

  expect(await screen.findByRole('link', { name: usedUpAccession.accessionNumber })).toBeVisible();
  await waitFor(() => {
    const { isSuccess, isError } = seedBankSummaryApi.endpoints.getSeedBankSpeciesSummary.select(koa.id)(
      store.getState()
    );
    expect(isSuccess || isError).toBe(true);
  });
  expect(screen.queryByRole('region', { name: strings.MEDIAN_TIME_IN_STATUS })).not.toBeInTheDocument();
});
