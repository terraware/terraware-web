import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';

import strings from 'src/strings';
import { buildOrganization, captureRequests, renderWithProviders } from 'src/test-utils';

import AddNewOrganizationModal from './AddNewOrganizationModal';

it('does not create an organization while required fields are missing', async () => {
  const requests = captureRequests('post', '/api/v1/organizations');
  const onSuccess = rs.fn();
  const onCancel = rs.fn();
  const { user } = renderWithProviders(<AddNewOrganizationModal open onCancel={onCancel} onSuccess={onSuccess} />);

  await user.click(screen.getByRole('button', { name: strings.SAVE }));

  expect(screen.getAllByText(strings.REQUIRED_FIELD).length).toBeGreaterThan(0);
  expect(requests).toHaveLength(0);
  expect(onSuccess).not.toHaveBeenCalled();
  expect(onCancel).not.toHaveBeenCalled();
});

it('creates an organization with the selected country, time zone and type', async () => {
  const organization = buildOrganization({
    id: 42,
    name: 'Forest Group',
    countryCode: 'KE',
    timeZone: 'Africa/Nairobi',
  });
  const requests = captureRequests('post', '/api/v1/organizations', { organization });
  const onSuccess = rs.fn();
  const onCancel = rs.fn();
  const { user } = renderWithProviders(<AddNewOrganizationModal open onCancel={onCancel} onSuccess={onSuccess} />, {
    localization: {
      countries: [{ code: 'KE', name: 'Kenya', canonicalName: 'Kenya' }],
      supportedTimeZones: [{ id: 'Africa/Nairobi', longName: 'East Africa Time' }],
    },
  });

  await user.type(document.querySelector<HTMLInputElement>('#name input')!, 'Forest Group');
  await user.click(document.querySelector<HTMLInputElement>('#countryCode')!);
  await user.click(screen.getByText('Kenya'));
  await user.click(document.querySelector<HTMLInputElement>('#time-zone-selector')!);
  await user.click(await screen.findByText('East Africa Time'));
  const typeLabel = screen.getByText(
    (text, element) =>
      element?.tagName === 'LABEL' && text.startsWith(strings.CREATE_ORGANIZATION_QUESTION_ORGANIZATION_TYPE)
  );
  await user.click(typeLabel.parentElement!.querySelector('input')!);
  await user.click(screen.getByText(strings.ORGANIZATION_TYPE_NGO));
  await user.click(screen.getByRole('button', { name: strings.SAVE }));

  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toMatchObject({
    name: 'Forest Group',
    countryCode: 'KE',
    timeZone: 'Africa/Nairobi',
    organizationType: 'NGO',
  });
  await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(organization));
  expect(onCancel).toHaveBeenCalledTimes(1);
});
