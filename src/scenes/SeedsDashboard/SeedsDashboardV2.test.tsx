import { type MouseEvent, createElement } from 'react';
import { useLocation } from 'react-router';

import { rstest } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, delay, http } from 'msw';

import { type MapMarkerGroup } from 'src/components/NewMap/types';
import { APP_PATHS } from 'src/constants';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { api as accessionsApi } from 'src/queries/generated/accessionsV2';
import SeedsDashboardV2 from 'src/scenes/SeedsDashboard/SeedsDashboardV2';
import strings from 'src/strings';
import {
  buildOrganization,
  buildSeedBank,
  buildSpecies,
  captureRequests,
  mockGet,
  mockPost,
  renderWithProviders,
  server,
} from 'src/test-utils';

const SUMMARY = '/api/v1/seedbank/dashboard/summary';
const COLLECTION_SITES = '/api/v1/seedbank/dashboard/collectionSites';
const PREFERENCES = '/api/v1/users/me/preferences';
const organization = buildOrganization({
  facilities: [buildSeedBank({ id: 10, name: 'North Seed Bank' }), buildSeedBank({ id: 20, name: 'South Seed Bank' })],
});

const track = rstest.hoisted(() => rstest.fn());
rstest.mock('react-mixpanel-browser', () => ({ useMixpanel: () => ({ track }) }));

const expectTracked = (event: MIXPANEL_EVENTS, properties: Record<string, unknown>) =>
  expect(track).toHaveBeenCalledWith(event, expect.objectContaining(properties));

rstest.mock('src/components/NewMap', () => ({
  default: ({ mapMarkers }: { mapMarkers: MapMarkerGroup[] }) =>
    mapMarkers.flatMap(({ markers, onClusterClick }) => [
      createElement(
        'button',
        {
          key: 'cluster',
          onClick: (event: MouseEvent<HTMLButtonElement>) => onClusterClick?.(markers, event.currentTarget),
        },
        'Collection cluster'
      ),
      ...markers.map(({ id, onClick }) => createElement('button', { key: id, onClick }, id)),
    ]),
}));

const Location = () => <output aria-label='Path'>{useLocation().pathname}</output>;

const setup = ({
  saved = {},
  assigned = true,
  role = 'Contributor',
  withCoordinates = false,
  coincident = false,
  emptyState,
  hasSpecies = true,
}: {
  saved?: object;
  assigned?: boolean;
  role?: typeof organization.role;
  withCoordinates?: boolean;
  coincident?: boolean;
  emptyState?: 'noBank' | 'noAccessions' | 'filtered' | 'usedUp';
  hasSpecies?: boolean;
} = {}) => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get(SUMMARY, ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      const noRows = emptyState === 'noAccessions' || (emptyState === 'filtered' && params.has('facilityId'));
      return HttpResponse.json({
        status: 'ok',
        accessionsByState: noRows
          ? {}
          : emptyState === 'usedUp'
            ? { 'Used Up': 2 }
            : {
                Processing: assigned && params.has('noProject') ? 1 : 2,
              },
        activeAccessions: noRows || emptyState === 'usedUp' ? 0 : 2,
        needsAttention: { stalled: 0, aging: assigned ? 2 : 0, uncounted: 0, missingSpecies: 0 },
        seedsRemaining: params.has('facilityId') ? 1234 : 5678,
        hasUncountedAccessions: params.has('facilityId') && !params.has('noProject'),
        seedsSentToNursery: 66,
        species: 5,
      });
    })
  );
  mockGet('/api/v1/projects', { projects: [{ id: 3, name: 'Reforestation' }] });
  mockGet('/api/v1/species', { species: hasSpecies ? [buildSpecies()] : [] });
  mockGet('/api/v1/seedbank/dashboard/speciesInventory', { totalSpecies: 0, species: [] });
  mockGet('/api/v1/seedbank/dashboard/activity', { months: [] });
  mockGet('/api/v1/seedbank/dashboard/viability', { hasData: false });
  const points = withCoordinates
    ? [
        { accessionId: 42, latitude: 19.71, longitude: -155 },
        { accessionId: 42, latitude: coincident ? 19.71 : 19.72, longitude: -155 },
        ...(coincident ? [{ accessionId: 43, latitude: 19.71, longitude: -155 }] : []),
      ]
    : [];
  const siteRequests = captureRequests('get', COLLECTION_SITES, {
    hasData: withCoordinates,
    points,
    accessionsWithCoordinates: coincident ? 2 : withCoordinates ? 1 : 0,
    totalAccessions: 3,
  });
  if (withCoordinates) {
    mockGet('/api/v1/tracking/mapbox/token', { token: 'test-token' });
  }
  mockGet('/api/v1/seedbank/stalledLimits', {
    awaitingCheckInDays: 17,
    awaitingProcessingDays: 7,
    processingDays: 7,
    dryingDays: 60,
  });
  mockGet(PREFERENCES, { preferences: { seedsDashboardScope: saved } });
  return {
    requests,
    siteRequests,
    ...renderWithProviders(
      <>
        <SeedsDashboardV2
          organization={{ ...organization, role, facilities: emptyState === 'noBank' ? [] : organization.facilities }}
        />
        <Location />
      </>
    ),
  };
};

