import React from 'react';

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { EventLogEntryPayload } from 'src/queries/generated/events';
import { PlantingSeasonPayload } from 'src/queries/generated/plantingSeasons';
import { InventoryPlanningSeasonSearch } from 'src/queries/search/inventoryPlanning';
import InventoryPlanningView from 'src/scenes/InventoryPlanningRouter/InventoryPlanningView';
import strings from 'src/strings';
import {
  buildOrganization,
  mockError,
  mockGet,
  mockPost,
  renderWithProviders,
  selectDropdownOption,
  server,
} from 'src/test-utils';

const ORGANIZATION_ID = 1;
const KOA_ID = 1;
const OHIA_ID = 2;
const NORTH_SITE_ID = 1;
const SOUTH_SITE_ID = 2;
const SPRING_ID = 10;
const AUTUMN_ID = 20;

const KOA = 'Acacia koa';
const OHIA = 'Metrosideros polymorpha';
const NORTH_SITE = 'North Field';
const SOUTH_SITE = 'South Field';
const SPRING = 'Spring 2026';
const AUTUMN = 'Autumn 2026';
const WINTER = 'Winter 2025';
const FALLOW = 'Fallow 2026';

/** Matches a save for any planting season, so a save against the wrong one is caught rather than unhandled. */
const ALLOCATED_SPECIES_ROUTE = '/api/v1/planting-seasons/:plantingSeasonId/allocated-species';

const KOA_AVAILABLE = 1000;
const KOA_TARGET = 1200;
const KOA_ALLOCATED = 300;

const buildPlantingSeason = (overrides: Partial<PlantingSeasonPayload> = {}): PlantingSeasonPayload => ({
  endDate: '2026-05-31',
  id: SPRING_ID,
  name: SPRING,
  plantingSiteId: NORTH_SITE_ID,
  speciesTargets: [{ quantity: KOA_TARGET, speciesId: KOA_ID, substratumId: 1 }],
  startDate: '2026-03-01',
  status: 'Active',
  ...overrides,
});

const springSearchResult = (): InventoryPlanningSeasonSearch => ({
  allocatedSpecies: [{ species_id: `${KOA_ID}`, 'quantity(raw)': `${KOA_ALLOCATED}` }],
  endDate: '2026-05-31',
  id: `${SPRING_ID}`,
  name: SPRING,
  plantingSite_id: `${NORTH_SITE_ID}`,
  plantingSite_name: NORTH_SITE,
  scheduledDates: [{ scheduledDateSpecies: [{ species_id: `${KOA_ID}`, 'quantity(raw)': '100' }] }],
  speciesTargets: [
    {
      'quantity(raw)': `${KOA_TARGET}`,
      species_commonName: 'Koa',
      species_id: `${KOA_ID}`,
      species_scientificName: KOA,
    },
  ],
  startDate: '2026-03-01',
  status: 'Active',
});

const autumnSearchResult = (): InventoryPlanningSeasonSearch => ({
  endDate: '2026-11-30',
  id: `${AUTUMN_ID}`,
  name: AUTUMN,
  plantingSite_id: `${SOUTH_SITE_ID}`,
  plantingSite_name: SOUTH_SITE,
  speciesTargets: [{ 'quantity(raw)': '500', species_id: `${OHIA_ID}`, species_scientificName: OHIA }],
  startDate: '2026-09-01',
  status: 'Active',
});

/** What the planting season search answers with, before the request's own filters are applied. */
let seasonSearchResults: InventoryPlanningSeasonSearch[];

type SearchFilter = { field: string; values: string[] };

/** Applies the filters the view asked for, so a missing filter shows up as a row that should not be there. */
const applySearchFilters = (
  results: InventoryPlanningSeasonSearch[],
  filters: SearchFilter[]
): InventoryPlanningSeasonSearch[] => {
  const valueOf = (field: string) => filters.find((filter) => filter.field === field)?.values?.[0];

  const plantingSiteId = valueOf('plantingSite_id');
  const plantingSeasonId = valueOf('id');
  const speciesId = valueOf('speciesTargets.species_id');

  return results
    .filter((season) => plantingSiteId === undefined || season.plantingSite_id === plantingSiteId)
    .filter((season) => plantingSeasonId === undefined || season.id === plantingSeasonId)
    .filter(
      (season) =>
        speciesId === undefined || (season.speciesTargets ?? []).some((target) => target.species_id === speciesId)
    );
};

