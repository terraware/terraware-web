import React from 'react';

import { screen } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import strings from 'src/strings';
import { mockGet, renderWithProviders } from 'src/test-utils';

import ReportsView from './ReportsView';

describe('ReportsView', () => {
  it.each([
    { view: 'the reports list', isConfigured: true, title: 'SEED_FUND_REPORTS' },
    { view: 'the setup screen', isConfigured: false, title: 'REPORTS' },
  ] as const)('exposes the page title as a heading on $view', async ({ isConfigured, title }) => {
    mockGet('/api/v1/reports', { reports: [] });
    mockGet('/api/v1/reports/settings', { isConfigured, organizationEnabled: false, projects: [] });

    renderWithProviders(<ReportsView />, { route: APP_PATHS.SEED_FUND_REPORTS });

    expect(await screen.findByRole('heading', { name: strings[title], level: 4 })).toBeVisible();
  });
});
