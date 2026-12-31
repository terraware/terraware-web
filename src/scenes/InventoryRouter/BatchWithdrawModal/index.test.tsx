import { useState } from 'react';

import { QueryStatus } from '@reduxjs/toolkit/query';
import { rs } from '@rstest/core';
import { getTodaysDateFormatted } from '@terraware/web-components/utils';
import { act, screen, waitFor, within } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';

import { pasteDate } from 'src/components/common/dateFieldTestUtils';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { baseApi } from 'src/queries/baseApi';
import { PlantingSeasonPayload } from 'src/queries/generated/plantingSeasons';
import { PlantingSitePayload } from 'src/queries/generated/plantingSites';
import { WithdrawalCustomPurposePayload } from 'src/queries/generated/withdrawalCustomPurposes';
import { NurseryBatchesSearchResponseElement } from 'src/queries/search/batches';
import { QueryTagTypes } from 'src/queries/tags';
import BatchWithdrawModal from 'src/scenes/InventoryRouter/BatchWithdrawModal';
import strings from 'src/strings';
import {
  buildBatchSearchRow,
  buildFacility,
  buildOrganization,
  buildPlantingSite,
  buildStratum,
  buildSubstratum,
  captureRequests,
  mockError,
  mockGet,
  mockPut,
  renderWithProviders,
  server,
} from 'src/test-utils';
import { Organization } from 'src/types/Organization';

// A stable instance, as the real provider gives, so the modal's tracking callbacks keep their identity.
const { track, mixpanel } = rs.hoisted(() => {
  const trackFn = rs.fn();
  return { track: trackFn, mixpanel: { track: trackFn } };
});
rs.mock('src/utils/mixpanel', () => ({ getMixpanel: () => mixpanel }));

const tracked = (event: MIXPANEL_EVENTS) =>
  track.mock.calls.filter(([name]) => name === event).map(([, properties]) => properties);

beforeEach(() => track.mockClear());

const WITHDRAWALS_URL = '/api/v1/nursery/withdrawals';
const PHOTOS_URL = '/api/v1/nursery/withdrawals/:withdrawalId/photos';
const WITHDRAWAL_ID = 900;

const NURSERY_A = buildFacility({ id: 100, name: 'North Nursery' });
const NURSERY_B = buildFacility({ id: 200, name: 'South Nursery', facilityNumber: 2 });

const PLANTING_SITE_ID = 10;
const PLANTING_SEASON_ID = 20;
const STRATUM_ID = 40;
const SUBSTRATUM_ID = 50;

const PLANTING_SITE = buildPlantingSite({
  id: PLANTING_SITE_ID,
  name: 'Hillside',
  strata: [
    buildStratum({
      id: STRATUM_ID,
      name: 'Upper Stratum',
      substrata: [buildSubstratum({ id: SUBSTRATUM_ID, name: 'Upper Substratum' })],
    }),
  ],
});

const SITE_WITH_TWO_SUBSTRATA = buildPlantingSite({
  id: PLANTING_SITE_ID,
  name: 'Riverbank',
  strata: [
    buildStratum({
      id: 41,
      name: 'Lower Stratum',
      substrata: [buildSubstratum({ id: 51, name: 'Lower West' }), buildSubstratum({ id: 52, name: 'Lower East' })],
    }),
  ],
});

const SITE_WITH_TWO_STRATA = buildPlantingSite({
  id: PLANTING_SITE_ID,
  name: 'Ridge',
  strata: [
    buildStratum({
      id: STRATUM_ID,
      name: 'Upper Stratum',
      substrata: [buildSubstratum({ id: SUBSTRATUM_ID, name: 'Upper Substratum' })],
    }),
    buildStratum({
      id: 41,
      name: 'Lower Stratum',
      substrata: [buildSubstratum({ id: 51, name: 'Lower West' }), buildSubstratum({ id: 52, name: 'Lower East' })],
    }),
  ],
});

const PLANTING_SEASON: PlantingSeasonPayload = {
  id: PLANTING_SEASON_ID,
  name: 'Wet Season',
  plantingSiteId: PLANTING_SITE_ID,
  startDate: '2026-01-01',
  endDate: '2027-06-01',
  status: 'Active',
  speciesTargets: [{ speciesId: 1, substratumId: SUBSTRATUM_ID, quantity: 50 }],
};

/** A batch with stock in every phase, so non-planting withdrawals have all four inputs to fill. */
const MIXED_BATCH = buildBatchSearchRow(
  { id: '1', batchNumber: 'B-001' },
  { germinatingQuantity: 5, activeGrowthQuantity: 10, hardeningOffQuantity: 8, readyQuantity: 20 }
);

/**
 * The modal's default withdrawal date depends on the time zone Luxon is set to when it opens, which
 * the app's date picker changes. Tests that care about the date enter it rather than relying on the
 * default.
 */
const enterWithdrawDate = async (user: UserEvent, date: string) => {
  await pasteDate(user, screen.getByRole('group', { name: strings.WITHDRAW_DATE_REQUIRED }), date);
};

/** "Today" as the modal decides whether a withdrawal emptied a batch today. */
const modalToday = () => getTodaysDateFormatted();

type MockOptions = {
  batches?: NurseryBatchesSearchResponseElement[];
  sites?: PlantingSitePayload[];
  seasons?: PlantingSeasonPayload[];
  customPurposes?: WithdrawalCustomPurposePayload[];
};

/**
 * The endpoints the modal and its purpose step load on open. The batches arrive through the
 * generic search endpoint; any other search (planting date requests, species targets) gets an
 * empty result.
 */
const mockModalData = ({
  batches = [MIXED_BATCH],
  sites = [],
  seasons = [],
  customPurposes = [],
}: MockOptions = {}) => {
  server.use(
    http.post('/api/v1/search', async ({ request }) => {
      const body = (await request.json()) as { prefix?: string };
      return HttpResponse.json({ status: 'ok', results: body.prefix === 'batches' ? batches : [] });
    })
  );
  mockGet('/api/v1/species', { species: [] });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/withdrawalCustomPurposes', { customPurposes });
  mockGet('/api/v1/tracking/sites', { sites });
  mockGet('/api/v1/planting-seasons', { seasons });
  mockGet('/api/v1/planting-seasons/:seasonId/scheduled-dates', { scheduledDates: [] });
};

const captureWithdrawals = () => captureRequests('post', WITHDRAWALS_URL, { withdrawal: { id: WITHDRAWAL_ID } });