describe('Seeds Dashboard v2', () => {
  beforeEach(() => track.mockClear());

  it.each(['Admin', 'Manager'] as const)('shows role-appropriate seed bank setup steps to a %s', async (role) => {
    const { user } = setup({ role, emptyState: 'noBank' });
    if (role === 'Admin') {
      expect(screen.getByRole('heading', { name: `2. ${strings.ADD_YOUR_ACCESSIONS}` })).toBeVisible();
      expect(screen.getByText(strings.AVAILABLE_ONCE_YOU_HAVE_A_SEED_BANK)).toBeVisible();
      expect(screen.getByRole('button', { name: strings.NEW_ACCESSION })).toBeDisabled();
      expect(screen.getByRole('button', { name: strings.IMPORT_ACCESSIONS })).toBeDisabled();
      expect(screen.getByRole('button', { name: strings.GET_THE_APP })).toBeDisabled();
      await user.click(screen.getByRole('button', { name: strings.ADD_SEED_BANK }));
      expect(screen.getByLabelText('Path')).toHaveTextContent('/seedbanks/new');
      expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, {
        state: 'no_seed_bank',
        action: 'add_seed_bank',
      });
    } else {
      expect(screen.getByText(/Once it’s set up, you can add accessions here/)).toBeVisible();
      expect(screen.queryByRole('button', { name: strings.ADD_SEED_BANK })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: strings.NEW_ACCESSION })).not.toBeInTheDocument();
    }
  });

  it.each(['Manager', 'Contributor'] as const)('shows first-accession guidance to a %s', async (role) => {
    const { user } = setup({ role, emptyState: 'noAccessions' });
    if (role === 'Manager') {
      expect(await screen.findByRole('button', { name: strings.NEW_ACCESSION })).toBeVisible();
      expect(screen.getByRole('button', { name: strings.IMPORT_ACCESSIONS })).toBeVisible();
      expect(screen.getByRole('button', { name: strings.GET_THE_APP })).toBeVisible();
      await user.click(screen.getByRole('button', { name: strings.GET_THE_APP }));
      expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, {
        state: 'no_accessions',
        action: 'mobile_app',
      });
    } else {
      expect(await screen.findByText(strings.ASK_ADMIN_OR_MANAGER_TO_ADD_ACCESSION)).toBeVisible();
      expect(screen.queryByRole('button', { name: strings.NEW_ACCESSION })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: strings.IMPORT_ACCESSIONS })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: strings.GET_THE_APP })).not.toBeInTheDocument();
    }
  });

  it('restores the full dashboard from an empty filtered scope', async () => {
    const writes = captureRequests('put', PREFERENCES);
    const { user } = setup({ emptyState: 'filtered', saved: { seedBank: '20', project: '3' } });
    expect(
      await screen.findByRole('heading', { name: 'No accessions in South Seed Bank · Reforestation' })
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: strings.SHOW_ALL_SEED_BANKS_AND_PROJECTS }));
    expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, { state: 'empty_filter', action: 'show_all' });
    expect(await screen.findByRole('heading', { name: strings.SEED_BANK_TOTALS })).toBeVisible();
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(await writes[0].json()).toMatchObject({
      preferences: { seedsDashboardScope: { seedBank: 'all', project: 'all' } },
    });
  });

  it.each(['Contributor', 'Manager'] as const)('shows the Used Up note and applicable action to a %s', async (role) => {
    const { user } = setup({ emptyState: 'usedUp', withCoordinates: true, role });
    expect(await screen.findByText(strings.ALL_ACCESSIONS_USED_UP)).toBeVisible();
    expect(screen.getByText('No active seed.')).toBeVisible();
    expect(screen.getByRole('heading', { name: strings.SEED_BANK_TOTALS })).toBeVisible();
    expect(screen.getByRole('heading', { name: strings.ACTIVITY })).toBeVisible();
    expect(await screen.findByRole('heading', { name: strings.COLLECTION_SITES })).toBeVisible();
    const action = screen.queryByRole('button', { name: 'Add Accession' });
    if (role === 'Manager') {
      expect(action).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Add Accession' }));
      expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, {
        state: 'only_used_up',
        action: 'add_accession',
      });
    } else {
      expect(action).not.toBeInTheDocument();
    }
  });

  it('offers species setup and CSV import instead of a manual accession when there are no species', async () => {
    const { user } = setup({ role: 'Manager', emptyState: 'noAccessions', hasSpecies: false });

    expect(await screen.findByText(strings.ACCESSIONS_ONBOARDING_SPECIES_MSG)).toBeVisible();
    expect(screen.queryByRole('button', { name: strings.NEW_ACCESSION })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: strings.IMPORT_ACCESSIONS })).toBeVisible();
    await user.click(screen.getByRole('button', { name: strings.GO_TO_SPECIES }));
    expect(screen.getByLabelText('Path')).toHaveTextContent(APP_PATHS.SPECIES);
  });

  it('restores a saved seed bank and saves the explicit No Project selection', async () => {
    const writes = captureRequests('put', PREFERENCES);
    const { user, requests } = setup({ saved: { seedBank: '20', project: '3' } });

    expect(await screen.findByRole('heading', { name: strings.SEED_BANK_TOTALS })).toBeInTheDocument();
    expect(screen.getByText('1,234+')).toBeVisible();
    expect(screen.getByText('66')).toBeVisible();
    expect(screen.getByText(strings.AWAITING_CHECK_IN)).toBeVisible();
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /\b0$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(`^${strings.PROCESSING}\\s*2$`) })).toHaveAttribute(
      'href',
      '/accessions?organizationId=1&tab=byAccession&stage=Processing&facilityId=20&projectId=3'
    );
    expect(requests.map(Object.fromEntries)).toContainEqual({ organizationId: '1', facilityId: '20', projectId: '3' });
    await user.click(screen.getByRole('combobox', { name: new RegExp(strings.PROJECT) }));
    await user.click(screen.getByRole('option', { name: strings.NO_PROJECT }));
    expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_FILTER_APPLIED, { filter: 'project', all_selected: false });

    expect(await screen.findByRole('link', { name: new RegExp(`^${strings.PROCESSING}\\s*1$`) })).toHaveAttribute(
      'href',
      '/accessions?organizationId=1&tab=byAccession&stage=Processing&facilityId=20&noProject=true'
    );
    expect(screen.getByText('1,234')).toBeVisible();
    await waitFor(() =>
      expect(requests.map(Object.fromEntries)).toContainEqual({
        organizationId: '1',
        facilityId: '20',
        noProject: 'true',
      })
    );
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(await writes[0].json()).toMatchObject({
      organizationId: 1,
      preferences: { seedsDashboardScope: { seedBank: '20', project: 'none' } },
    });
    await user.click(screen.getByRole('combobox', { name: new RegExp(strings.SEED_BANK) }));
    await user.click(screen.getByRole('option', { name: strings.ALL_SEED_BANKS }));
    expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_FILTER_APPLIED, { filter: 'seed_bank', all_selected: true });
    await user.click(await screen.findByRole('link', { name: new RegExp(`^${strings.PROCESSING}\\s*1$`) }));
    expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED, {
      section: 'pipeline',
      target: 'accession_list',
    });
  });

  it('hides the project filter when no accessions belong to a project', async () => {
    setup({ assigned: false, saved: { project: '3' } });

    expect(await screen.findByRole('heading', { name: strings.SEED_BANK_TOTALS })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: new RegExp(strings.PROJECT) })).not.toBeInTheDocument();
  });

  it('shows all four attention checks and links only nonzero counts in the selected scope', async () => {
    const { user } = setup({ saved: { seedBank: '20', project: 'none' } });

    expect(await screen.findByText(strings.ONE_CHECK_NEEDS_ATTENTION)).toBeVisible();
    expect(screen.getByRole('link', { name: `${strings.AGING}: 2` })).toHaveAttribute(
      'href',
      '/accessions?organizationId=1&tab=byAccession&attention=aging&facilityId=20&noProject=true'
    );
    expect(screen.getByRole('heading', { name: strings.STALLED })).toBeVisible();
    expect(screen.getByRole('heading', { name: strings.UNCOUNTED })).toBeVisible();
    expect(screen.getByRole('heading', { name: strings.MISSING_SPECIES })).toBeVisible();
    expect(screen.getByText(strings.STALLED_CHECK_CLEAR)).toBeVisible();
    expect(screen.queryByRole('link', { name: /Stalled/ })).not.toBeInTheDocument();
    expect(await screen.findByLabelText(/Awaiting Check-In: 17 days/)).toBeVisible();
    await user.click(screen.getByRole('link', { name: `${strings.AGING}: 2` }));
    expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_ATTENTION_ITEM_OPENED, { item: 'ageing', count: 2 });
  });

  it('shows nothing to follow up on when no checks have matches', async () => {
    const { siteRequests } = setup({ assigned: false });

    expect(await screen.findByText(strings.NOTHING_TO_FOLLOW_UP_ON)).toBeVisible();
    expect(screen.getByText(strings.AGING_CHECK_CLEAR)).toBeVisible();
    expect(screen.queryByRole('button', { name: strings.EDIT_STALLED_LIMITS })).not.toBeInTheDocument();
    expect(siteRequests).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: strings.COLLECTION_SITES })).not.toBeInTheDocument();
  });

  it('uses distinct accession coverage and opens the accession at a collection site in scope', async () => {
    const { user, siteRequests } = setup({ withCoordinates: true, saved: { seedBank: '20', project: 'none' } });

    expect(await screen.findByRole('heading', { name: strings.COLLECTION_SITES })).toBeVisible();
    expect(screen.getByText('1 of 3 accessions have coordinates (33%)')).toBeVisible();
    expect(Object.fromEntries(new URL(siteRequests[0].url).searchParams)).toEqual({
      organizationId: '1',
      facilityId: '20',
      noProject: 'true',
    });
    await user.click(await screen.findByRole('button', { name: '42-0' }));
    expect(screen.getByLabelText('Path')).toHaveTextContent('/accessions/42');
    expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED, { section: 'map', target: 'accession' });
  });

  it('lets users choose a distinct accession from overlapping collection sites', async () => {
    const searches = captureRequests('post', '/api/v1/search', {
      results: [
        { id: '42', accessionNumber: '24-101', speciesName: 'Acacia koa' },
        { id: '43', accessionNumber: '24-102' },
      ],
    });
    const { user } = setup({ withCoordinates: true, coincident: true });

    await user.click(await screen.findByRole('button', { name: 'Collection cluster' }));
    expect(track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED, expect.anything());
    expect(screen.getByRole('dialog', { name: strings.SELECT_AN_ACCESSION })).toBeVisible();
    expect(await screen.findByRole('link', { name: 'Accession 24-101' })).toBeVisible();
    expect(screen.getByText('Acacia koa')).toBeVisible();
    expect(await searches[0].json()).toMatchObject({
      fields: ['id', 'accessionNumber', 'speciesName'],
      search: {
        children: [
          { field: 'facility_organization_id', values: ['1'] },
          { field: 'id', values: ['42', '43'] },
        ],
      },
    });
    await user.click(screen.getByRole('link', { name: 'Accession 24-102' }));
    expect(screen.getByLabelText('Path')).toHaveTextContent('/accessions/43');
    expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED, { section: 'map', target: 'accession' });
  });

  it('lets a manager preview and reset limits, then refreshes the effective limits after saving', async () => {
    const preview = '/api/v1/seedbank/dashboard/stalledPreview';
    const limits = '/api/v1/seedbank/stalledLimits';
    const previews = captureRequests('get', preview, {
      countsByStageAndDays: { 'Awaiting Check-In': { 7: 200, 17: 100, 366: 3 } },
    });
    const overrides: unknown[] = [];
    server.use(
      http.put(limits, async ({ request }) => {
        overrides.push(await request.json());
        mockGet(limits, { awaitingCheckInDays: 7, awaitingProcessingDays: 7, processingDays: 7, dryingDays: 60 });
        mockGet(SUMMARY, {
          accessionsByState: { Processing: 2 },
          activeAccessions: 2,
          seedsRemaining: 1234,
          hasUncountedAccessions: false,
          seedsSentToNursery: 66,
          species: 5,
          needsAttention: { stalled: 103, aging: 0, uncounted: 0, missingSpecies: 0 },
        });
        return HttpResponse.json({ status: 'ok' });
      })
    );
    const { user, store } = setup({ role: 'Manager', saved: { seedBank: '20' } });
    await user.click(await screen.findByRole('button', { name: strings.EDIT_STALLED_LIMITS }));
    expect(screen.getByRole('dialog', { name: strings.STALLED_LIMITS })).toBeVisible();
    expectTracked(MIXPANEL_EVENTS.MODAL_OPENED, { modal_name: 'seeds_dashboard_stalled_limits' });
    const save = screen.getByRole('button', { name: strings.SAVE });
    const field = await screen.findByRole('textbox', { name: /Awaiting Check-In stalled after/ });
    expect(field).toHaveAttribute('inputmode', 'numeric');
    expect(field).toHaveAttribute('pattern', '[0-9]*');
    expect(field).toHaveAccessibleDescription(strings.DAYS);
    expect(save).toBeDisabled();
    expect(await screen.findByText('3', { exact: true })).toBeVisible();
    expect(new URL(previews[0].url).searchParams.get('facilityId')).toBe('20');

    mockGet(preview, { countsByStageAndDays: { 'Awaiting Check-In': { 7: 200, 17: 100, 366: 4 } } });
    mockPost('/api/v2/seedbank/accessions', { accession: { id: 1 } });
    await store.dispatch(accessionsApi.endpoints.createAccession.initiate({ facilityId: 20 })).unwrap();
    expect(await screen.findByText('4', { exact: true })).toBeVisible();

    await user.clear(field);
    await user.type(field, '366');
    expect(screen.getByText(strings.STALLED_LIMIT_VALIDATION)).toBeVisible();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(save).toBeDisabled();
    await user.click(screen.getByRole('button', { name: strings.RESET_TO_DEFAULTS }));
    expect(field).toHaveValue('7');
    expect(screen.getByText('104', { exact: true })).toBeVisible();
    expect(save).toBeEnabled();
    expect(track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.SEEDS_DASHBOARD_STALLED_LIMITS_CHANGED, expect.anything());

    await user.click(save);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(overrides).toEqual([{}]);
    expectTracked(MIXPANEL_EVENTS.SEEDS_DASHBOARD_STALLED_LIMITS_CHANGED, {
      stages: ['awaiting_check_in'],
      limits: { awaiting_check_in: 7, awaiting_processing: 7, processing: 7, drying: 60 },
      reset: true,
    });
    expect(await screen.findByLabelText(/Awaiting Check-In: 7 days/)).toBeVisible();
    expect(await screen.findByRole('link', { name: `${strings.STALLED}: 103` })).toBeVisible();
  });

  it('does not show section placeholders while summary data is loading or after a request fails', async () => {
    mockGet('/api/v1/projects', { projects: [] });
    mockGet(PREFERENCES, { preferences: {} });
    server.use(
      http.get(SUMMARY, async () => {
        await delay(100);
        return new HttpResponse(null, { status: 500 });
      })
    );
    renderWithProviders(<SeedsDashboardV2 organization={organization} />);

    expect(screen.getByRole('progressbar', { name: strings.LOADING })).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(strings.GENERIC_ERROR);
    expect(screen.queryByRole('heading', { name: strings.SEED_BANK_TOTALS })).not.toBeInTheDocument();
  });
});