/**
 * Accepts allocation saves and reflects them in what the search answers with next, the way the
 * server would, so a test can tell "the save was sent" apart from "the save came back".
 */
const acceptAllocationSaves = (pending?: Promise<void>): Request[] => {
  const requests: Request[] = [];

  server.use(
    http.put(ALLOCATED_SPECIES_ROUTE, async ({ params, request }) => {
      requests.push(request.clone());
      const { quantity, speciesId } = (await request.json()) as { quantity: number; speciesId: number };
      await pending;

      seasonSearchResults = seasonSearchResults.map((season) =>
        season.id === String(params.plantingSeasonId)
          ? {
              ...season,
              allocatedSpecies: [
                ...(season.allocatedSpecies ?? []).filter((entry) => entry.species_id !== `${speciesId}`),
                { species_id: `${speciesId}`, 'quantity(raw)': `${quantity}` },
              ],
            }
          : season
      );

      return HttpResponse.json({ status: 'ok' });
    })
  );

  return requests;
};

/**
 * The detail row for a planting season. Its edit control is an icon-only button with no accessible
 * name, so it cannot be queried directly; scoping to the row is the next best thing. Giving that
 * button a label would let callers use `getByRole('button', { name: ... })` instead.
 */
const seasonRow = (plantingSeasonName: string): HTMLElement => {
  const row = screen.getByText(plantingSeasonName).closest('div')?.parentElement;
  if (!row) {
    throw new Error(`No planting season row for "${plantingSeasonName}"`);
  }
  return row;
};

const editAllocation = (plantingSeasonName: string): HTMLElement =>
  within(seasonRow(plantingSeasonName)).getByRole('button');

const allocationField = (): HTMLElement => screen.getByRole('spinbutton');

const openDropdown = async (user: ReturnType<typeof renderWithProviders>['user'], dropdownId: string) => {
  const input = document.querySelector(`#${dropdownId} input`);
  if (!input) {
    throw new Error(`No dropdown with id "${dropdownId}"`);
  }
  await user.click(input);
  return await screen.findByRole('list');
};

beforeEach(() => {
  seasonSearchResults = [springSearchResult(), autumnSearchResult()];

  mockGet('/api/v1/species', {
    species: [
      { id: KOA_ID, scientificName: KOA, commonName: 'Koa' },
      { id: OHIA_ID, scientificName: OHIA },
    ],
  });
  mockGet('/api/v1/tracking/sites', {
    sites: [
      { id: NORTH_SITE_ID, name: NORTH_SITE, organizationId: 1 },
      { id: SOUTH_SITE_ID, name: SOUTH_SITE, organizationId: 1 },
    ],
  });
  mockGet('/api/v1/planting-seasons', {
    seasons: [
      buildPlantingSeason(),
      buildPlantingSeason({
        endDate: '2026-11-30',
        id: AUTUMN_ID,
        name: AUTUMN,
        plantingSiteId: SOUTH_SITE_ID,
        speciesTargets: [{ quantity: 500, speciesId: OHIA_ID, substratumId: 2 }],
        startDate: '2026-09-01',
      }),
      buildPlantingSeason({ id: 30, name: WINTER, status: 'Closed' }),
      buildPlantingSeason({ id: 40, name: FALLOW, speciesTargets: [], status: 'Upcoming' }),
    ],
  });
  mockGet('/api/v1/planting-seasons/notifications', { notifications: [] });
  mockPost('/api/v1/events/list', { events: [] });

  server.use(
    http.post('/api/v1/search', async ({ request }) => {
      const body = (await request.json()) as { prefix: string; search: { children: SearchFilter[] } };

      if (body.prefix === 'species') {
        return HttpResponse.json({
          status: 'ok',
          results: [
            {
              id: `${KOA_ID}`,
              scientificName: KOA,
              inventory: { 'hardeningOffQuantity(raw)': '400', 'readyQuantity(raw)': '600' },
            },
            { id: `${OHIA_ID}`, scientificName: OHIA, inventory: { 'readyQuantity(raw)': '600' } },
          ],
        });
      }

      return HttpResponse.json({
        status: 'ok',
        results: applySearchFilters(seasonSearchResults, body.search.children),
      });
    })
  );
});

