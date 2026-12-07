import React from 'react';

import { screen, waitFor } from '@testing-library/react';

import ToastSnackbar from 'src/components/ToastSnackbar';
import { api as preferencesApi } from 'src/queries/generated/preferences';
import { makeStore } from 'src/redux/store';
import strings from 'src/strings';
import { buildUser, captureRequests, mockError, mockGet, renderWithProviders } from 'src/test-utils';

import AccountSecurityPage from './AccountSecurityPage';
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

describe('AccountSecurityPage reauthentication', () => {
  const renderSecurity = async (reauthenticationRequired: boolean) => {
    mockGet('/api/v1/users/me', { user: buildUser() });
    mockGet('/api/v1/users/me/security', { canChangePassword: true, reauthenticationRequired });
    const store = makeStore();
    await store.dispatch(
      preferencesApi.util.upsertQueryData('getUserPreferences', undefined, {
        preferences: { accountSecurity: true },
        status: 'ok',
      })
    );
    return renderWithProviders(<AccountSecurityPage />, { route: '/myaccount/security', store });
  };

  it('asks for a fresh login before showing password fields when the session is already stale', async () => {
    const { user } = await renderSecurity(true);
    const confirm = await screen.findByRole('button', { name: strings.CONFIRM_ITS_YOU });
    const submittedUrls: string[] = [];
    const captureLogin = (event: SubmitEvent) => {
      event.preventDefault();
      const form = event.target as HTMLFormElement;
      const url = new URL(form.action);
      url.searchParams.set('reauthenticate', (form.elements.namedItem('reauthenticate') as HTMLInputElement).value);
      submittedUrls.push(url.pathname + url.search);
    };

    document.addEventListener('submit', captureLogin, { once: true });
    try {
      await user.click(confirm);
    } finally {
      document.removeEventListener('submit', captureLogin);
    }
    expect(submittedUrls).toEqual(['/api/oauth2/authorization/keycloak?reauthenticate=true']);
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
  });

  it('returns to the confirmation step and discards passwords if the login expires during entry', async () => {
    mockError('put', PASSWORD_URL, 409);
    const { user } = await renderSecurity(false);

    await user.type(await screen.findByLabelText(/^New password/), 'replacement');
    await user.type(confirmField(), 'replacement');
    await user.click(screen.getByRole('button', { name: strings.CHANGE_PASSWORD }));

    expect(await screen.findByRole('button', { name: strings.CONFIRM_ITS_YOU })).toBeInTheDocument();
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
  });
});
