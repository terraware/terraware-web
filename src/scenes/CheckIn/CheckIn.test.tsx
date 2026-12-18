import React from 'react';
import { Route, Routes, useNavigationType } from 'react-router';

import { screen } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import strings from 'src/strings';
import { mockGet, mockPost, renderWithProviders } from 'src/test-utils';

import CheckIn from '.';

const Accessions = () => {
  const navigationType = useNavigationType();
  return <div>{navigationType}</div>;
};

const renderCheckIn = () => {
  mockGet('/api/v1/species', { species: [] });
  mockPost('/api/v1/search', { results: [] });

  return renderWithProviders(
    <Routes>
      <Route path={APP_PATHS.CHECKIN} element={<CheckIn />} />
      <Route path={APP_PATHS.ACCESSIONS} element={<Accessions />} />
    </Routes>,
    { route: APP_PATHS.CHECKIN }
  );
};

describe('CheckIn', () => {
  it('exposes the Check-In page title as a heading', async () => {
    renderCheckIn();

    expect(screen.getByRole('heading', { name: strings.CHECKIN_ACCESSIONS, level: 4 })).toBeVisible();
    expect(await screen.findByText(String(strings.formatString(strings.ACCESSIONS_TO_BE_CHECKED_IN, 0)))).toBeVisible();
  });

  it('leaves modified breadcrumb clicks to the browser but replaces Check-In on an ordinary click', async () => {
    const { user } = renderCheckIn();
    const link = screen.getByRole('link', { name: strings.ACCESSIONS });
    expect(link).toHaveAttribute('href', APP_PATHS.ACCESSIONS);

    for (const modifier of ['Control', 'Meta']) {
      await user.keyboard(`{${modifier}>}`);
      await user.click(link);
      await user.keyboard(`{/${modifier}}`);
      expect(link).toBeVisible();
    }

    await user.click(link);
    expect(await screen.findByText('REPLACE')).toBeVisible();
  });
});