describe('InventoryPlanningView rows and filters', () => {
  it('shows what is available, targeted and allocated for each species', async () => {
    renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();
    expect(screen.getByText('1,000')).toBeInTheDocument();
    expect(screen.getByText('1,200')).toBeInTheDocument();
    expect(screen.getByText('300')).toBeInTheDocument();
  });

  it('says there is nothing to plan when no planting season matches', async () => {
    seasonSearchResults = [];

    renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(strings.NO_PLANTING_SEASONS_WITH_SPECIES_TARGETS)).toBeInTheDocument();
    expect(screen.queryByText(KOA)).not.toBeInTheDocument();
  });

  it('limits the rows to the selected planting site', async () => {
    const { user } = renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();

    await selectDropdownOption(user, 'filter-planting-site', SOUTH_SITE);

    expect(await screen.findByText(OHIA)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(KOA)).not.toBeInTheDocument());
  });

  it('limits the rows to the selected species', async () => {
    const { user } = renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(OHIA)).toBeInTheDocument();

    await selectDropdownOption(user, 'filter-species', KOA);

    await waitFor(() => expect(screen.queryByText(OHIA)).not.toBeInTheDocument());
    expect(screen.getByText(KOA)).toBeInTheDocument();
  });

  it('offers only planting seasons that are open and have species targets', async () => {
    const { user } = renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();
    const options = await openDropdown(user, 'filter-planting-season');

    expect(within(options).getByText(SPRING)).toBeInTheDocument();
    expect(within(options).getByText(AUTUMN)).toBeInTheDocument();
    expect(within(options).queryByText(WINTER)).not.toBeInTheDocument();
    expect(within(options).queryByText(FALLOW)).not.toBeInTheDocument();
  });

  it('offers only the planting seasons of the selected planting site', async () => {
    const { user } = renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();
    await selectDropdownOption(user, 'filter-planting-site', NORTH_SITE);
    const options = await openDropdown(user, 'filter-planting-season');

    expect(within(options).getByText(SPRING)).toBeInTheDocument();
    expect(within(options).queryByText(AUTUMN)).not.toBeInTheDocument();
  });

  it('offers only the species targeted by the selected planting season', async () => {
    const { user } = renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();
    await selectDropdownOption(user, 'filter-planting-season', AUTUMN);
    const options = await openDropdown(user, 'filter-species');

    expect(within(options).getByText(OHIA)).toBeInTheDocument();
    expect(within(options).queryByText(KOA)).not.toBeInTheDocument();
  });

  it('drops a species filter the newly selected planting season does not target', async () => {
    const { user } = renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();
    await selectDropdownOption(user, 'filter-species', KOA);
    await selectDropdownOption(user, 'filter-planting-season', AUTUMN);

    // Keeping the Koa filter would leave the table empty while still naming the selected season.
    expect(await screen.findByText(OHIA)).toBeInTheDocument();
    expect(document.querySelector('#filter-species input')).toHaveValue(strings.ALL_SPECIES);
  });
});

