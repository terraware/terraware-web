import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';

import strings from 'src/strings';
import { buildOrganization, captureRequests, mockError, mockGet, renderWithProviders } from 'src/test-utils';

import PersonModal from './PersonModal';

const USERS_URL = '/api/v1/organizations/42/users';
const person = {
  id: 7,
  email: 'person@example.com',
  firstName: 'Pat',
  lastName: 'Smith',
  role: 'Contributor' as const,
  addedTime: '2025-01-01T00:00:00Z',
};

const renderModal = (editing = false) => {
  const onClose = rs.fn();
  const result = renderWithProviders(<PersonModal open onClose={onClose} person={editing ? person : undefined} />, {
    organization: { selectedOrganization: buildOrganization({ id: 42 }) },
  });
  return { ...result, onClose };
};

const emailInput = () => document.querySelector<HTMLInputElement>('#email input')!;
const saveButton = () => screen.getByRole('button', { name: strings.SAVE });

beforeEach(() => mockGet(USERS_URL, { users: [person] }));

describe('PersonModal', () => {
  it('validates the invitation email before sending a request', async () => {
    const requests = captureRequests('post', USERS_URL, { id: 8 });
    const { user } = renderModal();
    await user.click(saveButton());
    expect(screen.getByText(strings.REQUIRED_FIELD)).toBeInTheDocument();
    await user.type(emailInput(), 'invalid');
    await user.click(saveButton());
    expect(screen.getByText(strings.INCORRECT_EMAIL_FORMAT)).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('invites the entered email with the default contributor role', async () => {
    const requests = captureRequests('post', USERS_URL, { id: 8 });
    const { user } = renderModal();
    await user.type(emailInput(), 'new@example.com');
    await user.click(saveButton());
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toEqual({ email: 'new@example.com', role: 'Contributor' });
  });

  it('keeps a duplicate invitation open and offers the existing profile', async () => {
    mockError('post', USERS_URL, 409);
    const { user, onClose } = renderModal();
    await user.type(emailInput(), person.email);
    await user.click(saveButton());
    expect(await screen.findByText(strings.EMAIL_ALREADY_EXISTS)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: strings.GO_TO_PROFILE })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('saves an edited role without changing the person email', async () => {
    const requests = captureRequests('put', `${USERS_URL}/7`);
    const { user, onClose } = renderModal(true);
    expect(emailInput()).toBeDisabled();
    await user.click(screen.getByDisplayValue(strings.CONTRIBUTOR));
    await user.click(screen.getByText(strings.MANAGER));
    await user.click(saveButton());
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toEqual({ role: 'Manager' });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