const renderModal = ({
  batchIds = [1],
  organization = buildOrganization(),
}: { batchIds?: number[]; organization?: Organization } = {}) => {
  const state = { closeCount: 0 };
  const result = renderWithProviders(
    <BatchWithdrawModal open batchIds={batchIds} onClose={() => (state.closeCount += 1)} />,
    { organization: { selectedOrganization: organization } }
  );
  return { ...result, state };
};

const waitForDialog = () => screen.findByRole('dialog', { name: strings.WITHDRAW_FROM_BATCHES });

const dialogOnScreen = () => screen.queryByRole('dialog', { name: strings.WITHDRAW_FROM_BATCHES });

/** Whether the modal's batch search is in flight, which tells a held search apart from a finished one. */
const isSearchingBatches = (store: ReturnType<typeof renderWithProviders>['store']) =>
  Object.values(store.getState()['rtk-query'].queries).some(
    (query) => query?.endpointName === 'listBatchesByIds' && query.status === QueryStatus.pending
  );

// The planting option's label carries an info tooltip whose text joins its accessible name.
const isPlantingOption = (name: string) => name.startsWith(strings.PLANTING);
const findPlantingRadio = () => screen.findByRole('radio', { name: isPlantingOption });
const queryPlantingRadio = () => screen.queryByRole('radio', { name: isPlantingOption });

const nextButton = () => screen.getByRole('button', { name: strings.NEXT });

const withdrawButton = () => screen.getByRole('button', { name: strings.WITHDRAW });

const clickNextWhenEnabled = async (user: UserEvent) => {
  const next = await waitFor(() => {
    const button = nextButton();
    expect(button).toBeEnabled();
    return button;
  });
  await user.click(next);
};

// The quantity inputs have no label of their own (each cell's label is empty and the column header
// is not associated with it), so they are queried by their field IDs.
type Phase =
  | 'germinatingQuantityWithdrawn'
  | 'activeGrowthQuantityWithdrawn'
  | 'hardeningOffQuantityWithdrawn'
  | 'readyQuantityWithdrawn';

const phaseInput = (batchId: number, phase: Phase) =>
  document.querySelector<HTMLInputElement>(`input#withdraw-${batchId}-${phase}, #withdraw-${batchId}-${phase} input`);

const outplantInput = (batchId: number) =>
  document.querySelector<HTMLInputElement>(`input#withdraw-${batchId}, #withdraw-${batchId} input`);

const typeQuantity = async (user: UserEvent, input: HTMLInputElement | null, value: number) => {
  if (!input) {
    throw new Error('quantity input not rendered');
  }
  await user.clear(input);
  await user.type(input, String(value));
};

// The notes label is not associated with its textarea (the label targets an id the textarea
// doesn't carry), so find the textbox next to the label instead.
const notesField = () =>
  within(screen.getByText(strings.NOTES_OPTIONAL).parentElement as HTMLElement).getByRole('textbox');

const attachPhoto = async (user: UserEvent) => {
  const fileInput = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!fileInput) {
    throw new Error('photo input not rendered');
  }
  await user.upload(fileInput, new File(['x'], 'photo.jpg', { type: 'image/jpeg' }));
};

/** Dead withdrawal of one ready seedling from MIXED_BATCH, stopping on the photos step. */
const advanceToPhotosWithOneSeedling = async (user: UserEvent) => {
  await waitForDialog();
  await clickNextWhenEnabled(user);
  await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 1);
  await clickNextWhenEnabled(user);
};

const selectDropdownOption = async (user: UserEvent, dropdownId: string, option: string) => {
  const container = document.getElementById(dropdownId)?.parentElement;
  if (!container) {
    throw new Error(`No dropdown with id "${dropdownId}"`);
  }
  await user.click(within(container).getByRole('textbox'));
  const list = await within(container).findByRole('list');
  await user.click(await within(list).findByText(option));
};

const choosePlantingSite = async (user: UserEvent, siteName: string) => {
  await user.click(await findPlantingRadio());
  await waitFor(() => expect(document.querySelector('#to-planting-site input')).not.toBeNull());
  await selectDropdownOption(user, 'to-planting-site', siteName);
};

// The stratum and substratum labels point at the dropdown's wrapper rather than its input, so the
// displayed selection is read through the wrapper's id.
const selectedStratum = () => document.querySelector<HTMLInputElement>('#stratum input')?.value;
const selectedSubstratum = () => document.querySelector<HTMLInputElement>('#substratum input')?.value;

const chooseOutplantDestination = async (user: UserEvent) => {
  await user.click(await findPlantingRadio());
  await waitFor(() => expect(document.querySelector('#to-planting-site input')).not.toBeNull());
  await selectDropdownOption(user, 'to-planting-site', PLANTING_SITE.name);
  await selectDropdownOption(user, 'planting-season', PLANTING_SEASON.name);
  await selectDropdownOption(user, 'stratum', 'Upper Stratum');
  await selectDropdownOption(user, 'substratum', 'Upper Substratum');
};

