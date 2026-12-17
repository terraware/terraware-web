import React from 'react';

import { screen } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import strings from 'src/strings';
import { mockGet, renderWithProviders } from 'src/test-utils';

import ReportSettingsEdit from './ReportSettingsEdit';

describe('ReportSettingsEdit', () => {
  it('exposes the page title as a level-four heading', async () => {
    mockGet('/api/v1/reports/settings', { isConfigured: true, organizationEnabled: false, projects: [] });
    mockGet('/api/v1/projects', { projects: [] });

    renderWithProviders(<ReportSettingsEdit />, { route: APP_PATHS.SEED_FUND_REPORTS_SETTINGS_EDIT });

    expect(await screen.findByRole('heading', { name: strings.REPORTS, level: 4 })).toBeVisible();
  });
});
