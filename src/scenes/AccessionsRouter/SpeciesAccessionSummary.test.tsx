import React from 'react';

import { screen } from '@testing-library/react';

import strings from 'src/strings';
import { renderWithProviders } from 'src/test-utils';

import SpeciesAccessionSummary from './SpeciesAccessionSummary';

it('includes past withdrawals and seed banks from Used Up accessions in the species totals', () => {
  renderWithProviders(
    <SpeciesAccessionSummary
      accessions={[
        { id: '1', 'state(raw)': 'Drying', 'estimatedCount(raw)': '32', facility_name: 'North' },
        {
          id: '2',
          'state(raw)': 'Used Up',
          'totalWithdrawnCount(raw)': '17',
          facility_name: 'South',
          project_name: 'Forest Restoration',
        },
      ]}
    />
  );

  expect(screen.getByText('32')).toBeVisible();
  expect(screen.getByText('17')).toBeVisible();
  expect(screen.getByText('North, South')).toBeVisible();
  expect(screen.getByText('Forest Restoration')).toBeVisible();
  expect(screen.queryByText(strings.USED_UP)).not.toBeInTheDocument();
});