describe('BatchWithdrawModal submitting a withdrawal', () => {
  it('reports the withdraw modal as opened', async () => {
    mockModalData();
    renderModal();

    await waitForDialog();

    expect(tracked(MIXPANEL_EVENTS.MODAL_OPENED)).toEqual([expect.objectContaining({ modal_name: 'batch_withdraw' })]);
  });

  it('sends every phase quantity, the nursery, date and notes for a dead withdrawal, with no destination', async () => {
    mockModalData();
    const withdrawals = captureWithdrawals();
    const { user } = renderModal();

    await waitForDialog();
    await enterWithdrawDate(user, '2026-03-14');
    await user.click(notesField());
    await user.paste('Root rot');
    await clickNextWhenEnabled(user);

    await typeQuantity(user, phaseInput(1, 'germinatingQuantityWithdrawn'), 1);
    await typeQuantity(user, phaseInput(1, 'activeGrowthQuantityWithdrawn'), 2);
    await typeQuantity(user, phaseInput(1, 'hardeningOffQuantityWithdrawn'), 3);
    await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 4);
    await clickNextWhenEnabled(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    const body = await withdrawals[0].json();
    expect(body).toEqual({
      purpose: 'Dead',
      facilityId: NURSERY_A.id,
      withdrawnDate: '2026-03-14',
      notes: 'Root rot',
      batchWithdrawals: [
        {
          batchId: 1,
          germinatingQuantityWithdrawn: 1,
          activeGrowthQuantityWithdrawn: 2,
          hardeningOffQuantityWithdrawn: 3,
          readyQuantityWithdrawn: 4,
        },
      ],
    });
  });

  it('sends only ready-to-plant seedlings and the planting destination for an out-plant withdrawal', async () => {
    mockModalData({ sites: [PLANTING_SITE], seasons: [PLANTING_SEASON] });
    const withdrawals = captureWithdrawals();
    const { user, state } = renderModal();

    // Quantities entered for phases that cannot be planted, under a purpose that allows them...
    await waitForDialog();
    await clickNextWhenEnabled(user);
    await typeQuantity(user, phaseInput(1, 'germinatingQuantityWithdrawn'), 1);
    await typeQuantity(user, phaseInput(1, 'activeGrowthQuantityWithdrawn'), 2);
    await typeQuantity(user, phaseInput(1, 'hardeningOffQuantityWithdrawn'), 3);
    await user.click(screen.getByRole('button', { name: strings.BACK }));

    // ...must not reach the server once the user switches to planting.
    await chooseOutplantDestination(user);
    await clickNextWhenEnabled(user);
    await typeQuantity(user, outplantInput(1), 6);
    await clickNextWhenEnabled(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    const body = await withdrawals[0].json();
    expect(body).toMatchObject({
      purpose: 'Out Plant',
      facilityId: NURSERY_A.id,
      plantingSiteId: PLANTING_SITE_ID,
      plantingSeasonId: PLANTING_SEASON_ID,
      substratumId: SUBSTRATUM_ID,
      batchWithdrawals: [
        {
          batchId: 1,
          germinatingQuantityWithdrawn: 0,
          activeGrowthQuantityWithdrawn: 0,
          hardeningOffQuantityWithdrawn: 0,
          readyQuantityWithdrawn: 6,
        },
      ],
    });
    expect(body).not.toHaveProperty('destinationFacilityId');
    await waitFor(() => expect(state.closeCount).toBe(1));
  });

  it('confirms how many batches and seedlings were withdrawn and closes', async () => {
    mockModalData();
    captureWithdrawals();
    const { user, store, state } = renderModal();

    await waitForDialog();
    await clickNextWhenEnabled(user);
    await typeQuantity(user, phaseInput(1, 'activeGrowthQuantityWithdrawn'), 2);
    await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 3);
    await clickNextWhenEnabled(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    await waitFor(() => expect(state.closeCount).toBe(1));
    expect(store.getState().snackbar.snackbars.toast).toMatchObject({
      priority: 'success',
      msg: strings
        .formatString(strings.BATCH_WITHDRAW_SUCCESS, '1', strings.BATCHES_SINGULAR, '5', strings.SEEDLINGS_PLURAL)
        .toString(),
    });
    expect(tracked(MIXPANEL_EVENTS.BATCH_WITHDRAWN)).toEqual([
      expect.objectContaining({
        source: 'inventory',
        purpose: 'Dead',
        batch_count: 1,
        seedling_count: 5,
        has_photos: false,
      }),
    ]);
  });

  it('tells the user a batch is now empty before closing when they withdraw all of it today', async () => {
    mockModalData();
    captureWithdrawals();
    const { user, state } = renderModal();

    await waitForDialog();
    await enterWithdrawDate(user, modalToday());
    await clickNextWhenEnabled(user);
    await typeQuantity(user, phaseInput(1, 'germinatingQuantityWithdrawn'), 5);
    await typeQuantity(user, phaseInput(1, 'activeGrowthQuantityWithdrawn'), 10);
    await typeQuantity(user, phaseInput(1, 'hardeningOffQuantityWithdrawn'), 8);
    await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 20);
    await clickNextWhenEnabled(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    expect(await screen.findByText(strings.EMPTY_BATCHES_AFTER_WITHDRAW)).toBeInTheDocument();
    expect(state.closeCount).toBe(0);

    await user.click(screen.getByRole('button', { name: strings.GOT_IT }));

    await waitFor(() => expect(state.closeCount).toBe(1));
  });

  it('keeps the modal open, reports the failure and uploads no photos when the withdrawal fails', async () => {
    mockModalData();
    mockError('post', WITHDRAWALS_URL);
    const uploads = captureRequests('post', PHOTOS_URL, { id: 1 });
    const { user, store, state } = renderModal();

    await advanceToPhotosWithOneSeedling(user);
    await attachPhoto(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
    // Closing here would tell the user the seedlings were withdrawn when the inventory is unchanged.
    expect(state.closeCount).toBe(0);
    expect(screen.getByRole('dialog', { name: strings.WITHDRAW_FROM_BATCHES })).toBeInTheDocument();
    expect(uploads).toHaveLength(0);
    expect(tracked(MIXPANEL_EVENTS.BATCH_WITHDRAWN)).toEqual([]);
  });

  it('uploads attached photos to the withdrawal that was just created', async () => {
    mockModalData();
    captureWithdrawals();
    const uploads = captureRequests('post', PHOTOS_URL, { id: 1 });
    const { user } = renderModal();

    await advanceToPhotosWithOneSeedling(user);
    await attachPhoto(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    await waitFor(() => expect(uploads).toHaveLength(1));
    expect(new URL(uploads[0].url).pathname).toBe(`/api/v1/nursery/withdrawals/${WITHDRAWAL_ID}/photos`);
  });

  it('does not mistake a batch it just emptied for an empty selection while photos upload', async () => {
    let rows = [buildBatchSearchRow({ id: '1' }, { readyQuantity: 3 })];
    let searches = 0;
    let finishUpload = () => undefined as void;
    const uploadHeld = new Promise<void>((resolve) => (finishUpload = resolve));
    mockModalData();
    server.use(
      http.post('/api/v1/search', () => {
        searches += 1;
        return HttpResponse.json({ status: 'ok', results: rows });
      }),
      http.post(WITHDRAWALS_URL, () => {
        rows = [buildBatchSearchRow({ id: '1' }, { readyQuantity: 0 })];
        return HttpResponse.json({ status: 'ok', withdrawal: { id: WITHDRAWAL_ID } });
      }),
      http.post(PHOTOS_URL, async () => {
        await uploadHeld;
        return HttpResponse.json({ status: 'ok', id: 1 });
      })
    );
    const { user, store, state } = renderModal();

    await waitForDialog();
    await enterWithdrawDate(user, modalToday());
    await clickNextWhenEnabled(user);
    await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 3);
    await clickNextWhenEnabled(user);
    await attachPhoto(user);
    const searchesBeforeWithdrawing = searches;
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    // The withdrawal refetches the batches, which come back empty while the photo is still uploading.
    await waitFor(() => expect(searches).toBeGreaterThan(searchesBeforeWithdrawing));
    await waitFor(() =>
      expect(
        Object.values(store.getState()['rtk-query'].queries).some(
          (query) =>
            query?.endpointName === 'listBatchesByIds' &&
            (query.data as NurseryBatchesSearchResponseElement[] | undefined)?.[0]?.['readyQuantity(raw)'] === 0
        )
      ).toBe(true)
    );
    expect(store.getState().snackbar.snackbars.toast).toBeNull();
    expect(state.closeCount).toBe(0);
    expect(screen.getByRole('dialog', { name: strings.WITHDRAW_FROM_BATCHES })).toBeInTheDocument();

    finishUpload();

    expect(await screen.findByText(strings.EMPTY_BATCHES_AFTER_WITHDRAW)).toBeInTheDocument();
    expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'success' });
  });

  it('reports the failure and closes when the batches cannot be loaded', async () => {
    mockModalData();
    mockError('post', '/api/v1/search');
    const { store, state } = renderModal();

    await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
    expect(store.getState().snackbar.snackbars.toast?.msg).not.toBe(strings.NO_BATCHES_TO_WITHDRAW_FROM);
    expect(state.closeCount).toBe(1);
  });

  it('tells the user there is nothing to withdraw and closes when every selected batch is empty', async () => {
    mockModalData({ batches: [buildBatchSearchRow({ id: '1' }, { readyQuantity: 0 })] });
    const { store, state } = renderModal();

    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({
        priority: 'critical',
        msg: strings.NO_BATCHES_TO_WITHDRAW_FROM,
      })
    );
    expect(state.closeCount).toBe(1);
    expect(screen.queryByRole('dialog', { name: strings.WITHDRAW_FROM_BATCHES })).not.toBeInTheDocument();
  });
});

