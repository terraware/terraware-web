import React from 'react';

import { screen, within } from '@testing-library/react';

import strings from 'src/strings';
import {
  buildAccession,
  buildOrganization,
  buildSeedBank,
  buildUser,
  mockGet,
  mockPost,
  renderWithProviders,
} from 'src/test-utils';
import { Accession } from 'src/types/Accession';
import { Organization } from 'src/types/Organization';

import Accession2View from './Accession2View';

const renderView = (
  accession: Accession = buildAccession(),
  role: Organization['role'] = 'Owner',
  accessionTimeInStatus = false
) => {
  mockGet('/api/v2/seedbank/accessions/42', { accession });
  mockGet('/api/v1/users/me/preferences', { preferences: { accessionTimeInStatus } });
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/species', { species: [] });
  mockGet('/api/v1/organizations/:organizationId/users', { users: [] });
  mockGet('/api/v1/projects', { projects: [] });
  mockPost('/api/v1/events/list', { events: [] });
  mockPost('/api/v1/search', { results: [] });
  return renderWithProviders(<Accession2View />, {
    route: '/accessions/42',
    path: '/accessions/:accessionId',
    organization: { selectedOrganization: buildOrganization({ role, facilities: [buildSeedBank()] }) },
  });
};

describe('Accession2View time in status', () => {
  beforeEach(() => sessionStorage.clear());

  const section = () => screen.findByRole('region', { name: strings.TIME_IN_STATUS });

  it('shows updated durations after check-in', async () => {
    const { user } = renderView(
      buildAccession({ state: 'Awaiting Check-In', timeInState: { isAvailable: true } }),
      'Owner',
      true
    );
    mockPost('/api/v1/seedbank/accessions/42/checkIn');
    await section();

    mockGet('/api/v2/seedbank/accessions/42', {
      accession: buildAccession({
        state: 'Awaiting Processing',
        timeInState: {
          isAvailable: true,
          awaitingCheckIn: { days: 3, inProgress: false, isLowerBound: false, periods: 1 },
        },
      }),
    });
    await user.click(screen.getByRole('button', { name: strings.CHECK_IN }));

    expect(await within(await section()).findByText(strings.formatString(strings.X_DAYS, 3).toString())).toBeVisible();
  });

  it('shows durations and distinguishes unvisited, ongoing, and lower-bound statuses', async () => {
    renderView(
      buildAccession({
        state: 'In Storage',
        timeInState: {
          isAvailable: true,
          awaitingProcessing: { days: 14, inProgress: false, isLowerBound: false, periods: 1 },
          processing: { days: 0, inProgress: false, isLowerBound: false, periods: 1 },
          drying: { days: 0, inProgress: false, isLowerBound: true, periods: 1 },
          inStorage: { days: 2, inProgress: true, isLowerBound: true, periods: 1 },
        },
      }),
      'Owner',
      true
    );

    const values = within(await section());
    expect(values.getByText(strings.formatString(strings.X_DAYS, 14).toString())).toBeVisible();
    expect(values.getByText(strings.LESS_THAN_ONE_DAY)).toBeVisible();
    expect(values.getByText(strings.formatString(strings.AT_LEAST_X_DAYS, 0).toString())).toBeVisible();
    expect(values.getByText(strings.formatString(strings.AT_LEAST_X_DAYS, 2).toString())).toBeVisible();
    expect(values.getByText(strings.IN_PROGRESS)).toBeVisible();
    expect(values.getByText('—')).toBeVisible();
    expect(values.queryByText(strings.USED_UP)).not.toBeInTheDocument();
  });

  it.each([true, false])('keeps the section visible without any durations (isAvailable=%s)', async (isAvailable) => {
    renderView(buildAccession({ timeInState: { isAvailable } }), 'Owner', true);

    expect(within(await section()).getAllByText(isAvailable ? '—' : strings.NOT_AVAILABLE)).toHaveLength(5);
  });

  it.each([
    { enabled: false, timeInState: { isAvailable: true } },
    { enabled: true, timeInState: undefined },
  ])('hides the section unless both the flag and payload are present (%j)', async ({ enabled, timeInState }) => {
    renderView(buildAccession({ timeInState }), 'Owner', enabled);

    await screen.findByText('24-1-1-001');
    expect(screen.queryByRole('region', { name: strings.TIME_IN_STATUS })).not.toBeInTheDocument();
  });
});

// Overview cards have no region role or labelled edit buttons; scope by their visible title.
const card = (title: string) => {
  const box = screen.getByText(title).parentElement?.parentElement;
  if (!box) {
    throw new Error(`No overview card titled ${title}`);
  }
  return within(box);
};

describe('Accession2View quantity and status permissions', () => {
  beforeEach(() => sessionStorage.clear());

  it('hides quantity and status editing from contributors', async () => {
    renderView(buildAccession(), 'Contributor');
    await screen.findByText('24-1-1-001');
    expect(card(strings.STATUS).queryByRole('button')).not.toBeInTheDocument();
    expect(card(strings.QUANTITY).queryByRole('button')).not.toBeInTheDocument();
  });

  it('does not offer quantity editing for used-up accessions', async () => {
    renderView(buildAccession({ state: 'Used Up', remainingQuantity: { quantity: 0, units: 'Seeds' } }));
    await screen.findByText('24-1-1-001');
    expect(card(strings.QUANTITY).queryByRole('button')).not.toBeInTheDocument();
    expect(card(strings.STATUS).getByRole('button')).toBeEnabled();
  });

  it('does not offer status editing before check-in', async () => {
    renderView(buildAccession({ state: 'Awaiting Check-In' }));
    await screen.findByText('24-1-1-001');
    expect(card(strings.STATUS).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: strings.CHECK_IN })).toBeVisible();
  });

  it('opens quantity editing from the quantity overview card', async () => {
    const { user } = renderView();
    await screen.findByText('24-1-1-001');
    await user.click(card(strings.QUANTITY).getByRole('button'));
    expect(await screen.findByRole('dialog', { name: strings.EDIT_QUANTITY })).toBeVisible();
    expect(screen.getByDisplayValue('100')).toBeVisible();
  });

  it('opens status editing from the status overview card', async () => {
    const { user } = renderView();
    await screen.findByText('24-1-1-001');
    await user.click(card(strings.STATUS).getByRole('button'));
    expect(await screen.findByRole('dialog', { name: strings.EDIT_STATUS })).toBeVisible();
  });

  it('offers the reminder while drying and opens its form', async () => {
    const { user } = renderView(buildAccession({ state: 'Drying' }));
    await screen.findByText('24-1-1-001');
    await user.click(card(strings.END_DRYING_REMINDER).getByRole('button'));
    expect(await screen.findByRole('dialog', { name: strings.END_DRYING_REMINDER })).toBeVisible();
  });

  it('does not offer a drying reminder while in storage', async () => {
    renderView();
    await screen.findByText('24-1-1-001');
    expect(screen.queryByText(strings.END_DRYING_REMINDER)).not.toBeInTheDocument();
  });

  it('hides drying reminder editing from contributors', async () => {
    renderView(buildAccession({ state: 'Drying' }), 'Contributor');
    await screen.findByText('24-1-1-001');
    expect(card(strings.END_DRYING_REMINDER).queryByRole('button')).not.toBeInTheDocument();
  });
});
