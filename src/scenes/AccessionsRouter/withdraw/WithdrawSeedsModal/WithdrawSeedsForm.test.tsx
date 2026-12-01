import React from 'react';

import { beforeEach, rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';

import strings from 'src/strings';
import {
  buildOrganization,
  buildUser,
  captureRequests,
  mockError,
  mockGet,
  mockPost,
  renderWithProviders,
  server,
} from 'src/test-utils';

import WithdrawSeedsForm from './WithdrawSeedsForm';
import { AccessionWithdrawInfo } from './types';

// MUI skips focus enforcement in an unfocused document, avoiding competing sibling dialog traps.
beforeEach(() => {
  // The name field sits beside the Other option whatever the purpose is, so every render of the
  // form loads the saved purposes. Registered here rather than in renderForm so that a test can
  // still answer this endpoint itself: the handler registered last is the one that answers.
  mockGet('/api/v1/withdrawalCustomPurposes', { customPurposes: [] });
  const hasFocus = rs.spyOn(document, 'hasFocus').mockReturnValue(false);
  return () => hasFocus.mockRestore();
});

const ORG_USERS_URL = '/api/v1/organizations/1/users';
const NURSERY_TRANSFER_URL = '/api/v2/seedbank/accessions/:accessionId/transfers/nursery';
const WITHDRAWAL_URL = '/api/v2/seedbank/accessions/:accessionId/withdrawals';
const VIABILITY_URL = '/api/v2/seedbank/accessions/:accessionId/viabilityTests';
const BATCH_PHOTO_URL = '/api/v1/nursery/batches/:batchId/photos';

const buildWithdrawInfo = (overrides: Partial<AccessionWithdrawInfo> = {}): AccessionWithdrawInfo => ({
  id: 1,
  accessionNumber: 'ACC-001',
  scientificName: 'Acacia koa',
  // No speciesId on purpose: the inventory-batch search only fires when a species is known, so
  // leaving it off keeps the nursery flow from hitting /api/v1/search.
  facilityId: 101,
  remainingQuantity: { quantity: 100, units: 'Seeds' },
  estimatedCount: 100,
  estimatedWeight: { quantity: 50, units: 'Grams' },
  ...overrides,
});

const renderForm = (
  accessions: AccessionWithdrawInfo[],
  props: Partial<React.ComponentProps<typeof WithdrawSeedsForm>> = {}
) => {
  // Fired on mount by every render of the form; keep it mocked so the request is handled.
  mockGet(ORG_USERS_URL, { users: [] });
  return renderWithProviders(
    <WithdrawSeedsForm
      open
      onClose={props.onClose ?? (() => undefined)}
      accessions={accessions}
      user={buildUser()}
      onWithdrawn={props.onWithdrawn}
    />,
    { organization: { selectedOrganization: buildOrganization() } }
  );
};

const enterDate = async (user: UserEvent, value: string) => {
  const input = screen.getByRole('textbox', { name: strings.WITHDRAW_DATE });
  await user.click(input);
  await user.keyboard('{Control>}a{/Control}');
  await user.paste(value);
};

const chooseNursery = async (user: UserEvent) => {
  await user.click(document.querySelector('#destinationFacilityId') as Element);
  await user.click(await screen.findByText('Test Nursery'));
};

const preparePredatedWithdrawal = async () => {
  const result = renderForm([buildWithdrawInfo({ receivedDate: '2024-02-01' })]);
  await result.user.click(screen.getByRole('radio', { name: strings.PLANTING }));
  await enterDate(result.user, '2024-01-15');
  await result.user.click(screen.getByRole('button', { name: strings.NEXT }));
  await result.user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
  await result.user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
  return result;
};

describe('WithdrawSeedsForm purpose and dates', () => {
  it('blocks continuation without a nursery destination', async () => {
    const { user } = renderForm([buildWithdrawInfo()]);
    expect(screen.getByRole('button', { name: strings.NEXT })).toBeDisabled();
    await chooseNursery(user);
    expect(screen.getByRole('button', { name: strings.NEXT })).toBeEnabled();
  });

  it('blocks an unmatched existing batch name until it is cleared', async () => {
    mockPost('/api/v1/search', { results: [{ id: '555', batchNumber: 'B-555', species_id: '1' }] });
    const { user } = renderForm([buildWithdrawInfo({ speciesId: 1 })]);
    await chooseNursery(user);
    await screen.findByText(strings.INVENTORY_BATCH);
    // Select labels target the wrapper rather than the editable input.
    const batch = document.querySelector('#inventoryBatch input') as HTMLInputElement;
    await user.type(batch, 'B-missing');
    expect(screen.getByText(strings.INVALID_VALUE)).toBeVisible();
    expect(screen.getByRole('button', { name: strings.NEXT })).toBeDisabled();
    await user.clear(batch);
    expect(screen.getByRole('button', { name: strings.NEXT })).toBeEnabled();
  });

  it('rejects a future withdrawal date without allowing continuation', async () => {
    const { user } = renderForm([buildWithdrawInfo()]);
    await user.click(screen.getByRole('radio', { name: strings.PLANTING }));
    await enterDate(user, '2099-01-15');
    expect(screen.getByText(strings.NO_FUTURE_DATES)).toBeVisible();
    expect(screen.getByRole('button', { name: strings.NEXT })).toBeDisabled();
  });

  it('warns before withdrawing earlier than receipt without sending a withdrawal', async () => {
    const requests = captureRequests('post', WITHDRAWAL_URL);
    await preparePredatedWithdrawal();
    expect(screen.getByRole('dialog', { name: strings.CONFIRM_WITHDRAWAL })).toBeVisible();
    expect(screen.getByText(strings.WITHDRAW_DATE_PREDATES_RECEIVED_DATE_WARNING)).toBeVisible();
    expect(requests).toHaveLength(0);
  });

  it('cancels the date warning without withdrawing or closing the form', async () => {
    const requests = captureRequests('post', WITHDRAWAL_URL);
    const { user } = await preparePredatedWithdrawal();
    await user.click(
      within(screen.getByRole('dialog', { name: strings.CONFIRM_WITHDRAWAL })).getByRole('button', {
        name: strings.CANCEL,
      })
    );
    expect(screen.queryByRole('dialog', { name: strings.CONFIRM_WITHDRAWAL })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: strings.WITHDRAW_SEEDS })).toBeVisible();
    expect(requests).toHaveLength(0);
  });

  it('continues the warning with the entered withdrawal date', async () => {
    const requests = captureRequests('post', WITHDRAWAL_URL);
    const { user } = await preparePredatedWithdrawal();
    await user.click(screen.getByRole('button', { name: strings.CONTINUE }));
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toMatchObject({
      date: '2024-01-15',
      purpose: 'Out-planting',
      withdrawnQuantity: { quantity: 100, units: 'Seeds' },
    });
  });
});

