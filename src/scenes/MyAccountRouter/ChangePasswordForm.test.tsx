import React from 'react';

import { screen, waitFor } from '@testing-library/react';

import ToastSnackbar from 'src/components/ToastSnackbar';
import strings from 'src/strings';
import { captureRequests, mockError, renderWithProviders } from 'src/test-utils';

import ChangePasswordForm from './ChangePasswordForm';

const PASSWORD_URL = '/api/v1/users/me/password';
const newField = () => screen.getByLabelText(/^New password/);
const confirmField = () => screen.getByLabelText(/^Confirm new password/);

const renderForm = () =>
  renderWithProviders(
    <>
      <ChangePasswordForm onReauthenticationRequired={() => undefined} />
      <ToastSnackbar />
    </>
  );

describe('ChangePasswordForm', () => {
  it('submits only matched passwords, then clears the fields and shows a success toast', async () => {
    const requests = captureRequests('put', PASSWORD_URL);
    const { user } = renderForm();
    const next = newField();
    const confirm = confirmField();
    const submit = screen.getByRole('button', { name: strings.CHANGE_PASSWORD });

    await user.type(next, 'replacement');
    await user.type(confirm, 'mismatch');
    await user.click(submit);
    expect(screen.getByText(strings.PASSWORDS_DO_NOT_MATCH)).toBeInTheDocument();
    expect(requests).toHaveLength(0);

    await user.clear(confirm);
    await user.type(confirm, 'replacement');
    await user.keyboard('{Enter}');
    expect(await screen.findByText(strings.PASSWORD_CHANGED)).toBeInTheDocument();
    expect(requests).toHaveLength(1);
    expect(await requests[0].json()).toEqual({ newPassword: 'replacement' });
    expect(next).toHaveValue('');
    expect(confirm).toHaveValue('');
  });

  it('shows the server’s password rejection in the form', async () => {
    mockError('put', PASSWORD_URL, 400);
    const { user } = renderForm();

    await user.type(newField(), 'replacement');
    await user.type(confirmField(), 'replacement');
    await user.click(screen.getByRole('button', { name: strings.CHANGE_PASSWORD }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Test failure'));
  });
});
