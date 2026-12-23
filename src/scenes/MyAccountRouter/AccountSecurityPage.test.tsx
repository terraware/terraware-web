import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import strings from 'src/strings';
import { captureRequests, mockDelete, mockError, mockGet, renderWithProviders, server } from 'src/test-utils';

import AccountSecurityPage from './AccountSecurityPage';

const securityUrl = '/api/v1/users/me/security';
const phone = { id: 'phone', label: 'My phone' };
const enrolled = { canManageTwoFactor: true, authenticators: [phone], hasRecoveryCodes: true };
const removePhoneUrl = `${securityUrl}/authenticators/phone`;

afterEach(() => {
  rs.restoreAllMocks();
});

it('lets a passwordless user finish recovery setup after closing enrollment early', async () => {
  mockGet(securityUrl, { canManageTwoFactor: true, authenticators: [] });
  const popup = { closed: false };
  const open = rs.spyOn(window, 'open').mockReturnValue(popup as Window);
  const { user } = renderWithProviders(<AccountSecurityPage />);

  await user.click(await screen.findByRole('button', { name: strings.SET_UP_AUTHENTICATOR }));
  const url = new URL(String(open.mock.calls[0][0]), window.location.origin);
  expect(url.pathname).toBe('/api/oauth2/authorization/keycloak');
  expect(url.searchParams.get('operation')).toBe('configureTotp');
  expect(url.searchParams.get('popup')).toBeTruthy();

  mockGet(securityUrl, { ...enrolled, hasRecoveryCodes: false });
  popup.closed = true;
  window.dispatchEvent(new Event('focus'));
  expect(await screen.findByText(phone.label)).toBeInTheDocument();
  expect(screen.getByText(strings.RECOVERY_CODES_MISSING)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: strings.SET_UP_RECOVERY_CODES }));
  expect(open.mock.calls[1][0]).toContain('operation=configureRecoveryCodes');
});

it('refreshes security after popup completion without discarding a password draft', async () => {
  const security = { canManageTwoFactor: true, canChangePassword: true, authenticators: [phone] };
  mockGet(securityUrl, security);
  const popup = { closed: false, focus: rs.fn() };
  const open = rs.spyOn(window, 'open').mockReturnValue(popup as unknown as Window);
  const { user } = renderWithProviders(<AccountSecurityPage />);
  await user.type(await screen.findByLabelText(/^New password/), 'draft');
  await user.click(screen.getByRole('button', { name: strings.SET_UP_RECOVERY_CODES }));
  expect(screen.getByRole('button', { name: strings.ADD_ANOTHER_AUTHENTICATOR })).toBeDisabled();
  expect(screen.getByRole('button', { name: strings.REMOVE })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: strings.SET_UP_RECOVERY_CODES }));
  expect(open).toHaveBeenCalledTimes(1);
  expect(popup.focus).toHaveBeenCalled();

  mockGet(securityUrl, { ...security, hasRecoveryCodes: true });
  const url = new URL(String(open.mock.calls[0][0]), window.location.origin);
  const channel = new BroadcastChannel(url.searchParams.get('popup')!);
  channel.postMessage('complete');
  channel.close();

  await waitFor(() => expect(screen.getByRole('button', { name: strings.GENERATE_NEW_CODES })).toHaveFocus());
  expect(screen.getByRole('button', { name: strings.ADD_ANOTHER_AUTHENTICATOR })).toBeEnabled();
  expect(screen.getByLabelText(/^New password/)).toHaveValue('draft');
});

it('offers a same-tab link back to funder Settings when the browser blocks the popup', async () => {
  mockGet(securityUrl, { ...enrolled, passkeys: [] });
  rs.spyOn(window, 'open').mockReturnValue(null);
  const route = '/settings?tab=security';
  const { user } = renderWithProviders(<AccountSecurityPage />, { route });
  await user.click(await screen.findByRole('button', { name: strings.ADD_A_PASSKEY }));
  expect(screen.getByRole('link', { name: strings.CONTINUE_IN_THIS_TAB })).toHaveAttribute(
    'href',
    expect.stringContaining('operation=configurePasskey')
  );
  await user.click(screen.getByRole('button', { name: strings.GENERATE_NEW_CODES }));

  const link = screen.getByRole('link', { name: strings.CONTINUE_IN_THIS_TAB });
  const url = new URL((link as HTMLAnchorElement).href);
  expect(url.searchParams.get('operation')).toBe('configureRecoveryCodes');
  expect(url.searchParams.get('returnTo')).toBe(route);
  expect(url.searchParams.has('popup')).toBe(false);

  await user.click(screen.getByRole('button', { name: strings.REMOVE }));
  mockDelete(removePhoneUrl);
  mockGet(securityUrl, { ...enrolled, authenticators: [] });
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: strings.REMOVE }));
  await screen.findByRole('button', { name: strings.SET_UP_AUTHENTICATOR });
  expect(screen.getByText(strings.RECOVERY_CODES_ONLY_WARNING)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: strings.CONTINUE_IN_THIS_TAB })).not.toBeInTheDocument();
});