describe('InventoryPlanningView allocation permissions', () => {
  it('shows existing allocations without edit controls to contributors', async () => {
    const { user } = renderWithProviders(<InventoryPlanningView />, {
      organization: { selectedOrganization: buildOrganization({ role: 'Contributor' }) },
    });

    await user.click(await screen.findByText(KOA));
    expect(await screen.findByText(SPRING)).toBeInTheDocument();
    expect(within(seasonRow(SPRING)).getByText('300')).toBeInTheDocument();
    expect(within(seasonRow(SPRING)).queryByRole('button')).not.toBeInTheDocument();
  });

  it('lets managers edit and save an allocation', async () => {
    const saves = acceptAllocationSaves();
    const { user } = renderWithProviders(<InventoryPlanningView />, {
      organization: { selectedOrganization: buildOrganization({ role: 'Manager' }) },
    });

    await user.click(await screen.findByText(KOA));
    await screen.findByText(SPRING);
    await user.click(editAllocation(SPRING));
    await user.clear(allocationField());
    await user.type(allocationField(), '500{Enter}');

    await waitFor(() => expect(within(seasonRow(SPRING)).getByText('500')).toBeInTheDocument());
    expect(saves).toHaveLength(1);
    expect(await saves[0].json()).toEqual({ quantity: 500, speciesId: KOA_ID });
  });
});

describe('InventoryPlanningView editing an allocation', () => {
  const expandKoa = async (user: ReturnType<typeof renderWithProviders>['user']) => {
    await user.click(await screen.findByText(KOA));
    expect(await screen.findByText(SPRING)).toBeInTheDocument();
  };

  it('saves once for the edited species and season when Enter disables the field', async () => {
    seasonSearchResults = [
      {
        ...springSearchResult(),
        scheduledDates: [
          { scheduledDateSpecies: [{ species_id: `${KOA_ID}`, 'quantity(raw)': '60' }] },
          {
            scheduledDateSpecies: [
              { species_id: `${KOA_ID}`, 'quantity(raw)': '40' },
              { species_id: `${OHIA_ID}`, 'quantity(raw)': '25' },
            ],
          },
        ],
      },
      autumnSearchResult(),
    ];
    const pending = Promise.withResolvers<void>();
    const saves = acceptAllocationSaves(pending.promise);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await expandKoa(user);

    expect(screen.getByText(strings.AVAILABLE_TO_SCHEDULE)).toBeInTheDocument();
    expect(within(speciesRow(KOA)).getByText('200')).toBeInTheDocument();
    expect(within(speciesRow(KOA)).getByText('300')).toBeInTheDocument();
    expect(within(seasonRow(SPRING)).getByText('200')).toBeInTheDocument();
    await user.click(editAllocation(SPRING));
    expect(allocationField()).toHaveValue(300);
    await user.clear(allocationField());
    await user.type(allocationField(), '500');
    try {
      await user.keyboard('{Enter}');
      await waitFor(() => expect(allocationField()).toBeDisabled());
    } finally {
      pending.resolve();
    }

    await waitFor(() => expect(within(seasonRow(SPRING)).getByText('500')).toBeInTheDocument());
    expect(saves).toHaveLength(1);
    expect(new URL(saves[0].url).pathname).toBe(`/api/v1/planting-seasons/${SPRING_ID}/allocated-species`);
    expect(await saves[0].json()).toEqual({ quantity: 500, speciesId: KOA_ID });
  });

  it('shows the saved quantity once the save comes back', async () => {
    seasonSearchResults = [
      {
        ...springSearchResult(),
        allocatedSpecies: [{ species_id: `${KOA_ID}`, 'quantity(raw)': '70' }],
      },
      autumnSearchResult(),
    ];
    acceptAllocationSaves();

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await expandKoa(user);

    expect(within(seasonRow(SPRING)).getByText('-30')).toBeInTheDocument();
    await user.click(editAllocation(SPRING));
    await user.clear(allocationField());
    await user.type(allocationField(), '500');
    await user.keyboard('{Enter}');

    await waitFor(() => expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument());
    await waitFor(() => expect(within(seasonRow(SPRING)).getByText('500')).toBeInTheDocument());
    expect(within(seasonRow(SPRING)).getByText('400')).toBeInTheDocument();
  });

  it('reports the failure and keeps the previous quantity when the save fails', async () => {
    mockError('put', ALLOCATED_SPECIES_ROUTE);

    const { store, user } = renderWithProviders(<InventoryPlanningView />);
    await expandKoa(user);

    await user.click(editAllocation(SPRING));
    await user.clear(allocationField());
    await user.type(allocationField(), '500');
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' });
    });

    // Showing 500 after a failed save would tell the user the nursery owes plants it was never asked for.
    expect(within(seasonRow(SPRING)).getByText(`${KOA_ALLOCATED}`)).toBeInTheDocument();
  });

  it('saves the quantity when the field loses focus', async () => {
    const saves = acceptAllocationSaves();

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await expandKoa(user);

    await user.click(editAllocation(SPRING));
    await user.clear(allocationField());
    await user.type(allocationField(), '500');
    await user.tab();

    await waitFor(() => expect(within(seasonRow(SPRING)).getByText('500')).toBeInTheDocument());
    expect(saves).toHaveLength(1);
    expect(await saves[0].json()).toEqual({ quantity: 500, speciesId: KOA_ID });
  });

  it('dismisses the over-allocation warning on blur without saving twice', async () => {
    const pending = Promise.withResolvers<void>();
    const saves = acceptAllocationSaves(pending.promise);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await expandKoa(user);

    await user.click(editAllocation(SPRING));
    await user.clear(allocationField());
    await user.type(allocationField(), `${KOA_AVAILABLE + 1}`);

    expect(
      screen.getByText(strings.formatString(strings.MORE_THAN_X_PLANTS_IN_NURSERIES, KOA_AVAILABLE).toString())
    ).toBeInTheDocument();
    const field = allocationField();
    try {
      await user.keyboard('{Enter}');
      await waitFor(() => expect(saves).toHaveLength(1));
      // Browsers differ on whether disabling a focused input triggers blur.
      fireEvent.blur(field);
      expect(allocationField()).toBeDisabled();
    } finally {
      pending.resolve();
    }
    await waitFor(() => expect(within(seasonRow(SPRING)).getByText('1,001')).toBeInTheDocument());
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(saves).toHaveLength(1);
    expect(await saves[0].json()).toEqual({ quantity: KOA_AVAILABLE + 1, speciesId: KOA_ID });
  });
});

