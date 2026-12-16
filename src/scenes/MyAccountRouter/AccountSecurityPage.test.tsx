import React from 'react';

import { rs } from '@rstest/core';
import { screen } from '@testing-library/react';

import strings from 'src/strings';
import { mockGet, renderWithProviders } from 'src/test-utils';

import AccountSecurityPage from './AccountSecurityPage';

const securityUrl = '/api/v1/users/me/security';
const phone = { id: 'phone', label: 'My phone' };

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

  mockGet(securityUrl, { canManageTwoFactor: true, authenticators: [phone], hasRecoveryCodes: false });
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
  await user.click(screen.getByRole('button', { name: strings.SET_UP_RECOVERY_CODES }));
  expect(open).toHaveBeenCalledTimes(1);
  expect(popup.focus).toHaveBeenCalled();

  mockGet(securityUrl, { ...security, hasRecoveryCodes: true });
  const url = new URL(String(open.mock.calls[0][0]), window.location.origin);
  const channel = new BroadcastChannel(url.searchParams.get('popup')!);
  channel.postMessage('complete');
  channel.close();

  expect(await screen.findByRole('button', { name: strings.GENERATE_NEW_CODES })).toHaveFocus();
  expect(screen.getByRole('button', { name: strings.ADD_ANOTHER_AUTHENTICATOR })).toBeEnabled();
  expect(screen.getByLabelText(/^New password/)).toHaveValue('draft');
});

it('offers a same-tab link back to funder Settings when the browser blocks the popup', async () => {
  mockGet(securityUrl, { canManageTwoFactor: true, authenticators: [phone], hasRecoveryCodes: true });
  rs.spyOn(window, 'open').mockReturnValue(null);
  const route = '/settings?tab=security';
  const { user } = renderWithProviders(<AccountSecurityPage />, { route });
  await user.click(await screen.findByRole('button', { name: strings.GENERATE_NEW_CODES }));

  const link = screen.getByRole('link', { name: strings.CONTINUE_IN_THIS_TAB });
  const url = new URL((link as HTMLAnchorElement).href);
  expect(url.searchParams.get('operation')).toBe('configureRecoveryCodes');
  expect(url.searchParams.get('returnTo')).toBe(route);
  expect(url.searchParams.has('popup')).toBe(false);
});