it('removes only the selected authenticator and warns before turning off two-factor authentication', async () => {
  mockGet(securityUrl, { ...enrolled, authenticators: [{ id: 'tablet', label: 'Tablet' }, phone] });
  const requests = captureRequests('delete', removePhoneUrl);
  const { user } = renderWithProviders(<AccountSecurityPage />);
  const removeButtons = await screen.findAllByRole('button', { name: strings.REMOVE });
  await user.click(removeButtons[1]);
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent(
    String(strings.formatString(strings.REMOVE_AUTHENTICATOR_CONFIRMATION, phone.label))
  );
  expect(requests).toHaveLength(0);

  const refreshed = Promise.withResolvers<void>();
  server.use(
    http.get(securityUrl, async () => {
      await refreshed.promise;
      return HttpResponse.json({ status: 'ok', ...enrolled, authenticators: [{ id: 'tablet', label: 'Tablet' }] });
    })
  );
  await user.click(within(dialog).getByRole('button', { name: strings.REMOVE }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  try {
    expect(screen.getAllByRole('button', { name: strings.REMOVE })[0]).toBeDisabled();
    expect(screen.getByRole('button', { name: strings.GENERATE_NEW_CODES })).toBeDisabled();
  } finally {
    refreshed.resolve();
  }
  await waitFor(() => expect(screen.queryByText(phone.label)).not.toBeInTheDocument());
  expect(requests).toHaveLength(1);

  await user.click(screen.getByRole('button', { name: strings.REMOVE }));
  expect(screen.getByRole('dialog')).toHaveTextContent(
    String(strings.formatString(strings.REMOVE_LAST_AUTHENTICATOR_CONFIRMATION, 'Tablet'))
  );
  await user.click(screen.getByRole('button', { name: strings.CANCEL }));
  expect(screen.getByText('Tablet')).toBeInTheDocument();
});

it('warns when another tab has removed the other authenticator', async () => {
  mockGet(securityUrl, { ...enrolled, authenticators: [phone, { id: 'tablet', label: 'Tablet' }] });
  const { user } = renderWithProviders(<AccountSecurityPage />);
  const buttons = await screen.findAllByRole('button', { name: strings.REMOVE });
  mockGet(securityUrl, enrolled);
  await user.click(buttons[0]);
  const warning = String(strings.formatString(strings.REMOVE_LAST_AUTHENTICATOR_CONFIRMATION, phone.label));
  expect(await within(screen.getByRole('dialog')).findByText(warning)).toBeInTheDocument();
});

it('requires fresh confirmation after sign-in if the login expired during removal', async () => {
  mockGet(securityUrl, enrolled);
  const open = rs.spyOn(window, 'open').mockReturnValue({ closed: false } as Window);
  mockError('delete', removePhoneUrl, 409);
  const { user } = renderWithProviders(<AccountSecurityPage />);
  await user.click(await screen.findByRole('button', { name: strings.REMOVE }));
  const dialog = within(screen.getByRole('dialog'));
  mockGet(securityUrl, { ...enrolled, reauthenticationRequired: true });
  await user.click(dialog.getByRole('button', { name: strings.REMOVE }));
  await user.click(await dialog.findByRole('button', { name: strings.CONFIRM_ITS_YOU }));

  const url = new URL(String(open.mock.calls[0][0]), window.location.origin);
  expect(url.searchParams.get('reauthenticate')).toBe('true');
  const channel = new BroadcastChannel(url.searchParams.get('popup')!);
  mockGet(securityUrl, enrolled);
  const retry = captureRequests('delete', removePhoneUrl);
  channel.postMessage('complete');
  channel.close();
  const confirm = await dialog.findByRole('button', { name: strings.REMOVE });
  expect(retry).toHaveLength(0);
  mockGet(securityUrl, { canManageTwoFactor: true, authenticators: [] });
  await user.click(confirm);
  expect(await screen.findByRole('button', { name: strings.SET_UP_AUTHENTICATOR })).toBeInTheDocument();
  expect(retry).toHaveLength(1);
  expect(screen.queryByText(strings.RECOVERY_CODES_ONLY_WARNING)).not.toBeInTheDocument();
  expect(screen.queryByText(strings.RECOVERY_CODES)).not.toBeInTheDocument();
});

it('refreshes security when sign-in finishes after the removal dialog was canceled', async () => {
  const security = { ...enrolled, passkeys: [{ id: 'key', label: 'Laptop' }], canChangePassword: true };
  mockGet(securityUrl, { ...security, reauthenticationRequired: true });
  const popup = { closed: false };
  rs.spyOn(window, 'open').mockReturnValue(popup as Window);
  const { user } = renderWithProviders(<AccountSecurityPage />);
  const passkeys = within(await screen.findByRole('region', { name: strings.PASSKEYS }));
  await user.click(passkeys.getByRole('button', { name: strings.REMOVE }));
  const dialog = within(screen.getByRole('dialog'));
  await user.click(dialog.getByRole('button', { name: strings.CONFIRM_ITS_YOU }));
  await user.click(dialog.getByRole('button', { name: strings.CANCEL }));

  mockGet(securityUrl, { ...security, reauthenticationRequired: false });
  popup.closed = true;
  window.dispatchEvent(new Event('focus'));
  expect(await screen.findByRole('button', { name: strings.CHANGE_PASSWORD })).toBeInTheDocument();
});

it('refreshes recovery status after a partially failed removal', async () => {
  mockGet(securityUrl, enrolled);
  mockError('delete', removePhoneUrl);
  const { user } = renderWithProviders(<AccountSecurityPage />);
  await user.click(await screen.findByRole('button', { name: strings.REMOVE }));
  mockGet(securityUrl, { ...enrolled, hasRecoveryCodes: false });
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: strings.REMOVE }));
  expect(await screen.findByText(strings.GENERIC_ERROR)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: strings.CANCEL }));
  expect(await screen.findByText(strings.RECOVERY_CODES_MISSING)).toBeInTheDocument();
});