describe('BatchWithdrawModal purposes and validation', () => {
  it('does not offer planting to contributors', async () => {
    mockModalData({ sites: [PLANTING_SITE] });
    renderModal({ organization: buildOrganization({ role: 'Contributor' }) });

    expect(await screen.findByRole('radio', { name: strings.DEAD })).toBeInTheDocument();
    expect(queryPlantingRadio()).not.toBeInTheDocument();
  });

  it.each(['Manager', 'Admin'] as const)('offers planting to a %s', async (role) => {
    mockModalData({ sites: [PLANTING_SITE] });
    renderModal({ organization: buildOrganization({ role }) });

    const planting = await findPlantingRadio();
    await waitFor(() => expect(planting).toBeEnabled());
  });

  it('requires a substratum before an out-plant withdrawal can continue', async () => {
    mockModalData({ sites: [SITE_WITH_TWO_SUBSTRATA] });
    const { user } = renderModal();

    await choosePlantingSite(user, SITE_WITH_TWO_SUBSTRATA.name);

    expect(nextButton()).toBeDisabled();

    await selectDropdownOption(user, 'substratum', 'Lower East');

    expect(nextButton()).toBeEnabled();
  });

  it('lets an out-plant withdrawal to a site without strata continue and submit with no substratum', async () => {
    const siteWithoutStrata = buildPlantingSite({ id: PLANTING_SITE_ID, name: 'Old Site', strata: [] });
    mockModalData({ sites: [siteWithoutStrata] });
    const withdrawals = captureWithdrawals();
    const { user } = renderModal();

    await user.click(await findPlantingRadio());
    await waitFor(() => expect(document.querySelector('#to-planting-site input')).not.toBeNull());
    await selectDropdownOption(user, 'to-planting-site', siteWithoutStrata.name);

    await waitFor(() => expect(nextButton()).toBeEnabled());
    expect(screen.queryByText(strings.STRATUM_REQUIRED)).not.toBeInTheDocument();
    expect(screen.queryByText(strings.SUBSTRATUM_REQUIRED)).not.toBeInTheDocument();

    await user.click(nextButton());
    await typeQuantity(user, outplantInput(1), 6);
    await clickNextWhenEnabled(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    const body = await withdrawals[0].json();
    expect(body).toMatchObject({ purpose: 'Out Plant', plantingSiteId: PLANTING_SITE_ID });
    expect(body).not.toHaveProperty('substratumId');
  });

  it('requires a destination nursery before a nursery transfer can continue', async () => {
    mockModalData();
    const { user } = renderModal({ organization: buildOrganization({ facilities: [NURSERY_A, NURSERY_B] }) });

    await user.click(await screen.findByRole('radio', { name: strings.NURSERY_TRANSFER }));

    expect(nextButton()).toBeDisabled();

    await selectDropdownOption(user, 'to-nursery', NURSERY_B.name);

    expect(nextButton()).toBeEnabled();
  });

  it('blocks continuing and explains why when a quantity exceeds what the batch holds', async () => {
    mockModalData();
    const { user } = renderModal();

    await waitForDialog();
    await clickNextWhenEnabled(user);
    await typeQuantity(user, phaseInput(1, 'germinatingQuantityWithdrawn'), 6);

    expect(screen.getByText(strings.formatString(strings.EXCEEDS_AVAILABLE_X, 5).toString())).toBeInTheDocument();
    expect(nextButton()).toBeDisabled();
  });

  describe('naming the nursery being withdrawn from', () => {
    it('states it in the summary rather than asking for it, when there is only one', async () => {
      mockModalData();
      renderModal();

      await waitForDialog();

      const summary = screen.getByText(strings.NURSERY).parentElement as HTMLElement;
      expect(within(summary).getByText('Test Nursery')).toBeInTheDocument();
      expect(screen.queryByText(strings.FROM_NURSERY_REQUIRED)).not.toBeInTheDocument();
    });

    it('follows the nursery the user picks when the batches span more than one', async () => {
      const northBatch = buildBatchSearchRow({ id: '1', batchNumber: 'N-001' }, { readyQuantity: 20 });
      const southBatch = buildBatchSearchRow(
        { id: '2', batchNumber: 'S-001', facility_id: String(NURSERY_B.id), facility_name: NURSERY_B.name },
        { readyQuantity: 30 }
      );
      mockModalData({ batches: [northBatch, southBatch] });
      const { user } = renderModal({
        batchIds: [1, 2],
        organization: buildOrganization({ facilities: [NURSERY_A, NURSERY_B] }),
      });

      await waitForDialog();
      await selectDropdownOption(user, 'from-nursery', NURSERY_B.name);

      const summary = screen.getByText(strings.NURSERY).parentElement as HTMLElement;
      expect(within(summary).getByText(NURSERY_B.name)).toBeInTheDocument();
    });
  });

  describe('with batches in two nurseries', () => {
    const NORTH_BATCH = buildBatchSearchRow({ id: '1', batchNumber: 'N-001' }, { readyQuantity: 20 });
    const SOUTH_BATCH = buildBatchSearchRow(
      { id: '2', batchNumber: 'S-001', facility_id: String(NURSERY_B.id), facility_name: NURSERY_B.name },
      { readyQuantity: 30 }
    );
    const organization = buildOrganization({ facilities: [NURSERY_A, NURSERY_B] });

    it('withdraws only from the nursery the user chose', async () => {
      mockModalData({ batches: [NORTH_BATCH, SOUTH_BATCH] });
      const withdrawals = captureWithdrawals();
      const { user } = renderModal({ batchIds: [1, 2], organization });

      await waitForDialog();
      await selectDropdownOption(user, 'from-nursery', NURSERY_A.name);
      await clickNextWhenEnabled(user);
      await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 4);
      await user.click(screen.getByRole('button', { name: strings.BACK }));

      await selectDropdownOption(user, 'from-nursery', NURSERY_B.name);
      await clickNextWhenEnabled(user);
      expect(phaseInput(1, 'readyQuantityWithdrawn')).toBeNull();
      await typeQuantity(user, phaseInput(2, 'readyQuantityWithdrawn'), 7);
      await clickNextWhenEnabled(user);
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

      await waitFor(() => expect(withdrawals).toHaveLength(1));
      expect(await withdrawals[0].json()).toMatchObject({
        facilityId: NURSERY_B.id,
        batchWithdrawals: [expect.objectContaining({ batchId: 2, readyQuantityWithdrawn: 7 })],
      });
    });

    it('clears entered quantities when the From nursery changes', async () => {
      mockModalData({ batches: [NORTH_BATCH, SOUTH_BATCH] });
      const { user } = renderModal({ batchIds: [1, 2], organization });

      await waitForDialog();
      await selectDropdownOption(user, 'from-nursery', NURSERY_A.name);
      await clickNextWhenEnabled(user);
      await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 4);
      await user.click(screen.getByRole('button', { name: strings.BACK }));

      await selectDropdownOption(user, 'from-nursery', NURSERY_B.name);
      await selectDropdownOption(user, 'from-nursery', NURSERY_A.name);
      await user.click(nextButton());

      expect(phaseInput(1, 'readyQuantityWithdrawn')).toHaveValue(null);
      expect(nextButton()).toBeDisabled();
    });
  });
});

