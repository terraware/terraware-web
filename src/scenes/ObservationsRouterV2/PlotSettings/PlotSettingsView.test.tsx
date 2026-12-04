import React from 'react';
import { Route, Routes } from 'react-router';

import { rstest } from '@rstest/core';
import { screen, within } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import strings from 'src/strings';
import {
  buildOrganization,
  buildPlantingSite,
  captureRequests,
  mockGet,
  mockPost,
  renderWithProviders,
} from 'src/test-utils';
import { Organization } from 'src/types/Organization';

import ObservationsSettingsMenu from '../ListView/ObservationsSettingsMenu';
import PlotSettingsView from './PlotSettingsView';

rstest.mock('src/features', () => ({ useFeatureEnabled: rstest.fn() }));

const siteId = 7;
const projectId = 9;
const siteName = 'Sertão Recovery Site';
const siteUrl = `/api/v1/tracking/sites/${siteId}`;
const settingsPath = `/observations/plot-settings/${siteId}`;
const settingsUrl = `${siteUrl}/plotSettings`;

const renderFlow = (route = settingsPath, role: Organization['role'] = 'Contributor') =>
  renderWithProviders(
    <Routes>
      <Route path={APP_PATHS.OBSERVATIONS} element={<ObservationsSettingsMenu plantingSiteId={siteId} />} />
      <Route path={APP_PATHS.PLOT_SETTINGS} element={<PlotSettingsView />} />
    </Routes>,
    { route, organization: { selectedOrganization: buildOrganization({ role }) } }
  );

beforeEach(() => {
  mockGet('/build-version.txt');
  mockGet(`/api/v1/tracking/t0/site/${siteId}/allSet`, { allSet: true });
});

describe('Assigned Plot Settings', () => {
  it.each(['flag is off', 'site project is in the accelerator'])(
    'hides the view and menu item without requesting settings when the %s',
    async (condition) => {
      const inAccelerator = condition === 'site project is in the accelerator';
      rstest.mocked(useFeatureEnabled).mockReturnValue(inAccelerator);
      mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, projectId }) });
      mockGet(`/api/v1/projects/${projectId}`, { project: { id: projectId, phase: 'Phase 2 - Plan and Scale' } });
      const requests = captureRequests('get', `${siteUrl}/plotSettings`);
      const { user } = renderFlow();

      const menu = await screen.findByLabelText(strings.MORE_OPTIONS);
      await user.click(within(menu).getByRole('button'));
      expect(await screen.findByRole('menuitem', { name: strings.SURVIVAL_RATE_SETTINGS })).toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: strings.ASSIGNED_PLOT_SETTINGS })).not.toBeInTheDocument();
      expect(requests).toHaveLength(0);
    }
  );

  it('opens from the observations menu and displays only precision and total plots', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName, projectId }) });
    mockGet(`/api/v1/projects/${projectId}`, { project: { id: projectId, name: 'Independent Project' } });
    mockGet(`${siteUrl}/plotSettings`, {
      defaultPlotPrecisionLevel: 'Medium',
      strata: [
        {
          stratumId: 3,
          name: 'Pond Conversion',
          settings: [
            {
              mode: 'Custom',
              observationType: 'Monitoring',
              confidenceLevel: 95,
              variability: 32.5,
              numPermanentPlots: 30,
              numTemporaryPlots: 10,
              expectedPrecision: 13.6,
              targetMarginOfError: 7,
            },
          ],
        },
      ],
    });
    const { user } = renderFlow(APP_PATHS.OBSERVATIONS);
    const menu = await screen.findByLabelText(strings.MORE_OPTIONS);
    await user.click(within(menu).getByRole('button'));
    await user.click(await screen.findByRole('menuitem', { name: strings.ASSIGNED_PLOT_SETTINGS }));

    expect(await screen.findByText(strings.ASSIGNED_PLOT_SETTINGS_FOR.replace('{0}', siteName))).toBeInTheDocument();
    expect(screen.getByText(strings.MEDIUM)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.EDIT_PRECISION })).not.toBeInTheDocument();
    const plotSettings = within(screen.getByRole('table'));
    expect(plotSettings.queryByText(strings.PLANT_MONITORING)).not.toBeInTheDocument();
    expect(plotSettings.getByText(strings.CUSTOM)).toBeInTheDocument();
    expect(plotSettings.getByText('40')).toBeInTheDocument();
    expect(screen.queryByText(/7%|margin of error/i)).not.toBeInTheDocument();
  });

  it('previews site-wide Monitoring totals and expected precision without saving', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName }) });
    mockGet(settingsUrl, { defaultPlotPrecisionLevel: 'Medium', strata: [] });
    mockPost(`${settingsUrl}/preview`, {
      strata: [
        {
          stratumId: 3,
          name: 'Pond Conversion',
          settings: [
            {
              observationType: 'Monitoring',
              precisionLevels: [
                {
                  plotPrecisionLevel: 'Medium',
                  counts: { numPermanentPlots: 1, numTemporaryPlots: 0, expectedPrecision: 97 },
                },
                {
                  plotPrecisionLevel: 'High',
                  counts: { numPermanentPlots: 14, numTemporaryPlots: 4, expectedPrecision: 13.6 },
                },
                {
                  plotPrecisionLevel: 'Very Low',
                  counts: { numPermanentPlots: 8, numTemporaryPlots: 1 },
                },
              ],
            },
          ],
        },
        {
          stratumId: 4,
          name: 'Upper Elevation',
          settings: [
            {
              observationType: 'Monitoring',
              precisionLevels: [
                {
                  plotPrecisionLevel: 'Medium',
                  counts: { numPermanentPlots: 1, numTemporaryPlots: 0, expectedPrecision: 97 },
                },
                {
                  plotPrecisionLevel: 'High',
                  counts: { numPermanentPlots: 5, numTemporaryPlots: 1 },
                },
              ],
            },
          ],
        },
      ],
    });
    const writes = captureRequests('put', settingsUrl);
    const { user } = renderFlow(settingsPath, 'Owner');
    await user.click(await screen.findByRole('button', { name: strings.EDIT_PRECISION }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(await dialog.findByText('2 plots')).toBeInTheDocument();
    expect(dialog.getAllByText(strings.PLOT_COUNT_UNAVAILABLE)).toHaveLength(3);
    expect(dialog.queryByText('9 plots')).not.toBeInTheDocument();
    await user.click(dialog.getByText(strings.HOW_IS_THIS_CALCULATED));
    expect(dialog.queryByText(/within about 97%/)).not.toBeInTheDocument();

    await user.click(dialog.getByText('24 plots'));
    expect(dialog.getByRole('radio', { name: strings.HIGH })).toBeChecked();
    expect(dialog.getByText('24 plots')).toBeInTheDocument();
    expect(dialog.getByText(strings.CLOSE_TO_THE_STANDARD_TERRAFORMATION_USES_FOR_ITS_CARBON_PROJECTS)).toBeVisible();
    expect(dialog.getByText(/Pond Conversion.*within about 14%.*using 18 plots/)).toBeVisible();
    await user.click(dialog.getByText(strings.HOW_IS_THIS_CALCULATED));
    expect(dialog.getByText(strings.WHY_PLOT_COUNT_MATTERS)).toBeVisible();
    await user.click(dialog.getByRole('button', { name: strings.CANCEL }));
    expect(writes).toHaveLength(0);
  });
});