it.each(['manual creation', 'CSV import'])('refreshes the first accession after %s', async (method) => {
  const summary = {
    accessionsByState: {},
    activeAccessions: 0,
    hasUncountedAccessions: false,
    needsAttention: { stalled: 0, aging: 0, uncounted: 0, missingSpecies: 0 },
    seedsRemaining: 0,
    seedsSentToNursery: 0,
    species: 0,
  };
  mockGet(SUMMARY, summary);
  mockGet('/api/v1/seedbank/stalledLimits', {
    awaitingCheckInDays: 17,
    awaitingProcessingDays: 7,
    processingDays: 7,
    dryingDays: 60,
  });
  mockGet('/api/v1/seedbank/dashboard/collectionSites', { hasData: false, points: [] });
  mockGet('/api/v1/seedbank/dashboard/speciesInventory', { totalSpecies: 0, species: [] });
  mockGet('/api/v1/seedbank/dashboard/activity', { months: [] });
  mockGet('/api/v1/seedbank/dashboard/viability', { hasData: false });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/species', { species: [buildSpecies()] });
  mockGet(PREFERENCES, { preferences: {} });
  mockPost('/api/v2/seedbank/accessions', { accession: { id: 1 } });
  const uploadStatus = '/api/v2/seedbank/accessions/uploads/1';
  mockGet(uploadStatus, { details: { id: 1, finished: false, status: 'Processing' } });
  const { store } = renderWithProviders(<SeedsDashboardV2 organization={organization} />);
  await waitFor(() => expect(screen.queryByRole('progressbar', { name: strings.LOADING })).not.toBeInTheDocument());
  expect(screen.queryByRole('combobox', { name: strings.SEED_BANK })).not.toBeInTheDocument();

  if (method === 'CSV import') {
    await store.dispatch(accessionsApi.endpoints.getAccessionsListUploadStatus.initiate(1)).unwrap();
    expect(screen.queryByRole('combobox', { name: strings.SEED_BANK })).not.toBeInTheDocument();
  }

  mockGet(SUMMARY, { ...summary, accessionsByState: { Processing: 1 }, activeAccessions: 1 });
  if (method === 'manual creation') {
    await store.dispatch(accessionsApi.endpoints.createAccession.initiate({ facilityId: 10 })).unwrap();
  } else {
    mockGet(uploadStatus, { details: { id: 1, finished: true, status: 'Completed' } });
    await store
      .dispatch(accessionsApi.endpoints.getAccessionsListUploadStatus.initiate(1, { forceRefetch: true }))
      .unwrap();
  }

  expect(await screen.findByRole('combobox', { name: strings.SEED_BANK })).toBeVisible();
});
