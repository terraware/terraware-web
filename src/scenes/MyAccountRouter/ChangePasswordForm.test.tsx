import React from 'react';
import { Route, Routes } from 'react-router';

import { screen, waitFor } from '@testing-library/react';

import ToastSnackbar from 'src/components/ToastSnackbar';
import { api as preferencesApi } from 'src/queries/generated/preferences';
import { makeStore } from 'src/redux/store';
import NoOrgRouter from 'src/scenes/NoOrgRouter';
import strings from 'src/strings';
import { buildFunderUser, buildUser, captureRequests, mockError, mockGet, renderWithProviders } from 'src/test-utils';

import ChangePasswordForm from './ChangePasswordForm';
import MyAccountRouter from './index';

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

describe('My Account Security tab reauthentication', () => {
  const renderAccount = async (reauthenticationRequired: boolean, route: string, account = buildUser()) => {
    mockGet('/api/v1/users/me', { user: account });
    mockGet('/api/v1/users/me/emailNotifications', { categories: [], emailNotificationsEnabled: true });
    mockGet('/api/v1/users/me/security', { canChangePassword: true, reauthenticationRequired });
    const store = makeStore();
    await store.dispatch(
      preferencesApi.util.upsertQueryData('getUserPreferences', undefined, {
        preferences: { accountSecurity: true },
        status: 'ok',
      })
    );
    if (account.userType === 'Funder') {
      mockGet('/api/v1/disclaimer', { status: 'ok' });
      return renderWithProviders(<NoOrgRouter />, {
        route,
        store,
        currentUser: { user: account },
        organization: { organizations: [], selectedOrganization: undefined },
        dataRouter: true,
      });
    }

    return renderWithProviders(
      <Routes>
        <Route path='/myaccount/*' element={<MyAccountRouter />} />
      </Routes>,
      { route, store, dataRouter: true }
    );
  };

  it('keeps editing on General even with a Security tab query', async () => {
    await renderAccount(true, '/myaccount/edit?tab=security');

    expect(screen.getByRole('tab', { name: strings.GENERAL, selected: true })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: strings.SECURITY })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.CONFIRM_ITS_YOU })).not.toBeInTheDocument();
  });

  it('opens Security in funder Settings from the callback path but hides it while editing', async () => {
    const { user } = await renderAccount(true, '/myaccount/security', buildFunderUser());
    expect(await screen.findByRole('button', { name: strings.CONFIRM_ITS_YOU })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: strings.MY_ACCOUNT }));
    await user.click(await screen.findByRole('button', { name: strings.EDIT_ACCOUNT }));

    expect(screen.getByRole('button', { name: strings.CANCEL })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: strings.SECURITY })).not.toBeInTheDocument();
  });

  it('waits for confirmation before starting a fresh login when the session is already stale', async () => {
    const submittedUrls: string[] = [];
    const captureLogin = (event: SubmitEvent) => {
      event.preventDefault();
      const form = event.target as HTMLFormElement;
      const url = new URL(form.action);
      url.searchParams.set('reauthenticate', (form.elements.namedItem('reauthenticate') as HTMLInputElement).value);
      url.searchParams.set('returnTo', (form.elements.namedItem('returnTo') as HTMLInputElement).value);
      submittedUrls.push(url.pathname + url.search);
    };

    document.addEventListener('submit', captureLogin);
    try {
      const { user } = await renderAccount(true, '/myaccount?organizationId=1&tab=my-account#details');
      const securityTab = await screen.findByRole('tab', { name: strings.SECURITY });
      expect(screen.getByRole('tab', { name: strings.GENERAL })).toHaveAttribute('aria-selected', 'true');
      expect(submittedUrls).toHaveLength(0);
      await user.click(securityTab);
      const confirm = await screen.findByRole('button', { name: strings.CONFIRM_ITS_YOU });
      expect(screen.getByRole('alert')).toHaveTextContent(strings.SIGN_IN_AGAIN_TO_MANAGE_SECURITY_SETTINGS);
      expect(submittedUrls).toHaveLength(0);
      await user.click(confirm);
      await waitFor(() => expect(submittedUrls).toHaveLength(1));
    } finally {
      document.removeEventListener('submit', captureLogin);
    }
    expect(submittedUrls).toEqual([
      '/api/oauth2/authorization/keycloak?reauthenticate=true&returnTo=%2Fmyaccount%3ForganizationId%3D1%26tab%3Dsecurity',
    ]);
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
  });

  it('returns to the confirmation step and discards passwords if the login expires during entry', async () => {
    mockError('put', PASSWORD_URL, 409);
    const { user } = await renderAccount(false, '/myaccount/security');

    await user.type(await screen.findByLabelText(/^New password/), 'replacement');
    await user.type(confirmField(), 'replacement');
    await user.click(screen.getByRole('button', { name: strings.CHANGE_PASSWORD }));

    expect(await screen.findByRole('button', { name: strings.CONFIRM_ITS_YOU })).toBeInTheDocument();
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
  });

  it('opens the account deletion confirmation from the Security tab', async () => {
    const { user } = await renderAccount(false, '/myaccount');

    await user.click(await screen.findByRole('tab', { name: strings.SECURITY }));
    await screen.findByRole('button', { name: strings.CHANGE_PASSWORD });
    await user.click(screen.getByRole('button', { name: '' }));
    await user.click(await screen.findByRole('menuitem', { name: strings.DELETE_ACCOUNT }));

    expect(await screen.findByText(strings.DELETE_ACCOUNT_CONFIRMATION)).toBeInTheDocument();
  });
});
