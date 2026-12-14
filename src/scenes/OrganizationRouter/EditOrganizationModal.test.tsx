import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';

import strings from 'src/strings';
import { buildOrganization, captureRequests, mockError, mockGet, mockPost, renderWithProviders } from 'src/test-utils';

import EditOrganizationModal from './EditOrganizationModal';

const organization = buildOrganization({ id: 42 });
const URL = '/api/v1/organizations/42';

beforeEach(() => {
  mockGet('/api/v1/projects', { projects: [] });
  mockPost('/api/v1/search', { results: [] });
});

const nameInput = () => document.querySelector<HTMLInputElement>('#name input')!;

it('rejects an empty organization name without sending an update', async () => {
  const requests = captureRequests('put', URL);
  const onClose = rs.fn();
  const { user } = renderWithProviders(<EditOrganizationModal organization={organization} open onClose={onClose} />);
  await user.clear(nameInput());
  await user.click(screen.getByRole('button', { name: strings.SAVE }));
  expect(screen.getByText(strings.REQUIRED_FIELD)).toBeInTheDocument();
  expect(requests).toHaveLength(0);
  expect(onClose).not.toHaveBeenCalled();
});

it('saves a changed name and closes the editor', async () => {
  const requests = captureRequests('put', URL);
  const onClose = rs.fn();
  const { user } = renderWithProviders(<EditOrganizationModal organization={organization} open onClose={onClose} />);
  await user.clear(nameInput());
  await user.type(nameInput(), 'New name');
  await user.click(screen.getByRole('button', { name: strings.SAVE }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toMatchObject({ name: 'New name' });
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});

it('keeps changes available when the update fails', async () => {
  mockError('put', URL);
  const onClose = rs.fn();
  const { user, store } = renderWithProviders(
    <EditOrganizationModal organization={organization} open onClose={onClose} />
  );
  await user.clear(nameInput());
  await user.type(nameInput(), 'New name');
  await user.click(screen.getByRole('button', { name: strings.SAVE }));
  await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
  expect(nameInput()).toHaveValue('New name');
  expect(onClose).not.toHaveBeenCalled();
});