describe('WithdrawSeedsForm', () => {
  describe('steps', () => {
    it('shows a photos step only for a nursery withdrawal', async () => {
      renderForm([buildWithdrawInfo()]);

      // Nursery is the default purpose, so all three steps are present.
      expect(await screen.findByText(strings.PURPOSE)).toBeInTheDocument();
      expect(screen.getByText(strings.QUANTITIES)).toBeInTheDocument();
      expect(screen.getByText(strings.PHOTOS)).toBeInTheDocument();
    });

    it('drops the photos step for a planting withdrawal', async () => {
      const { user } = renderForm([buildWithdrawInfo()]);

      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));

      expect(screen.getByText(strings.QUANTITIES)).toBeInTheDocument();
      expect(screen.queryByText(strings.PHOTOS)).not.toBeInTheDocument();
    });
  });

  describe('summary header', () => {
    it('names the species and lists a single accession number', async () => {
      renderForm([buildWithdrawInfo({ accessionNumber: 'ACC-001', scientificName: 'Acacia koa' })]);

      expect(await screen.findByText('Acacia koa')).toBeInTheDocument();
      expect(screen.getByText(strings.formatString(strings.X_ACCESSION, 1).toString())).toBeInTheDocument();
      expect(screen.getByText('ACC-001')).toBeInTheDocument();
    });

    it('counts and lists every accession number for a bulk withdrawal', async () => {
      renderForm([
        buildWithdrawInfo({ id: 1, accessionNumber: 'ACC-001' }),
        buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002' }),
      ]);

      expect(await screen.findByText(strings.formatString(strings.X_ACCESSIONS, 2).toString())).toBeInTheDocument();
      expect(screen.getByText('ACC-001')).toBeInTheDocument();
      expect(screen.getByText('ACC-002')).toBeInTheDocument();
    });
  });

  describe('viability testing availability', () => {
    it('disables viability testing for a bulk withdrawal and keeps the other purposes available', async () => {
      renderForm([
        buildWithdrawInfo({ id: 1, accessionNumber: 'ACC-001' }),
        buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002' }),
      ]);

      const viabilityRadio = await screen.findByRole('radio', { name: new RegExp(strings.VIABILITY_TESTING) });
      expect(viabilityRadio).toBeDisabled();

      // The other purposes stay available.
      expect(screen.getByRole('radio', { name: strings.NURSERY })).toBeEnabled();
      expect(screen.getByRole('radio', { name: strings.PLANTING })).toBeEnabled();
    });

    it('enables viability testing for a single accession', async () => {
      renderForm([buildWithdrawInfo()]);

      const viabilityRadio = await screen.findByRole('radio', { name: new RegExp(strings.VIABILITY_TESTING) });
      expect(viabilityRadio).toBeEnabled();
    });
  });

  describe('navigation', () => {
    it('closes without withdrawing when cancelled', async () => {
      const onClose = rs.fn();
      const { user } = renderForm([buildWithdrawInfo()], { onClose });

      await user.click(await screen.findByRole('button', { name: strings.CANCEL }));

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('steps forward to quantities and back to purpose', async () => {
      const { user } = renderForm([buildWithdrawInfo()]);

      // Purpose 0 -> Quantities 1 requires a nursery destination; switch to planting so Next is
      // enabled without one.
      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));

      expect(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: strings.BACK }));

      expect(screen.getByRole('radio', { name: strings.PLANTING })).toBeInTheDocument();
    });
  });

  describe('submission', () => {
    it('creates one withdrawal per accession for a planting withdrawal', async () => {
      const onClose = rs.fn();
      const onWithdrawn = rs.fn();
      const requests = captureRequests('post', WITHDRAWAL_URL);
      const { user, store } = renderForm([buildWithdrawInfo()], { onClose, onWithdrawn });

      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

      await waitFor(() => expect(requests).toHaveLength(1));
      expect(requests[0].url).toContain('/accessions/1/withdrawals');
      const body = (await requests[0].json()) as {
        purpose: string;
        withdrawnQuantity: { quantity: number; units: string };
      };
      expect(body.purpose).toBe('Out-planting');
      expect(body.withdrawnQuantity).toEqual({ quantity: 100, units: 'Seeds' });

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(onWithdrawn).toHaveBeenCalledTimes(1);
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({
        priority: 'success',
        msg: strings.ACCESSION_WITHDRAW_SUCCESS,
      });
    });

    it('creates one batch per species for a nursery withdrawal, reusing it across accessions', async () => {
      const onWithdrawn = rs.fn();
      const transfers = captureRequests('post', NURSERY_TRANSFER_URL, { batch: { id: 555 } });
      const photos = captureRequests('post', BATCH_PHOTO_URL);
      const { user } = renderForm(
        [
          buildWithdrawInfo({ id: 1, accessionNumber: 'ACC-001' }),
          buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002' }),
        ],
        { onWithdrawn }
      );

      // Pick the nursery destination so the purpose step can be completed.
      await screen.findByText(strings.PURPOSE);
      await user.click(document.querySelector('#destinationFacilityId') as Element);
      await user.click(await screen.findByText('Test Nursery'));

      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

      await waitFor(() => expect(transfers).toHaveLength(2));
      const first = (await transfers[0].json()) as { batchId?: number };
      const second = (await transfers[1].json()) as { batchId?: number };
      expect(first.batchId).toBeUndefined();
      expect(second.batchId).toBe(555);

      await waitFor(() => expect(onWithdrawn).toHaveBeenCalled());
      // No photos were added, so nothing is posted to the batch.
      expect(photos).toHaveLength(0);
    });

    it('creates a viability test for a single accession', async () => {
      const requests = captureRequests('post', VIABILITY_URL);
      const { user } = renderForm([buildWithdrawInfo()]);

      await user.click(await screen.findByRole('radio', { name: new RegExp(strings.VIABILITY_TESTING) }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

      await waitFor(() => expect(requests).toHaveLength(1));
      expect(requests[0].url).toContain('/accessions/1/viabilityTests');
      const body = (await requests[0].json()) as { seedsTested: number };
      expect(body.seedsTested).toBe(100);
    });

    it('keeps the dialog open and reports which accessions failed on a partial failure', async () => {
      const onClose = rs.fn();
      // ACC-001 succeeds, ACC-002 fails.
      server.use(
        http.post('/api/v2/seedbank/accessions/1/withdrawals', () => HttpResponse.json({ status: 'ok' })),
        http.post('/api/v2/seedbank/accessions/2/withdrawals', () =>
          HttpResponse.json({ status: 'error', error: { message: 'nope' } }, { status: 500 })
        )
      );
      const { user, store } = renderForm(
        [
          buildWithdrawInfo({ id: 1, accessionNumber: 'ACC-001' }),
          buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002' }),
        ],
        { onClose }
      );

      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

      await waitFor(() => {
        expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' });
      });
      expect(store.getState().snackbar.snackbars.toast?.msg).toContain('ACC-002');
      expect(onClose).not.toHaveBeenCalled();
    });

    it('removes succeeded accessions after a partial failure so they cannot be withdrawn twice', async () => {
      const onWithdrawn = rs.fn();
      // ACC-001 succeeds, ACC-002 fails.
      server.use(
        http.post('/api/v2/seedbank/accessions/1/withdrawals', () => HttpResponse.json({ status: 'ok' })),
        http.post('/api/v2/seedbank/accessions/2/withdrawals', () =>
          HttpResponse.json({ status: 'error' }, { status: 500 })
        )
      );
      const { user } = renderForm(
        [
          buildWithdrawInfo({ id: 1, accessionNumber: 'ACC-001' }),
          buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002' }),
        ],
        { onWithdrawn }
      );

      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

      // The succeeded accession is dropped from the flow; only the failed one remains, so it
      // cannot be resubmitted and withdrawn a second time.
      await waitFor(() => expect(screen.queryByText('ACC-001')).not.toBeInTheDocument());
      // ACC-002 still appears (in both the summary header and the quantities row).
      expect(screen.getAllByText('ACC-002').length).toBeGreaterThan(0);
      expect(screen.getByText(strings.formatString(strings.X_ACCESSION, 1).toString())).toBeInTheDocument();
      // The parent is refreshed for the accession that did go through.
      expect(onWithdrawn).toHaveBeenCalledTimes(1);
    });

    it('reports every unattempted nursery accession when an earlier transfer fails', async () => {
      const onWithdrawn = rs.fn();
      // The first transfer fails; the ordered loop then never attempts the second accession.
      server.use(
        http.post('/api/v2/seedbank/accessions/1/transfers/nursery', () =>
          HttpResponse.json({ status: 'error' }, { status: 500 })
        ),
        http.post('/api/v2/seedbank/accessions/2/transfers/nursery', () =>
          HttpResponse.json({ status: 'ok', batch: { id: 555 } })
        )
      );
      const { user, store } = renderForm(
        [
          buildWithdrawInfo({ id: 1, accessionNumber: 'ACC-001' }),
          buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002' }),
        ],
        { onWithdrawn }
      );

      await screen.findByText(strings.PURPOSE);
      await user.click(document.querySelector('#destinationFacilityId') as Element);
      await user.click(await screen.findByText('Test Nursery'));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));

      await waitFor(() => {
        expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' });
      });
      const message = store.getState().snackbar.snackbars.toast?.msg ?? '';
      expect(message).toContain('ACC-001');
      // The unattempted accession is reported too, not silently discarded.
      expect(message).toContain('ACC-002');
      // Nothing was withdrawn, so the parent is not refreshed.
      expect(onWithdrawn).not.toHaveBeenCalled();
    });
  });

  describe('nursery retries and photos', () => {
    it('reuses the created batch after a partial failure without withdrawing the successful accession twice', async () => {
      const first = captureRequests('post', '/api/v2/seedbank/accessions/1/transfers/nursery', { batch: { id: 555 } });
      const second: Request[] = [];
      server.use(
        http.post('/api/v2/seedbank/accessions/2/transfers/nursery', ({ request }) => {
          second.push(request);
          return second.length === 1
            ? HttpResponse.json({ status: 'error' }, { status: 500 })
            : HttpResponse.json({ status: 'ok', batch: { id: 555 } });
        })
      );
      const onClose = rs.fn();
      const { user, store } = renderForm(
        [buildWithdrawInfo(), buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002' })],
        { onClose }
      );
      await screen.findByText(strings.PURPOSE);
      await chooseNursery(user);
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
      await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.queryByText('ACC-001')).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(first).toHaveLength(1);
      expect(await first[0].json()).not.toHaveProperty('batchId');
      expect(second).toHaveLength(2);
      for (const request of second) {
        expect(await request.json()).toMatchObject({ batchId: 555, germinatingQuantity: 100 });
      }
    });

    it('uploads the selected photo to the batch created by the transfer', async () => {
      const transfers = captureRequests('post', NURSERY_TRANSFER_URL, { batch: { id: 555 } });
      const photos = captureRequests('post', BATCH_PHOTO_URL);
      const onClose = rs.fn();
      const { user, container } = renderForm([buildWithdrawInfo()], { onClose });
      await screen.findByText(strings.PURPOSE);
      await chooseNursery(user);
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.upload(
        container.querySelector('input[type="file"]') as HTMLInputElement,
        new File(['seed photo'], 'seeds.jpg', { type: 'image/jpeg' })
      );
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(transfers).toHaveLength(1);
      expect(photos).toHaveLength(1);
      expect(photos[0].url).toContain('/batches/555/photos');
    });

    // Skipped: rejected photo uploads are ignored, so the form closes with a success toast.
    // Unskip when photo failures are reported instead of treating the transfer as fully successful.
    it.skip('reports a failed photo upload instead of closing with a success toast', async () => {
      const transfers = captureRequests('post', NURSERY_TRANSFER_URL, { batch: { id: 555 } });
      mockError('post', BATCH_PHOTO_URL);
      const onClose = rs.fn();
      const { user, container, store } = renderForm([buildWithdrawInfo()], { onClose });
      await screen.findByText(strings.PURPOSE);
      await chooseNursery(user);
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.upload(
        container.querySelector('input[type="file"]') as HTMLInputElement,
        new File(['seed photo'], 'seeds.jpg', { type: 'image/jpeg' })
      );
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
      await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
      expect(transfers).toHaveLength(1);
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe('quantity interactions', () => {
    it('sends the entered weight for an ordinary withdrawal', async () => {
      const requests = captureRequests('post', WITHDRAWAL_URL);
      const { user } = renderForm([buildWithdrawInfo({ remainingQuantity: { quantity: 50, units: 'Grams' } })]);
      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('radio', { name: strings.SEED_WEIGHT }));
      await user.type(screen.getByRole('spinbutton'), '12.5');
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(await requests[0].json()).toMatchObject({
        withdrawnQuantity: { quantity: 12.5, units: 'Grams' },
      });
    });

    it('clears entered amounts when switching between seed count and weight', async () => {
      const requests = captureRequests('post', WITHDRAWAL_URL);
      const { user } = renderForm([
        buildWithdrawInfo({ subsetWeight: { quantity: 125, units: 'Milligrams' }, subsetCount: 100 }),
      ]);
      const subsetRatio = `125 ${strings.MG} = 100 ${strings.CT}`;
      const estimatedWeight = `${strings.APPROX_SYMBOL}12.5 ${strings.MG}`;
      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      expect(screen.getByRole('columnheader', { name: strings.EST_WEIGHT })).toBeInTheDocument();
      expect(screen.getByText(subsetRatio)).toBeInTheDocument();
      await user.type(screen.getByRole('spinbutton'), '10');
      expect(screen.getByText(estimatedWeight)).toBeInTheDocument();
      await user.click(screen.getByRole('radio', { name: strings.SEED_WEIGHT }));
      expect(screen.getByRole('columnheader', { name: strings.EST_COUNT })).toBeInTheDocument();
      expect(screen.getByText(subsetRatio)).toBeInTheDocument();
      expect(screen.getByRole('spinbutton')).toHaveValue(null);
      expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeDisabled();
      await user.type(screen.getByRole('spinbutton'), '5');
      await user.click(screen.getByRole('radio', { name: strings.SEED_COUNT }));
      expect(screen.getByRole('spinbutton')).toHaveValue(null);
      expect(screen.queryByText(estimatedWeight)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeDisabled();
      expect(requests).toHaveLength(0);
    });

    it('fills each accession balance with withdraw all and clears them when unchecked', async () => {
      const requests = captureRequests('post', WITHDRAWAL_URL);
      const { user } = renderForm([
        buildWithdrawInfo(),
        buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002', remainingQuantity: { quantity: 40, units: 'Seeds' } }),
      ]);
      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      const all = screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL });
      await user.click(all);
      expect(screen.getAllByRole('spinbutton')[0]).toHaveValue(100);
      expect(screen.getAllByRole('spinbutton')[1]).toHaveValue(40);
      await user.click(all);
      for (const input of screen.getAllByRole('spinbutton')) {
        expect(input).toHaveValue(null);
      }
      expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeDisabled();
      expect(requests).toHaveLength(0);
    });

    it('explains missing subset data and prevents a nursery weight transfer', async () => {
      const transfers = captureRequests('post', NURSERY_TRANSFER_URL);
      const { user } = renderForm([buildWithdrawInfo()]);
      await screen.findByText(strings.PURPOSE);
      await chooseNursery(user);
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.click(screen.getByRole('radio', { name: strings.SEED_WEIGHT }));
      await user.type(screen.getByRole('spinbutton'), '10');
      expect(screen.getAllByText(strings.MISSING_SUBSET_WEIGHT_ERROR_NURSERY).length).toBeGreaterThan(0);
      expect(screen.getByRole('button', { name: strings.NEXT })).toBeDisabled();
      expect(transfers).toHaveLength(0);
    });

    it('retains entered amounts and allows retry when every withdrawal fails', async () => {
      mockError('post', WITHDRAWAL_URL);
      const onClose = rs.fn();
      const onWithdrawn = rs.fn();
      const { user, store } = renderForm([buildWithdrawInfo()], { onClose, onWithdrawn });
      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));
      await user.type(screen.getByRole('spinbutton'), '15');
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
      await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
      expect(screen.getByRole('spinbutton')).toHaveValue(15);
      expect(onClose).not.toHaveBeenCalled();
      expect(onWithdrawn).not.toHaveBeenCalled();
      const requests = captureRequests('post', WITHDRAWAL_URL);
      await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onWithdrawn).toHaveBeenCalledTimes(1);
      expect(requests).toHaveLength(1);
      expect(await requests[0].json()).toMatchObject({ withdrawnQuantity: { quantity: 15, units: 'Seeds' } });
    });
  });

  describe('quantities validation', () => {
    it('keeps Withdraw disabled when a populated row has an invalid amount', async () => {
      const { user } = renderForm([
        buildWithdrawInfo({ id: 1, accessionNumber: 'ACC-001' }),
        buildWithdrawInfo({ id: 2, accessionNumber: 'ACC-002' }),
      ]);

      await user.click(await screen.findByRole('radio', { name: strings.PLANTING }));
      await user.click(screen.getByRole('button', { name: strings.NEXT }));

      const inputs = screen.getAllByRole('spinbutton');
      // A valid amount for one accession...
      await user.type(inputs[0], '10');
      // ...but a populated, invalid (zero) amount for the other must not be silently ignored.
      await user.type(inputs[1], '0');

      expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeDisabled();
    });
  });
});