describe('BatchWithdrawModal naming an Other withdrawal', () => {
  const SAVED_PURPOSES: WithdrawalCustomPurposePayload[] = [
    { id: 1, name: 'Sale', isArchived: false },
    { id: 2, name: 'Donation', isArchived: false },
  ];

  const customPurposeField = () => screen.getByPlaceholderText(strings.ENTER_OR_SELECT);
  const otherRadio = () => screen.getByRole('radio', { name: strings.OTHER_COLON });

  const typeCustomPurpose = async (user: UserEvent, name: string) => {
    await user.click(otherRadio());
    await user.click(customPurposeField());
    await user.paste(name);
  };

  const pickSavedPurpose = async (user: UserEvent, name: string) => {
    await user.click(otherRadio());
    await user.click(customPurposeField());
    await user.click(await screen.findByRole('option', { name }));
  };

  /** Withdraw one ready seedling and submit, whatever purpose the test has chosen. */
  const withdrawOneSeedling = async (user: UserEvent) => {
    await clickNextWhenEnabled(user);
    await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 1);
    await clickNextWhenEnabled(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
  };

  const adminOrganization = buildOrganization({ role: 'Admin' });

  /** The element a dialog treats as its backdrop: the container the dialog itself sits in. */
  const backdropOf = (dialog: HTMLElement) => dialog.parentElement as HTMLElement;

  const renameButton = (name: string) =>
    screen.getByRole('button', { name: strings.formatString(strings.RENAME_X, name) as string });

  // The option carries the actions an admin can take on the purpose, each of which has the purpose
  // name in its own label. Read out as the option's contents that becomes "Sale Rename Sale
  // Archive Sale", so the option says what it is itself.
  it('names each suggestion after its purpose, with the admin actions reachable inside it', async () => {
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const { user } = renderModal({ organization: adminOrganization });

    await waitForDialog();
    await user.click(otherRadio());
    await user.click(customPurposeField());

    const option = await screen.findByRole('option', { name: 'Sale' });

    expect(
      within(option).getByRole('button', { name: strings.formatString(strings.RENAME_X, 'Sale') as string })
    ).toBeInTheDocument();
    expect(
      within(option).getByRole('button', { name: strings.formatString(strings.ARCHIVE_X, 'Sale') as string })
    ).toBeInTheDocument();
  });

  it('says what each action on a saved purpose does when the admin hovers it', async () => {
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const { user } = renderModal({ organization: adminOrganization });

    await waitForDialog();
    await user.click(otherRadio());
    await user.click(customPurposeField());
    await screen.findByRole('option', { name: 'Sale' });
    await user.hover(renameButton('Sale'));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(strings.RENAME);
  });

  // The rename changes how past withdrawals and batch histories read, not the batches themselves.
  // Refetching those would pull the list the open withdrawal is built on out from under it.
  it('leaves the open withdrawal and its suggestion list alone when an admin renames a purpose', async () => {
    let batchSearches = 0;
    mockModalData({ customPurposes: SAVED_PURPOSES });
    server.use(
      http.post('/api/v1/search', async ({ request }) => {
        const body = (await request.json()) as { prefix?: string };
        if (body.prefix !== 'batches') {
          return HttpResponse.json({ status: 'ok', results: [] });
        }
        batchSearches += 1;
        return HttpResponse.json({ status: 'ok', results: [MIXED_BATCH] });
      })
    );
    mockPut('/api/v1/withdrawalCustomPurposes/:customPurposeId');
    const { user } = renderModal({ organization: adminOrganization });

    await waitForDialog();
    await user.click(notesField());
    await user.paste('Root rot');
    await pickSavedPurpose(user, 'Sale');
    // Picking a suggestion closes the list; reopen it to reach the purpose's own actions.
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const searchesBeforeRename = batchSearches;

    await user.click(renameButton('Sale'));
    const listbox = await screen.findByRole('listbox');
    await user.clear(within(listbox).getByRole('textbox'));
    await user.paste('Resale');
    mockGet('/api/v1/withdrawalCustomPurposes', {
      customPurposes: [{ id: 1, name: 'Resale', isArchived: false }, SAVED_PURPOSES[1]],
    });
    await user.keyboard('{Enter}');

    // The renamed purpose is still there to pick, in the list the admin renamed it in.
    expect(await screen.findByRole('option', { name: 'Resale' })).toBeInTheDocument();
    expect(dialogOnScreen()).toBeInTheDocument();
    expect(notesField()).toHaveValue('Root rot');
    expect(batchSearches).toBe(searchesBeforeRename);
  });

  it('keeps the withdrawal and its draft when the admin backs out of archiving a purpose', async () => {
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const { user, state } = renderModal({ organization: adminOrganization });

    await waitForDialog();
    await typeCustomPurpose(user, 'Sal');
    await user.click(screen.getByRole('button', { name: strings.formatString(strings.ARCHIVE_X, 'Sale') as string }));

    const confirmation = await screen.findByRole('dialog', {
      name: strings.formatString(strings.ARCHIVE_X, 'Sale') as string,
    });
    // Both dialogs recognize this backdrop as their own, so without isolating the inner one the
    // withdrawal is closed too and the draft it was holding is reset.
    await user.click(backdropOf(confirmation));

    await waitFor(() => expect(screen.queryByText(strings.ARE_YOU_SURE)).not.toBeInTheDocument());
    expect(state.closeCount).toBe(0);
    expect(customPurposeField()).toHaveValue('Sal');
  });

  it('holds the user on the purpose step until a rename has been saved', async () => {
    let answerRename: () => void = () => undefined;
    const renameAnswered = new Promise<void>((resolve) => {
      answerRename = resolve;
    });
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const withdrawals = captureWithdrawals();
    server.use(
      http.put('/api/v1/withdrawalCustomPurposes/:customPurposeId', async () => {
        await renameAnswered;
        return HttpResponse.json({ status: 'ok' });
      })
    );
    const { user } = renderModal({ organization: adminOrganization });

    await waitForDialog();
    await pickSavedPurpose(user, 'Sale');
    // Picking a suggestion closes the list; reopen it to reach the purpose's own actions.
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.click(screen.getByRole('button', { name: strings.formatString(strings.RENAME_X, 'Sale') as string }));
    const listbox = await screen.findByRole('listbox');
    await user.clear(within(listbox).getByRole('textbox'));
    await user.paste('Resale');
    await user.keyboard('{Enter}');

    // Advancing now would carry "Sale", which the rename is in the middle of retiring.
    await waitFor(() => expect(nextButton()).toBeDisabled());

    answerRename();
    mockGet('/api/v1/withdrawalCustomPurposes', {
      customPurposes: [{ id: 1, name: 'Resale', isArchived: false }, SAVED_PURPOSES[1]],
    });
    await waitFor(() => expect(customPurposeField()).toHaveValue('Resale'));

    await withdrawOneSeedling(user);

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    expect(await withdrawals[0].json()).toMatchObject({ purpose: 'Other', customPurpose: 'Resale' });
  });

  it('sends the saved purpose the user picked for an Other withdrawal', async () => {
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const withdrawals = captureWithdrawals();
    const { user } = renderModal();

    await waitForDialog();
    await pickSavedPurpose(user, 'Sale');
    await withdrawOneSeedling(user);

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    expect(await withdrawals[0].json()).toMatchObject({ purpose: 'Other', customPurpose: 'Sale' });
  });

  it('takes no name until the withdrawal is an Other one', async () => {
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const { user } = renderModal();

    await waitForDialog();

    expect(customPurposeField()).toBeDisabled();

    await user.click(otherRadio());

    expect(customPurposeField()).toBeEnabled();
  });

  it('sends a name the organization has not saved before as the user typed it', async () => {
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const withdrawals = captureWithdrawals();
    const { user } = renderModal();

    await waitForDialog();
    await typeCustomPurpose(user, '  Giveaway  ');
    await withdrawOneSeedling(user);

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    // Trimmed, because the server matches " Giveaway " to an existing Giveaway but would save the
    // padding on a new one.
    expect(await withdrawals[0].json()).toMatchObject({ purpose: 'Other', customPurpose: 'Giveaway' });
  });

  it('sends no name when the user leaves the field blank', async () => {
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const withdrawals = captureWithdrawals();
    const { user } = renderModal();

    await waitForDialog();
    await user.click(otherRadio());
    await withdrawOneSeedling(user);

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    const body = await withdrawals[0].json();
    expect(body).toMatchObject({ purpose: 'Other' });
    expect(body).not.toHaveProperty('customPurpose');
  });

  it('drops a name the user typed before switching to another purpose', async () => {
    mockModalData({ customPurposes: SAVED_PURPOSES });
    const withdrawals = captureWithdrawals();
    const { user } = renderModal();

    await waitForDialog();
    await typeCustomPurpose(user, 'Sale');
    await user.click(screen.getByRole('radio', { name: strings.DEAD }));

    await waitFor(() => expect(customPurposeField()).toHaveValue(''));

    await withdrawOneSeedling(user);

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    const body = await withdrawals[0].json();
    expect(body).toMatchObject({ purpose: 'Dead' });
    expect(body).not.toHaveProperty('customPurpose');
  });

  // Silently shortening the name would save something other than what the field shows, and the
  // field keeps showing the longer text either way.
  it('refuses to go on while the name is longer than the server accepts', async () => {
    mockModalData();
    const { user } = renderModal();

    await waitForDialog();
    await typeCustomPurpose(user, 'S'.repeat(51));

    await waitFor(() => expect(nextButton()).toBeDisabled());
    expect(customPurposeField()).toHaveValue('S'.repeat(51));
    expect(screen.getByText(strings.formatString(strings.NAME_MAXIMUM_LENGTH_X, 50) as string)).toBeInTheDocument();
  });

  it('sends a name of the greatest length the server accepts', async () => {
    mockModalData();
    const withdrawals = captureWithdrawals();
    const { user } = renderModal();

    await waitForDialog();
    await typeCustomPurpose(user, 'S'.repeat(50));
    await withdrawOneSeedling(user);

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    expect(await withdrawals[0].json()).toMatchObject({ purpose: 'Other', customPurpose: 'S'.repeat(50) });
  });
});