/** The summary row for a species, scoped the same way as `seasonRow` and for the same reason. */
const speciesRow = (scientificName: string): HTMLElement => {
  const row = screen.getByText(scientificName).closest('div')?.parentElement;
  if (!row) {
    throw new Error(`No species row for "${scientificName}"`);
  }
  return row;
};

const EVENT_USER = 'Nursery Manager';

type AllocationEventOptions = {
  action: EventLogEntryPayload['action'];
  plantingSeasonId: number;
  plantingSiteId: number;
  scientificName: string;
  speciesId: number;
  userName?: string;
};

/**
 * An allocation change as the event log endpoint returns it. `shortText` and `fullText` are only
 * the server's fallback names, so they are deliberately not the real season and site names: the
 * view is expected to resolve those from the planting seasons and sites it already has.
 */
const allocationEvent = ({
  action,
  plantingSeasonId,
  plantingSiteId,
  scientificName,
  speciesId,
  userName = EVENT_USER,
}: AllocationEventOptions): EventLogEntryPayload => ({
  eventId: 1,
  action,
  subject: {
    type: 'PlantingSeasonAllocatedSpecies',
    fullText: 'unnamed planting site',
    shortText: 'unnamed planting season',
    plantingSeasonId,
    plantingSiteId,
    scientificName,
    speciesId,
  },
  timestamp: '2026-02-01T12:00:00Z',
  userId: 1,
  userName,
});

const koaAllocationCreated = (): EventLogEntryPayload =>
  allocationEvent({
    action: { type: 'Created', fields: [{ fieldName: 'quantity', value: ['300'] }] },
    plantingSeasonId: SPRING_ID,
    plantingSiteId: NORTH_SITE_ID,
    scientificName: KOA,
    speciesId: KOA_ID,
  });

const ohiaAllocationChanged = (): EventLogEntryPayload =>
  allocationEvent({
    action: {
      type: 'FieldUpdated',
      fieldKey: 'quantity',
      fieldName: 'quantity',
      changedFrom: ['100'],
      changedTo: ['250'],
    },
    plantingSeasonId: AUTUMN_ID,
    plantingSiteId: SOUTH_SITE_ID,
    scientificName: OHIA,
    speciesId: OHIA_ID,
  });