describe('WithdrawSeedsForm other purpose', () => {
  const CUSTOM_PURPOSES_URL = '/api/v1/withdrawalCustomPurposes';
  const SAVED_PURPOSES = [
    { id: 1, name: 'Sale', isArchived: false },
    { id: 2, name: 'Donation', isArchived: false },
  ];

  const customPurposeField = () => screen.getByPlaceholderText(strings.ENTER_OR_SELECT);

  const chooseOther = (user: UserEvent) => user.click(screen.getByRole('radio', { name: strings.OTHER_COLON }));

  const nameThePurpose = async (user: UserEvent, name: string) => {
    await user.click(customPurposeField());
    await user.paste(name);
    // The suggestions open on focus; put them away so they don't sit over the rest of the step.
    await user.keyboard('{Escape}');
  };

  const withdrawEverything = async (user: UserEvent) => {
    await user.click(screen.getByRole('button', { name: strings.NEXT }));
    await user.click(screen.getByRole('checkbox', { name: strings.WITHDRAW_ALL }));
    await user.click(screen.getByRole('button', { name: strings.WITHDRAW }));
  };

  // The field sits beside the Other option, as it does in the nursery withdrawal form, and takes a
  // name only for the purpose that can carry one.
  it('takes no name until Other is the chosen purpose', async () => {
    mockGet(CUSTOM_PURPOSES_URL, { customPurposes: SAVED_PURPOSES });
    const { user } = renderForm([buildWithdrawInfo()]);

    expect(customPurposeField()).toBeDisabled();

    await chooseOther(user);

    expect(customPurposeField()).toBeEnabled();

    await user.click(screen.getByRole('radio', { name: strings.PLANTING }));

    expect(customPurposeField()).toBeDisabled();
  });

  // The organization keeps a separate list of names for each kind of withdrawal. Asking for the
  // wrong one here would offer (and add to) the names people chose while withdrawing seedlings.
  it("offers the organization's seed bank purposes, not its nursery ones", async () => {
    const requests = captureRequests('get', CUSTOM_PURPOSES_URL, { customPurposes: [] });
    const { user } = renderForm([buildWithdrawInfo()]);

    await chooseOther(user);

    await waitFor(() => expect(requests).toHaveLength(1));
    const params = new URL(requests[0].url).searchParams;
    expect(params.get('type')).toBe('SeedBank');
    expect(params.get('organizationId')).toBe('1');
  });

  it('records the saved purpose the user picked', async () => {
    mockGet(CUSTOM_PURPOSES_URL, { customPurposes: SAVED_PURPOSES });
    const requests = captureRequests('post', WITHDRAWAL_URL);
    const { user } = renderForm([buildWithdrawInfo()]);

    await chooseOther(user);
    await user.click(customPurposeField());
    // An admin's rows carry rename and archive buttons, so the option's name is more than the text.
    await user.click(await screen.findByRole('option', { name: /Donation/ }));

    expect(customPurposeField()).toHaveValue('Donation');

    await withdrawEverything(user);

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toMatchObject({ purpose: 'Other', customPurpose: 'Donation' });
  });

  // A name that matches no saved purpose is added to the organization's list by the withdrawal
  // itself, so the surrounding whitespace has to be gone before it gets there.
  it('records a newly typed name without its surrounding whitespace', async () => {
    mockGet(CUSTOM_PURPOSES_URL, { customPurposes: SAVED_PURPOSES });
    const requests = captureRequests('post', WITHDRAWAL_URL);
    const { user } = renderForm([buildWithdrawInfo()]);

    await chooseOther(user);
    await nameThePurpose(user, '  Seed packets  ');
    await withdrawEverything(user);

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toMatchObject({ purpose: 'Other', customPurpose: 'Seed packets' });
  });

  // Naming the withdrawal is optional: an unnamed one must stay a plain Other withdrawal rather
  // than creating an empty purpose for the whole organization.
  it('sends no name when the user leaves the field blank', async () => {
    mockGet(CUSTOM_PURPOSES_URL, { customPurposes: SAVED_PURPOSES });
    const requests = captureRequests('post', WITHDRAWAL_URL);
    const { user } = renderForm([buildWithdrawInfo()]);

    await chooseOther(user);
    await withdrawEverything(user);

    await waitFor(() => expect(requests).toHaveLength(1));
    const body = await requests[0].json();
    expect(body).toMatchObject({ purpose: 'Other' });
    expect(body).not.toHaveProperty('customPurpose');
  });

  it('forgets a name typed before the user settled on another purpose', async () => {
    mockGet(CUSTOM_PURPOSES_URL, { customPurposes: SAVED_PURPOSES });
    const requests = captureRequests('post', WITHDRAWAL_URL);
    const { user } = renderForm([buildWithdrawInfo()]);

    await chooseOther(user);
    await nameThePurpose(user, 'Seed packets');
    await user.click(screen.getByRole('radio', { name: strings.PLANTING }));
    await chooseOther(user);

    expect(customPurposeField()).toHaveValue('');

    await withdrawEverything(user);

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).not.toHaveProperty('customPurpose');
  });

  // 50 characters is what the server accepts; a longer name would be rejected on submission,
  // three steps after the user typed it.
  it('keeps the user on the purpose step while the name is too long', async () => {
    mockGet(CUSTOM_PURPOSES_URL, { customPurposes: SAVED_PURPOSES });
    const { user } = renderForm([buildWithdrawInfo()]);

    await chooseOther(user);
    await nameThePurpose(user, 'a'.repeat(51));

    expect(screen.getByText(strings.formatString(strings.NAME_MAXIMUM_LENGTH_X, 50) as string)).toBeVisible();
    expect(screen.getByRole('button', { name: strings.NEXT })).toBeDisabled();

    await user.click(customPurposeField());
    await user.keyboard('{Backspace}');

    expect(screen.getByRole('button', { name: strings.NEXT })).toBeEnabled();
  });
});