describe('BatchWithdrawModal stratum and substratum auto-selection', () => {
  it('fills in the only stratum and its only substratum so the user can continue', async () => {
    mockModalData({ sites: [PLANTING_SITE] });
    const { user } = renderModal();

    await choosePlantingSite(user, PLANTING_SITE.name);

    await waitFor(() => expect(selectedSubstratum()).toBe('Upper Substratum'));
    expect(selectedStratum()).toBe('Upper Stratum');
    expect(nextButton()).toBeEnabled();
  });

  it('fills in the only stratum but leaves a choice of substrata to the user', async () => {
    mockModalData({ sites: [SITE_WITH_TWO_SUBSTRATA] });
    const { user } = renderModal();

    await choosePlantingSite(user, SITE_WITH_TWO_SUBSTRATA.name);

    await waitFor(() => expect(selectedStratum()).toBe('Lower Stratum'));
    expect(selectedSubstratum()).toBe('');
    expect(nextButton()).toBeDisabled();
  });

  it('fills in nothing when the site has several strata', async () => {
    mockModalData({ sites: [SITE_WITH_TWO_STRATA] });
    const { user } = renderModal();

    await choosePlantingSite(user, SITE_WITH_TWO_STRATA.name);

    expect(selectedStratum()).toBe('');
    expect(selectedSubstratum()).toBe('');
    expect(nextButton()).toBeDisabled();
  });

  it('fills in the stratum and substratum the selected planting season leaves as the only choice', async () => {
    mockModalData({ sites: [SITE_WITH_TWO_STRATA], seasons: [PLANTING_SEASON] });
    const withdrawals = captureWithdrawals();
    const { user } = renderModal();

    await choosePlantingSite(user, SITE_WITH_TWO_STRATA.name);
    expect(selectedStratum()).toBe('');

    await selectDropdownOption(user, 'planting-season', PLANTING_SEASON.name);

    await waitFor(() => expect(selectedSubstratum()).toBe('Upper Substratum'));
    expect(selectedStratum()).toBe('Upper Stratum');

    await clickNextWhenEnabled(user);
    await typeQuantity(user, outplantInput(1), 6);
    await clickNextWhenEnabled(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    expect(await withdrawals[0].json()).toMatchObject({
      plantingSiteId: PLANTING_SITE_ID,
      plantingSeasonId: PLANTING_SEASON_ID,
      substratumId: SUBSTRATUM_ID,
    });
  });
});

describe('BatchWithdrawModal on a page that keeps it mounted while closed', () => {
  /** Mirrors InventoryBatchView, which renders the modal permanently and toggles `open`. */
  const AlwaysMountedHost = ({ initiallyOpen }: { initiallyOpen: boolean }) => {
    const [open, setOpen] = useState(initiallyOpen);
    const [batchId, setBatchId] = useState(1);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open withdrawal</button>
        <button onClick={() => setBatchId(2)}>Go to batch 2</button>
        <BatchWithdrawModal open={open} batchIds={[batchId]} onClose={() => setOpen(false)} />
      </>
    );
  };

  // The lazy batch query registers in the store as soon as it is triggered, so this tells
  // synchronously whether the closed modal started loading, before any response could arrive.
  const hasRequestedBatches = (store: ReturnType<typeof renderWithProviders>['store']) =>
    Object.values(store.getState()['rtk-query'].queries).some((query) => query?.endpointName === 'listBatchesByIds');

  it('does not report an empty batch until the user tries to withdraw from it', async () => {
    mockModalData({ batches: [buildBatchSearchRow({ id: '1' }, { readyQuantity: 0 })] });
    const { user, store } = renderWithProviders(<AlwaysMountedHost initiallyOpen={false} />);

    expect(hasRequestedBatches(store)).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));

    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({
        priority: 'critical',
        msg: strings.NO_BATCHES_TO_WITHDRAW_FROM,
      })
    );
  });

  it('opens for a batch with stock after an empty batch was checked on the same page', async () => {
    const rowsById: Record<string, NurseryBatchesSearchResponseElement> = {
      '1': buildBatchSearchRow({ id: '1', batchNumber: 'EMPTY-001' }, { readyQuantity: 0 }),
      '2': buildBatchSearchRow({ id: '2', batchNumber: 'STOCKED-002' }, { readyQuantity: 10 }),
    };
    mockModalData();
    server.use(
      http.post('/api/v1/search', async ({ request }) => {
        const body = (await request.json()) as { search: { children: { field: string; values: string[] }[] } };
        const ids = body.search.children.find((child) => child.field === 'id')?.values ?? [];
        return HttpResponse.json({ status: 'ok', results: ids.map((id) => rowsById[id]).filter(Boolean) });
      })
    );
    const { user, store } = renderWithProviders(<AlwaysMountedHost initiallyOpen={false} />);

    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));
    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({ msg: strings.NO_BATCHES_TO_WITHDRAW_FROM })
    );

    await user.click(screen.getByRole('button', { name: 'Go to batch 2' }));
    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));

    // The empty result for batch 1 must not close the modal before batch 2's result arrives.
    expect(await waitForDialog()).toBeInTheDocument();
    expect(await screen.findByText('STOCKED-002')).toBeInTheDocument();
    expect(screen.queryByText('EMPTY-001')).not.toBeInTheDocument();
  });

  it('checks again when reopened for a batch that was empty last time', async () => {
    let rows = [buildBatchSearchRow({ id: '1', batchNumber: 'B-001' }, { readyQuantity: 0 })];
    mockModalData();
    server.use(http.post('/api/v1/search', () => HttpResponse.json({ status: 'ok', results: rows })));
    const { user, store } = renderWithProviders(<AlwaysMountedHost initiallyOpen={false} />);

    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));
    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({ msg: strings.NO_BATCHES_TO_WITHDRAW_FROM })
    );

    // Stock added somewhere this page doesn't know about, such as another session.
    rows = [buildBatchSearchRow({ id: '1', batchNumber: 'B-001' }, { readyQuantity: 10 })];
    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));

    expect(await waitForDialog()).toBeInTheDocument();
    expect(await screen.findByText('B-001')).toBeInTheDocument();
  });

  it('reports a failed search instead of an empty batch when reopened', async () => {
    let failSearch = false;
    mockModalData();
    server.use(
      http.post('/api/v1/search', () =>
        failSearch
          ? HttpResponse.json({ status: 'error', error: { message: 'failed' } }, { status: 500 })
          : HttpResponse.json({ status: 'ok', results: [buildBatchSearchRow({ id: '1' }, { readyQuantity: 0 })] })
      )
    );
    const { user, store } = renderWithProviders(<AlwaysMountedHost initiallyOpen={false} />);

    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));
    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({ msg: strings.NO_BATCHES_TO_WITHDRAW_FROM })
    );

    // The earlier empty result is still cached, but it says nothing about the batch now.
    failSearch = true;
    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));

    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast?.msg).not.toBe(strings.NO_BATCHES_TO_WITHDRAW_FROM)
    );
    expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' });
    expect(screen.queryByRole('dialog', { name: strings.WITHDRAW_FROM_BATCHES })).not.toBeInTheDocument();
  });

  it('does not offer a previous result to withdraw from while checking the batches again', async () => {
    let searchState: 'ok' | 'held' = 'ok';
    let failHeldSearch = () => undefined as void;
    const heldSearch = new Promise<void>((resolve) => (failHeldSearch = resolve));
    mockModalData();
    server.use(
      http.post('/api/v1/search', async () => {
        if (searchState === 'held') {
          await heldSearch;
          return HttpResponse.json({ status: 'error', error: { message: 'failed' } }, { status: 500 });
        }
        return HttpResponse.json({ status: 'ok', results: [buildBatchSearchRow({ id: '1' }, { readyQuantity: 10 })] });
      })
    );
    const { user, store } = renderWithProviders(<AlwaysMountedHost initiallyOpen={false} />);

    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));
    await waitForDialog();
    await user.click(screen.getByRole('button', { name: strings.CANCEL }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    searchState = 'held';
    await user.click(screen.getByRole('button', { name: 'Open withdrawal' }));

    // Anything entered now would be based on the earlier result, and lost or left behind if the
    // search then fails.
    await waitFor(() =>
      expect(
        Object.values(store.getState()['rtk-query'].queries).some(
          (query) => query?.endpointName === 'listBatchesByIds' && query.status === QueryStatus.pending
        )
      ).toBe(true)
    );
    expect(screen.queryByRole('dialog', { name: strings.WITHDRAW_FROM_BATCHES })).not.toBeInTheDocument();

    failHeldSearch();
    await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
    expect(screen.queryByRole('dialog', { name: strings.WITHDRAW_FROM_BATCHES })).not.toBeInTheDocument();
  });

  it('keeps the success message after the user dismisses the empty-batch notice', async () => {
    let rows = [buildBatchSearchRow({ id: '1' }, { readyQuantity: 3 })];
    mockModalData();
    server.use(
      http.post('/api/v1/search', () => HttpResponse.json({ status: 'ok', results: rows })),
      http.post(WITHDRAWALS_URL, () => {
        rows = [buildBatchSearchRow({ id: '1' }, { readyQuantity: 0 })];
        return HttpResponse.json({ status: 'ok', withdrawal: { id: WITHDRAWAL_ID } });
      })
    );
    const { user, store } = renderWithProviders(<AlwaysMountedHost initiallyOpen />);

    await waitForDialog();
    await enterWithdrawDate(user, modalToday());
    await clickNextWhenEnabled(user);
    await typeQuantity(user, phaseInput(1, 'readyQuantityWithdrawn'), 3);
    await clickNextWhenEnabled(user);
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
    await user.click(await screen.findByRole('button', { name: strings.GOT_IT }));

    await waitFor(() => expect(screen.queryByText(strings.EMPTY_BATCHES_AFTER_WITHDRAW)).not.toBeInTheDocument());
    expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'success' });
  });
});