const koaAllocationCreatedText = (): string =>
  strings
    .formatString(strings.PLANTS_OF_SPECIES_ALLOCATED_TO_SEASON_FOR_SITE, '300', KOA, SPRING, NORTH_SITE)
    .toString();

const ohiaAllocationChangedText = (): string =>
  strings
    .formatString(
      strings.PLANTS_OF_SPECIES_ALLOCATED_TO_SEASON_FOR_SITE_CHANGED,
      OHIA,
      AUTUMN,
      SOUTH_SITE,
      '100',
      '250'
    )
    .toString();

/**
 * A change log entry, found by the sentence it reads as once the link and the highlighted
 * quantities are put back together.
 */
const changeLogEntry = (text: string): HTMLElement | null =>
  screen.queryByText(
    (_content, element) =>
      element?.textContent === text && Array.from(element.children).every((child) => child.textContent !== text)
  );

type EventsRequestBody = {
  organizationId: number;
  plantingSeasonId?: number;
  plantingSiteId?: number;
  subjects?: string[];
};

/**
 * Answers the event log the way the server would, applying the filters the request asked for, so a
 * filter the view forgets to send shows up as an entry that should not be there. Returns the
 * request bodies the view sent.
 */
const serveAllocationEvents = (events: EventLogEntryPayload[]): EventsRequestBody[] => {
  const bodies: EventsRequestBody[] = [];

  server.use(
    http.post('/api/v1/events/list', async ({ request }) => {
      const body = (await request.json()) as EventsRequestBody;
      bodies.push(body);

      return HttpResponse.json({
        status: 'ok',
        events: events.filter(
          (event) =>
            event.subject.type === 'PlantingSeasonAllocatedSpecies' &&
            (body.plantingSeasonId === undefined || event.subject.plantingSeasonId === body.plantingSeasonId) &&
            (body.plantingSiteId === undefined || event.subject.plantingSiteId === body.plantingSiteId)
        ),
      });
    })
  );

  return bodies;
};

const showChangeHistory = async (user: ReturnType<typeof renderWithProviders>['user']) => {
  await user.click(await screen.findByRole('button', { name: strings.CHANGE_HISTORY }));
};

