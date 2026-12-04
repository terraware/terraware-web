import React from 'react';
import { Route, Routes } from 'react-router';

import { rstest } from '@rstest/core';
import { screen, within } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import {
  type EventLogEntryPayload,
  type StratumPlotSelectionSettingsSubjectPayload,
} from 'src/queries/generated/events';
import strings from 'src/strings';
import {
  buildOrganization,
  buildPlantingSite,
  captureRequests,
  mockGet,
  mockPost,
  renderWithProviders,
} from 'src/test-utils';

import ObservationsSettingsMenu from '../ListView/ObservationsSettingsMenu';
import PlotSettingsView from './PlotSettingsView';

rstest.mock('src/features', () => ({ useFeatureEnabled: rstest.fn() }));

const siteId = 7;
const projectId = 9;
const siteName = 'Sertão Recovery Site';
const siteUrl = `/api/v1/tracking/sites/${siteId}`;
const settingsPath = `/observations/plot-settings/${siteId}`;

const renderFlow = (route = settingsPath, locale?: 'fr') =>
  renderWithProviders(
    <Routes>
      <Route path={APP_PATHS.OBSERVATIONS} element={<ObservationsSettingsMenu plantingSiteId={siteId} />} />
      <Route path={APP_PATHS.PLOT_SETTINGS} element={<PlotSettingsView />} />
    </Routes>,
    {
      route,
      organization: { selectedOrganization: buildOrganization({ role: 'Contributor' }) },
      ...(locale && { localization: { activeLocale: locale, selectedLocale: locale } }),
    }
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
    mockPost('/api/v1/events/list', { events: [] });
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
    const plotSettings = within(screen.getByRole('table'));
    expect(plotSettings.queryByText(strings.PLANT_MONITORING)).not.toBeInTheDocument();
    expect(plotSettings.getByText(strings.CUSTOM)).toBeInTheDocument();
    expect(plotSettings.getByText('40')).toBeInTheDocument();
    expect(screen.queryByText(/7%|margin of error/i)).not.toBeInTheDocument();
  });

  it.each([false, true])('shows precision changes (recommendation: %s)', async (hasChange) => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, {
      site: buildPlantingSite({ id: siteId, name: siteName, organizationId: 1, timeZone: 'America/Los_Angeles' }),
    });
    mockGet(`${siteUrl}/plotSettings`, { defaultPlotPrecisionLevel: 'Medium', strata: [] });
    mockGet('/api/v1/tracking/observations/12/results', {
      observation: { startDate: '2026-08-31', completedTime: hasChange ? '2026-10-01T01:00:00Z' : undefined },
    });
    const subject: StratumPlotSelectionSettingsSubjectPayload = {
      type: 'StratumPlotSelectionSettings',
      fullText: 'Monitoring',
      shortText: 'Plot selection settings',
      plantingSiteId: siteId,
      stratumId: 3,
      stratumName: 'Pond Conversion',
      observationType: 'Monitoring',
      source: 'Terraformation',
    };
    const update = (fieldKey: string, to?: string, from?: string): EventLogEntryPayload['action'] => ({
      type: 'FieldUpdated',
      fieldKey,
      fieldName: 'Not the field key',
      changedFrom: from ? [from] : undefined,
      changedTo: to ? [to] : undefined,
      calculatedValues: [
        { fieldKey: 'numPermanentPlots', fieldName: 'Translated count 1', value: ['30'] },
        { fieldKey: 'numTemporaryPlots', fieldName: 'Translated count 2', value: ['10'] },
      ],
    });
    const initial = { eventId: 1, timestamp: '2026-10-21T12:00:00Z', userId: 5, userName: 'System', subject };
    const edit = {
      ...initial,
      eventId: 3,
      timestamp: '2026-10-22T12:00:00Z',
      userName: 'Clara Alexandra Pinedo',
      subject: { ...subject, source: 'UserEdit' },
    };
    const recommendation = {
      ...initial,
      eventId: 4,
      timestamp: '2026-10-23T12:00:00Z',
      userName: 'Clara',
      subject: { ...subject, source: 'AcceptedRecommendation', observationId: 12, measuredVariability: 38 },
    };
    const requests = captureRequests('post', '/api/v1/events/list', {
      events: [
        { ...initial, action: update('plotPrecisionLevel', 'Medium') },
        { ...initial, action: update('studentsT', '1.7') },
        { ...initial, action: update('errorMargin', '7%') },
        { ...initial, action: update('variability', '29.155%') },
        { ...initial, action: update('expectedPrecision', '16.1%') },
        {
          ...initial,
          eventId: 2,
          timestamp: '2026-10-21T13:00:00Z',
          userName: 'Clara',
          subject: { ...subject, source: 'UserEdit' },
          action: update('studentsT', '1.645', '1.7'),
        },
        { ...edit, action: update('variability', '37.6%', '29.155%') },
        { ...edit, action: update('plotPrecisionLevel', 'High', 'Medium') },
        { ...edit, action: update('expectedPrecision', '16.4%', '16.1%') },
        { ...recommendation, action: update('mode', 'Custom', 'Precision Level') },
        { ...recommendation, action: update('plotPrecisionLevel', undefined, 'High') },
        ...(hasChange ? [{ ...recommendation, action: update('expectedPrecision', '13.2%', '16.4%') }] : []),
        {
          ...initial,
          eventId: 5,
          timestamp: '2026-10-24T12:00:00Z',
          subject: { ...subject, observationType: 'Biomass Measurements', stratumName: 'Biomass only' },
          action: update('plotPrecisionLevel', 'High'),
        },
      ],
    });

    const { user } = renderFlow();
    const history = await screen.findByRole('button', { name: strings.CHANGE_HISTORY });
    const initialSummary = strings.formatString(strings.X_PRECISION_SET_TO, 'Pond Conversion', 'Medium') as string;
    expect(await requests[0].json()).toEqual({
      organizationId: 1,
      plantingSiteId: siteId,
      subjects: ['StratumPlotSelectionSettings'],
    });
    expect(screen.getByText('Last modified on 2026-10-23 by Clara')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: initialSummary })).not.toBeInTheDocument();

    await user.click(history);

    expect(screen.getAllByRole('heading', { name: /Pond Conversion/ })).toEqual([
      screen.getByRole('heading', { name: 'Pond Conversion precision changed from High to Custom' }),
      screen.getByRole('heading', { name: 'Pond Conversion precision changed from Medium to High' }),
      screen.getByRole('heading', { name: 'Pond Conversion plot settings changed' }),
      screen.getByRole('heading', { name: initialSummary }),
    ]);
    expect(screen.getByTitle('Clara Alexandra Pinedo')).toHaveTextContent('by Clara Alexandra Pinedo');
    expect(screen.getByText('by Terraformation')).toBeInTheDocument();
    expect(screen.getAllByText('90%')).toHaveLength(3);
    expect(screen.getAllByText('30')).toHaveLength(4);
    expect(screen.getAllByText('10')).toHaveLength(4);
    expect(screen.getAllByText('29%')).toHaveLength(2);
    expect(screen.getAllByText('38%')).toHaveLength(3);
    expect(screen.getAllByText('Permanent plots')).toHaveLength(4);
    expect(screen.getAllByText('Temporary plots')).toHaveLength(4);
    expect(screen.getAllByText(strings.EXPECTED_PRECISION)).toHaveLength(hasChange ? 3 : 2);
    expect(screen.getByText('– → ±16%')).toBeInTheDocument();
    const manualPrecisionDetails = screen.getByText('±16.1% → ±16.4%').closest('dl')!;
    expect(within(manualPrecisionDetails).getByText(strings.EXPECTED_PRECISION)).toBeInTheDocument();
    expect(within(manualPrecisionDetails).getAllByRole('term')).toHaveLength(1);
    if (hasChange) {
      expect(screen.getByText('±16% → ±13%')).toBeInTheDocument();
    }
    expect(
      await screen.findByRole('link', {
        name: hasChange ? 'September 2026' : 'August 2026',
      })
    ).toHaveAttribute('href', '/observations/12');
    expect(screen.queryByText('Monitoring')).not.toBeInTheDocument();
    expect(screen.queryByText(/Biomass only|7%|margin of error/i)).not.toBeInTheDocument();
  });

  it('shows one save heading and both stratum changes for a multi-stratum edit', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName, organizationId: 1 }) });
    mockGet(`${siteUrl}/plotSettings`, { defaultPlotPrecisionLevel: 'Medium', strata: [] });
    const events: EventLogEntryPayload[] = ['Pond Conversion', 'Lower Elevation Slope'].map((stratumName, index) => ({
      eventId: index + 1,
      timestamp: `2026-10-22T12:00:00.${index}00Z`,
      userId: 1,
      userName: 'Clara',
      subject: {
        type: 'StratumPlotSelectionSettings',
        fullText: stratumName,
        shortText: stratumName,
        plantingSiteId: siteId,
        stratumId: index + 1,
        stratumName,
        observationType: 'Monitoring',
        source: 'UserEdit',
      },
      action: {
        type: 'FieldUpdated',
        fieldKey: 'plotPrecisionLevel',
        fieldName: 'Precision level',
        changedTo: ['High'],
      },
    }));
    mockPost('/api/v1/events/list', { events });

    const { user } = renderFlow();
    await user.click(await screen.findByRole('button', { name: strings.CHANGE_HISTORY }));

    expect(screen.getByRole('heading', { name: '2 Strata were updated' })).toBeInTheDocument();
    expect(screen.getByText('by Clara', { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pond Conversion precision set to High' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lower Elevation Slope precision set to High' })).toBeInTheDocument();
  });

  it('rounds French expected precision with non-breaking spaces', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName, organizationId: 1 }) });
    mockGet(`${siteUrl}/plotSettings`, { defaultPlotPrecisionLevel: 'Medium', strata: [] });
    const event: EventLogEntryPayload = {
      eventId: 1,
      timestamp: '2026-10-22T12:00:00Z',
      userId: 1,
      userName: 'Clara',
      subject: {
        type: 'StratumPlotSelectionSettings',
        fullText: 'Pond Conversion',
        shortText: 'Pond Conversion',
        plantingSiteId: siteId,
        stratumId: 3,
        stratumName: 'Pond Conversion',
        observationType: 'Monitoring',
        source: 'UserEdit',
      },
      action: {
        type: 'FieldUpdated',
        fieldKey: 'expectedPrecision',
        fieldName: 'précision attendue',
        changedFrom: ['1\u00a0234,4\u202f%'],
        changedTo: ['29,2\u00a0%'],
      },
    };
    mockPost('/api/v1/events/list', { events: [event] });

    const { user } = renderFlow(settingsPath, 'fr');
    await user.click(await screen.findByRole('button', { name: strings.CHANGE_HISTORY }));

    expect(screen.getByText('±1 234 % → ±29 %')).toBeInTheDocument();
  });
});