describe('BatchWithdrawModal while the batches refresh behind it', () => {
  // A refetch the modal didn't start says nothing about whether the withdrawal being filled in is
  // still valid, and blanking the dialog for it loses whatever the user had open or half typed.
  it('keeps a half-filled withdrawal on screen while the batch list is refetched behind it', async () => {
    let releaseRefetch = () => undefined as void;
    const heldRefetch = new Promise<void>((resolve) => (releaseRefetch = resolve));
    let batchSearches = 0;
    mockModalData();
    server.use(
      http.post('/api/v1/search', async ({ request }) => {
        const body = (await request.json()) as { prefix?: string };
        if (body.prefix !== 'batches') {
          return HttpResponse.json({ status: 'ok', results: [] });
        }
        batchSearches += 1;
        if (batchSearches > 1) {
          await heldRefetch;
        }
        return HttpResponse.json({ status: 'ok', results: [MIXED_BATCH] });
      })
    );
    const { user, store } = renderModal();

    await waitForDialog();
    await user.click(notesField());
    await user.paste('Root rot');

    // A batch changing anywhere else in the app — another screen, another tab — invalidates the
    // list this modal is reading.
    act(() => {
      store.dispatch(baseApi.util.invalidateTags([{ type: QueryTagTypes.NurseryBatches, id: 'LIST' }]));
    });
    await waitFor(() => expect(isSearchingBatches(store)).toBe(true));

    expect(dialogOnScreen()).toBeInTheDocument();
    expect(notesField()).toHaveValue('Root rot');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    releaseRefetch();
    await waitFor(() => expect(isSearchingBatches(store)).toBe(false));
    expect(dialogOnScreen()).toBeInTheDocument();
  });

  // The draft survives the refetch, but the quantities in it were checked against batch numbers
  // that are being re-read, so nothing may be sent until the answer lands.
  it('refuses to submit a withdrawal while the batches it was entered against are being re-read', async () => {
    let releaseRefetch = () => undefined as void;
    const heldRefetch = new Promise<void>((resolve) => (releaseRefetch = resolve));
    let batchSearches = 0;
    mockModalData();
    server.use(
      http.post('/api/v1/search', async ({ request }) => {
        const body = (await request.json()) as { prefix?: string };
        if (body.prefix !== 'batches') {
          return HttpResponse.json({ status: 'ok', results: [] });
        }
        batchSearches += 1;
        if (batchSearches > 1) {
          await heldRefetch;
        }
        return HttpResponse.json({ status: 'ok', results: [MIXED_BATCH] });
      })
    );
    const withdrawals = captureWithdrawals();
    const { user, store } = renderModal();

    await advanceToPhotosWithOneSeedling(user);

    act(() => {
      store.dispatch(baseApi.util.invalidateTags([{ type: QueryTagTypes.NurseryBatches, id: 'LIST' }]));
    });
    await waitFor(() => expect(isSearchingBatches(store)).toBe(true));

    await waitFor(() => expect(withdrawButton()).toBeDisabled());

    releaseRefetch();
    await waitFor(() => expect(withdrawButton()).toBeEnabled());
    expect(withdrawals).toHaveLength(0);

    await user.click(withdrawButton());

    await waitFor(() => expect(withdrawals).toHaveLength(1));
    expect(await withdrawals[0].json()).toMatchObject({
      batchWithdrawals: [expect.objectContaining({ batchId: 1, readyQuantityWithdrawn: 1 })],
    });
  });
});