describe('InventoryPlanningView change log', () => {
  it('asks only for the allocation changes of the organization', async () => {
    const requests = serveAllocationEvents([koaAllocationCreated()]);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await showChangeHistory(user);

    expect(requests[requests.length - 1]).toEqual({
      organizationId: ORGANIZATION_ID,
      subjects: ['PlantingSeasonAllocatedSpecies'],
    });
  });

  it('spells out the quantity, species, planting season and site of each allocation change', async () => {
    serveAllocationEvents([koaAllocationCreated(), ohiaAllocationChanged()]);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await showChangeHistory(user);

    expect(changeLogEntry(koaAllocationCreatedText())).toBeInTheDocument();
    expect(changeLogEntry(ohiaAllocationChangedText())).toBeInTheDocument();
  });

  it('links a change log entry to the planting season it changed', async () => {
    serveAllocationEvents([koaAllocationCreated()]);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await showChangeHistory(user);

    expect(screen.getByRole('link', { name: SPRING })).toHaveAttribute('href', `/plants/planting-seasons/${SPRING_ID}`);
  });

  it('limits the change log to the selected planting site', async () => {
    const requests = serveAllocationEvents([koaAllocationCreated(), ohiaAllocationChanged()]);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await showChangeHistory(user);

    await selectDropdownOption(user, 'filter-planting-site', SOUTH_SITE);

    await waitFor(() => expect(changeLogEntry(koaAllocationCreatedText())).not.toBeInTheDocument());
    expect(changeLogEntry(ohiaAllocationChangedText())).toBeInTheDocument();
    expect(requests[requests.length - 1]).toEqual({
      organizationId: ORGANIZATION_ID,
      plantingSiteId: SOUTH_SITE_ID,
      subjects: ['PlantingSeasonAllocatedSpecies'],
    });
  });

  it('limits the change log to the selected planting season', async () => {
    const requests = serveAllocationEvents([koaAllocationCreated(), ohiaAllocationChanged()]);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await showChangeHistory(user);

    await selectDropdownOption(user, 'filter-planting-season', AUTUMN);

    await waitFor(() => expect(changeLogEntry(koaAllocationCreatedText())).not.toBeInTheDocument());
    expect(changeLogEntry(ohiaAllocationChangedText())).toBeInTheDocument();
    expect(requests[requests.length - 1]).toEqual({
      organizationId: ORGANIZATION_ID,
      plantingSeasonId: AUTUMN_ID,
      subjects: ['PlantingSeasonAllocatedSpecies'],
    });
  });

  it('limits the change log to the selected species, which the endpoint cannot filter on', async () => {
    const requests = serveAllocationEvents([koaAllocationCreated(), ohiaAllocationChanged()]);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await showChangeHistory(user);

    await selectDropdownOption(user, 'filter-species', KOA);

    await waitFor(() => expect(changeLogEntry(ohiaAllocationChangedText())).not.toBeInTheDocument());
    expect(changeLogEntry(koaAllocationCreatedText())).toBeInTheDocument();
    // The species has to be filtered out of the response, so asking the server for it would be dropped.
    expect(requests.every((request) => !('speciesId' in request))).toBe(true);
  });

  it('leaves allocations that were removed out of the change log', async () => {
    const removedBy = 'Site Manager';
    serveAllocationEvents([
      koaAllocationCreated(),
      allocationEvent({
        action: { type: 'Deleted' },
        plantingSeasonId: SPRING_ID,
        plantingSiteId: NORTH_SITE_ID,
        scientificName: KOA,
        speciesId: KOA_ID,
        userName: removedBy,
      }),
    ]);

    const { user } = renderWithProviders(<InventoryPlanningView />);
    await showChangeHistory(user);

    // A removal has no description to render, so keeping it would show an entry with no text at all.
    expect(changeLogEntry(koaAllocationCreatedText())).toBeInTheDocument();
    expect(screen.queryAllByText(new RegExp(removedBy))).toHaveLength(0);
  });

  it('shows no change log when no allocation has been changed yet', async () => {
    const requests = serveAllocationEvents([]);

    renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(screen.queryByRole('button', { name: strings.CHANGE_HISTORY })).not.toBeInTheDocument();
  });
});

describe('InventoryPlanningView allocation progress', () => {
  it('shows how much of a species target has been allocated', async () => {
    renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();
    expect(within(speciesRow(KOA)).getByText('25%')).toBeInTheDocument();
  });

  it('never reports more than the whole target as allocated', async () => {
    seasonSearchResults = [
      springSearchResult(),
      { ...autumnSearchResult(), allocatedSpecies: [{ species_id: `${OHIA_ID}`, 'quantity(raw)': '900' }] },
    ];

    renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(OHIA)).toBeInTheDocument();
    expect(within(speciesRow(OHIA)).getByText('100%')).toBeInTheDocument();
  });

  it('shows a dash rather than a zero for a species nothing has been allocated to', async () => {
    renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(OHIA)).toBeInTheDocument();
    expect(within(speciesRow(OHIA)).getByText('-')).toBeInTheDocument();
  });

  it('explains what the available column counts', async () => {
    const { user } = renderWithProviders(<InventoryPlanningView />);

    expect(await screen.findByText(KOA)).toBeInTheDocument();
    // The tooltip hangs off an icon with no accessible name and no way to reach it from the
    // keyboard, so there is nothing to query it by; a label would let this use a role.
    const infoIcon = screen.getByText(strings.AVAILABLE_TITLE).parentElement?.querySelector('svg');
    await user.hover(infoIcon as Element);

    expect(await screen.findByRole('tooltip')).toHaveTextContent(strings.INVENTORY_PLANNING_AVAILABLE_TOOLTIP);
  });
});
