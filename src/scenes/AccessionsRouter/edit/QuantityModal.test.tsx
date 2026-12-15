import React from 'react';

import { screen, waitFor } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';

import strings from 'src/strings';
import { buildAccession, captureRequests, mockError, mockGet, renderWithProviders } from 'src/test-utils';
import { Accession } from 'src/types/Accession';

import QuantityModal from './QuantityModal';

const ACCESSION_URL = '/api/v2/seedbank/accessions/42';

const renderModal = (accession: Accession = buildAccession()) => {
  mockGet(ACCESSION_URL, { accession });
  const state = { closed: false };
  return {
    ...renderWithProviders(<QuantityModal open onClose={() => (state.closed = true)} title={strings.EDIT_QUANTITY} />, {
      route: '/accessions/42',
      path: '/accessions/:accessionId',
    }),
    state,
  };
};

// Textfield labels target wrapper divs rather than their inputs.
const field = (label: string) => {
  const ids: Record<string, string> = {
    [strings.SEED_COUNT]: 'seedsQuantity',
    [strings.SUBSET_WEIGHT]: 'subsetWeight',
    [strings.NOTES]: 'notes',
  };
  const input =
    label === strings.NOTES
      ? screen.getByPlaceholderText<HTMLTextAreaElement>(strings.REMAINING_QUANTITY_NOTES_PLACEHOLDER)
      : document.querySelector<HTMLInputElement>(`#${ids[label]} input`);
  if (!input) {
    throw new Error(`No input for ${label}`);
  }
  return input;
};

const enter = async (user: UserEvent, label: string, value: string) => {
  const input = field(label);
  await user.clear(input);
  await user.type(input, value);
};

describe('QuantityModal', () => {
  it('requires a reason when an existing quantity changes', async () => {
    const requests = captureRequests('put', ACCESSION_URL);
    const { user, state } = renderModal();
    await screen.findByRole('dialog', { name: strings.EDIT_QUANTITY });
    await enter(user, strings.SEED_COUNT, '80');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));
    expect(screen.getByText(strings.REQUIRED_FIELD)).toBeVisible();
    expect(requests).toHaveLength(0);
    expect(state.closed).toBe(false);
    await enter(user, strings.NOTES, 'Corrected count');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));
    await waitFor(() => expect(state.closed).toBe(true));
    expect(await requests[0].json()).toMatchObject({
      remainingQuantity: { quantity: 80, units: 'Seeds' },
      remainingQuantityNotes: 'Corrected count',
    });
    expect(new URL(requests[0].url).searchParams.get('simulate')).toBe('false');
  });

  it.each([0, 50])('allows a first quantity of %i without a change reason', async (quantity) => {
    const requests = captureRequests('put', ACCESSION_URL);
    const { user, state } = renderModal(buildAccession({ remainingQuantity: undefined }));
    await screen.findByText(strings.EDIT_QUANTITY);
    await user.click(screen.getByRole('radio', { name: strings.COUNT }));
    await enter(user, strings.SEED_COUNT, '50');
    await user.clear(field(strings.SEED_COUNT));
    expect(field(strings.SEED_COUNT)).toHaveValue(null);
    await user.type(field(strings.SEED_COUNT), String(quantity));
    await user.click(screen.getByRole('button', { name: strings.SAVE }));
    await waitFor(() => expect(state.closed).toBe(true));
    expect(await requests[0].json()).toMatchObject({ remainingQuantity: { quantity, units: 'Seeds' } });
  });

  it('blocks saving an incomplete subset', async () => {
    const requests = captureRequests('put', ACCESSION_URL);
    const { user } = renderModal();
    await screen.findByRole('dialog', { name: strings.EDIT_QUANTITY });
    await enter(user, strings.SEED_COUNT, '80');
    await enter(user, strings.NOTES, 'Recounted');
    await user.click(screen.getByText(strings.ADD_SUBSET_WEIGHT_AND_COUNT));
    await enter(user, strings.SUBSET_WEIGHT, '2');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));
    expect(screen.getByText(strings.REQUIRED_FIELD)).toBeVisible();
    expect(requests).toHaveLength(0);
  });

  it('keeps entered quantities open when saving fails', async () => {
    mockError('put', ACCESSION_URL);
    const { user, state, store } = renderModal();
    await screen.findByRole('dialog', { name: strings.EDIT_QUANTITY });
    await enter(user, strings.SEED_COUNT, '80');
    await enter(user, strings.NOTES, 'Recounted');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));
    await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
    expect(state.closed).toBe(false);
    expect(field(strings.SEED_COUNT)).toHaveValue(80);
  });

  it('cancels without updating inventory', async () => {
    const requests = captureRequests('put', ACCESSION_URL);
    const { user, state } = renderModal();
    await screen.findByRole('dialog', { name: strings.EDIT_QUANTITY });
    const originalCount = field(strings.SEED_COUNT).value;
    await user.clear(field(strings.SEED_COUNT));
    await user.click(screen.getByRole('button', { name: strings.CANCEL }));
    expect(state.closed).toBe(true);
    expect(field(strings.SEED_COUNT).value).toBe(originalCount);
    expect(requests).toHaveLength(0);
  });
});
