import React from 'react';

import { rstest } from '@rstest/core';
import { screen, within } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import strings from 'src/strings';
import { buildOrganization, buildPlantingSite, mockGet, mockPost, renderWithProviders } from 'src/test-utils';

import PlotSettingsView from './PlotSettingsView';

rstest.mock('src/features', () => ({ useFeatureEnabled: () => true }));

it('shows only plant monitoring precision and total plots, and dashes when that setting is missing', async () => {
  const siteUrl = '/api/v1/tracking/sites/7';
  const customSetting = {
    mode: 'Custom',
    observationType: 'Monitoring',
    confidenceLevel: 95,
    variability: 32.5,
    numPermanentPlots: 30,
    numTemporaryPlots: 10,
    expectedPrecision: 13.6,
    targetMarginOfError: 7,
  };
  const biomass = { ...customSetting, observationType: 'Biomass Measurements', numPermanentPlots: 72 };
  const monitoring = {
    ...customSetting,
    mode: 'Precision Level',
    plotPrecisionLevel: 'High',
    numPermanentPlots: 52,
  };
  mockGet(siteUrl, { site: buildPlantingSite({ id: 7 }) });
  mockPost('/api/v1/events/list', { events: [] });
  mockGet(`${siteUrl}/plotSettings`, {
    defaultPlotPrecisionLevel: 'Medium',
    strata: [
      { stratumId: 3, name: 'Pond Conversion', settings: [customSetting] },
      { stratumId: 4, name: 'Upper Elevation Slope', settings: [biomass, monitoring] },
      { stratumId: 5, name: 'Lower Elevation Slope', settings: [biomass] },
    ],
  });

  renderWithProviders(<PlotSettingsView />, {
    path: APP_PATHS.PLOT_SETTINGS,
    route: '/observations/plot-settings/7',
    organization: { selectedOrganization: buildOrganization({ role: 'Contributor' }) },
  });

  const table = within(await screen.findByRole('table'));
  expect(table.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
    strings.STRATUM,
    strings.PRECISION,
    strings.PLOTS,
  ]);
  expect(table.getAllByRole('row')).toHaveLength(4);
  const customRow = within(table.getByRole('row', { name: /Pond Conversion/ }));
  expect(customRow.getByText(strings.CUSTOM)).toBeInTheDocument();
  expect(customRow.getByText('40')).toBeInTheDocument();
  const monitoringRow = within(table.getByRole('row', { name: /Upper Elevation Slope/ }));
  expect(monitoringRow.getByText(strings.HIGH)).toBeInTheDocument();
  expect(monitoringRow.getByText('62')).toBeInTheDocument();
  const missingRow = within(table.getByRole('row', { name: /Lower Elevation Slope/ }));
  expect(missingRow.getAllByRole('cell', { name: '–' })).toHaveLength(2);
  expect(table.queryByText(strings.PLANT_MONITORING)).not.toBeInTheDocument();
  expect(
    table.queryByText(
      /confidence level|variability|expected precision|permanent plots|temporary plots|margin of error/i
    )
  ).not.toBeInTheDocument();
});