it('hides passkey enrollment when the server only supports authenticators', async () => {
  mockGet(securityUrl, enrolled);
  renderWithProviders(<AccountSecurityPage />);

  expect(await screen.findByText(phone.label)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.ADD_A_PASSKEY })).not.toBeInTheDocument();
});

it('adds and removes a passkey independently of authenticator apps and recovery codes', async () => {
  mockGet(securityUrl, { ...enrolled, passkeys: [] });
  const popup = { closed: false };
  const open = rs.spyOn(window, 'open').mockReturnValue(popup as Window);
  const { user } = renderWithProviders(<AccountSecurityPage />);

  await user.click(await screen.findByRole('button', { name: strings.ADD_A_PASSKEY }));
  expect(open.mock.calls[0][0]).toContain('operation=configurePasskey');
  expect(screen.getByRole('button', { name: strings.ADD_ANOTHER_AUTHENTICATOR })).toBeDisabled();

  mockGet(securityUrl, { ...enrolled, passkeys: [{ id: 'key', label: 'Laptop' }] });
  popup.closed = true;
  window.dispatchEvent(new Event('focus'));
  const section = await screen.findByRole('region', { name: strings.PASSKEYS });
  await user.click(await within(section).findByRole('button', { name: strings.REMOVE }));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent('Laptop');
  expect(dialog).toHaveTextContent(String(strings.formatString(strings.REMOVE_PASSKEY_CONFIRMATION, 'Laptop')));
  mockDelete(`${securityUrl}/passkeys/key`);
  mockGet(securityUrl, { ...enrolled, passkeys: [] });
  await user.click(within(dialog).getByRole('button', { name: strings.REMOVE }));
  await waitFor(() => expect(screen.queryByText('Laptop')).not.toBeInTheDocument());
  expect(screen.getByText(phone.label)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: strings.GENERATE_NEW_CODES })).toBeEnabled();
});
