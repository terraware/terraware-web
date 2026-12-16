import React from 'react';
import { Route, Routes } from 'react-router';

import { rstest } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import {
  type EventLogEntryPayload,
  type StratumPlotSelectionSettingsSubjectPayload,
} from 'src/queries/generated/events';
import strings from 'src/strings';
import {
  buildOrganization,
  buildPlantingSite,
  buildStratum,
  captureRequests,
  mockGet,
  mockPost,
  renderWithProviders,
  server,
} from 'src/test-utils';
import { Organization } from 'src/types/Organization';

import ObservationsSettingsMenu from '../ListView/ObservationsSettingsMenu';
import PlotSettingsView from './PlotSettingsView';

rstest.mock('src/features', () => ({ useFeatureEnabled: rstest.fn() }));
const mixpanel = { track: rstest.fn() };
rstest.mock('react-mixpanel-browser', () => ({ useMixpanel: () => mixpanel }));

const siteId = 7;
const projectId = 9;
const siteName = 'Sertão Recovery Site';
const siteUrl = `/api/v1/tracking/sites/${siteId}`;
const settingsPath = `/observations/plot-settings/${siteId}`;
const settingsUrl = `${siteUrl}/plotSettings`;

const renderFlow = (route = settingsPath, role: Organization['role'] = 'Contributor', locale?: 'fr') =>
  renderWithProviders(
    <Routes>
      <Route path={APP_PATHS.OBSERVATIONS} element={<ObservationsSettingsMenu plantingSiteId={siteId} />} />
      <Route path={APP_PATHS.PLOT_SETTINGS} element={<PlotSettingsView />} />
    </Routes>,
    {
      route,
      organization: { selectedOrganization: buildOrganization({ role }) },
      ...(locale && { localization: { activeLocale: locale, selectedLocale: locale } }),
    }
  );

beforeEach(() => {
  mixpanel.track.mockClear();
  mockGet('/api/v1/tracking/observations', { observations: [] });
  mockGet('/build-version.txt');
  mockGet(`/api/v1/tracking/t0/site/${siteId}/allSet`, { allSet: true });
  mockPost('/api/v1/events/list', { events: [] });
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

  it.each(['Contributor', 'Manager'] as const)(
    'opens from the observations menu and displays only precision and total plots for a %s',
    async (role) => {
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
      const { user } = renderFlow(APP_PATHS.OBSERVATIONS, role);
      const menu = await screen.findByLabelText(strings.MORE_OPTIONS);
      await user.click(within(menu).getByRole('button'));
      await user.click(await screen.findByRole('menuitem', { name: strings.ASSIGNED_PLOT_SETTINGS }));

      expect(await screen.findByText(strings.ASSIGNED_PLOT_SETTINGS_FOR.replace('{0}', siteName))).toBeInTheDocument();
      expect(screen.getByText(strings.PRECISION_CONTROLS_HOW_MANY_MONITORING_PLOTS)).toBeInTheDocument();
      expect(screen.getByText(strings.MEDIUM)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: strings.EDIT_PRECISION })).not.toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: strings.EDIT_PER_STRATUM })).not.toBeInTheDocument();
      expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
      const plotSettings = within(screen.getByRole('table'));
      expect(plotSettings.queryByText(strings.PLANT_MONITORING)).not.toBeInTheDocument();
      expect(plotSettings.getByText(strings.CUSTOM)).toBeInTheDocument();
      expect(plotSettings.getByText('40')).toBeInTheDocument();
      expect(screen.queryByText(/7%|margin of error/i)).not.toBeInTheDocument();
    }
  );

  it('previews site-wide Monitoring totals and expected precision without saving', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName }) });
    mockGet(settingsUrl, {
      defaultPlotPrecisionLevel: 'Medium',
      strata: [
        {
          stratumId: 3,
          name: 'Pond Conversion',
          settings: [
            {
              observationType: 'Monitoring',
              mode: 'Precision Level',
              plotPrecisionLevel: 'Medium',
              confidenceLevel: 90,
              variability: 30,
              expectedPrecision: 16,
              numPermanentPlots: 8,
              numTemporaryPlots: 3,
            },
          ],
        },
      ],
    });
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
    expect(await screen.findByText(/At Medium.*±16%.*11 plots per stratum.*30%/)).toBeVisible();
    await user.click(await screen.findByRole('button', { name: strings.EDIT_PRECISION }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(await dialog.findByText('2 plots')).toBeInTheDocument();
    expect(dialog.getAllByText(strings.PLOT_COUNT_UNAVAILABLE)).toHaveLength(3);
    expect(dialog.queryByText('9 plots')).not.toBeInTheDocument();
    await user.click(dialog.getByText(strings.HOW_IS_THIS_CALCULATED));
    expect(dialog.queryByText(/within about 97%/)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(mixpanel.track).toHaveBeenCalledWith(
        MIXPANEL_EVENTS.PLOT_SETTINGS_HELP_OPENED,
        expect.objectContaining({ item: 'explanation' })
      )
    );
    await user.click(dialog.getByText(strings.HOW_IS_THIS_CALCULATED));

    await user.click(dialog.getByText('24 plots'));
    expect(dialog.getByRole('radio', { name: strings.HIGH })).toBeChecked();
    expect(dialog.getByText('24 plots')).toBeInTheDocument();
    expect(dialog.queryByText(/close to the standard Terraformation uses/i)).not.toBeInTheDocument();
    expect(dialog.queryByText(/usually be within/)).not.toBeInTheDocument();
    await user.click(dialog.getByText(strings.HOW_IS_THIS_CALCULATED));
    expect(dialog.getByText(strings.WHY_PLOT_COUNT_MATTERS)).toBeVisible();
    await waitFor(() =>
      expect(
        mixpanel.track.mock.calls.filter(([event]) => event === MIXPANEL_EVENTS.PLOT_SETTINGS_HELP_OPENED)
      ).toHaveLength(2)
    );
    await user.click(dialog.getByRole('link', { name: strings.LEARN_MORE_IN_THE_KNOWLEDGE_BASE }));
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.PLOT_SETTINGS_HELP_OPENED,
      expect.objectContaining({ item: 'knowledge base' })
    );
    await user.click(dialog.getByRole('button', { name: strings.CANCEL }));
    expect(writes).toHaveLength(0);
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.MODAL_OPENED,
      expect.objectContaining({ modal_name: 'plot_settings' })
    );
  });

  it('saves the reviewed site-wide settings only after confirmation and allows retrying a failed save', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName }) });
    const names = ['Pond Conversion', 'Upper Elevation'];
    const savedStrata = names.map((name, index) => ({
      stratumId: index + 3,
      name,
      settings: [
        { mode: 'Custom', observationType: 'Monitoring', numPermanentPlots: 6, numTemporaryPlots: 1, variability: 30 },
      ],
    }));
    mockGet(settingsUrl, { defaultPlotPrecisionLevel: 'Medium', strata: savedStrata });
    const previews = captureRequests('post', `${settingsUrl}/preview`, {
      strata: savedStrata.map(({ name, stratumId }) => ({
        name,
        stratumId,
        settings: [
          {
            observationType: 'Monitoring',
            current: { numPermanentPlots: 6, numTemporaryPlots: 1 },
            proposed: { numPermanentPlots: 14, numTemporaryPlots: 4 },
            precisionLevels: [
              { plotPrecisionLevel: 'High', counts: { numPermanentPlots: 14, numTemporaryPlots: 4 } },
              {
                plotPrecisionLevel: 'Very High',
                counts:
                  stratumId === 3
                    ? { numPermanentPlots: null, numTemporaryPlots: null }
                    : { numPermanentPlots: 36, numTemporaryPlots: 12 },
              },
            ],
          },
        ],
      })),
    });
    const failedWrites = captureRequests('put', settingsUrl, {}, 500);
    const initialEvent: EventLogEntryPayload = {
      eventId: 1,
      timestamp: '2026-10-21T12:00:00Z',
      userId: 1,
      userName: 'Clara',
      subject: {
        type: 'StratumPlotSelectionSettings',
        fullText: names[0],
        shortText: names[0],
        plantingSiteId: siteId,
        stratumId: 3,
        stratumName: names[0],
        observationType: 'Monitoring',
        source: 'UserEdit',
      },
      action: {
        type: 'FieldUpdated',
        fieldKey: 'plotPrecisionLevel',
        fieldName: 'Precision level',
        changedTo: ['Medium'],
      },
    };
    mockPost('/api/v1/events/list', { events: [initialEvent] });
    const { user } = renderFlow(settingsPath, 'Admin');
    expect(await screen.findByRole('radio', { name: strings.EDIT_PER_STRATUM })).toBeChecked();
    expect(await screen.findByText('Last modified on 2026-10-21 by Clara')).toBeInTheDocument();
    const save = screen.getByRole('button', { name: strings.SAVE });
    expect(save).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: strings.SITE_WIDE_DEFAULT }));
    const edit = screen.getByRole('button', { name: strings.EDIT_PRECISION });
    await user.click(edit);
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(await dialog.findByRole('radio', { name: strings.VERY_HIGH }));
    const select = dialog.getByRole('button', { name: strings.SELECT_BUTTON });
    expect(select).toBeDisabled();
    expect(previews).toHaveLength(3);

    await user.click(dialog.getByRole('radio', { name: strings.HIGH }));
    await user.click(select);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(strings.HIGH)).toBeVisible();
    expect(previews).toHaveLength(4);
    expect(failedWrites).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: strings.CANCEL }));
    expect(save).toBeDisabled();
    expect(screen.getByText(strings.MEDIUM)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: strings.SITE_WIDE_DEFAULT }));
    await user.click(screen.getByRole('button', { name: strings.EDIT_PRECISION }));
    const picker = within(await screen.findByRole('dialog'));
    await user.click(await picker.findByRole('radio', { name: strings.HIGH }));
    await user.click(picker.getByRole('button', { name: strings.SELECT_BUTTON }));
    expect(previews).toHaveLength(4);

    await user.click(save);
    const review = within(await screen.findByRole('dialog'));
    const summary = await review.findByRole('table', { name: strings.PLANT_MONITORING });
    expect(review.getByText(strings.CHANGES_START_WITH_THE_NEXT_OBSERVATION)).toBeVisible();
    expect(review.getByText(strings.THIS_REPLACES_ANY_CUSTOM_OR_DIRECT_PLOT_SETTINGS)).toBeVisible();
    for (const name of names) {
      const row = within(within(summary).getByRole('row', { name: new RegExp(name) }));
      expect(row.getByText('7')).toBeVisible();
      expect(row.getByText('18')).toBeVisible();
    }
    expect(previews).toHaveLength(4);
    expect(failedWrites).toHaveLength(0);

    await user.click(review.getByRole('button', { name: strings.CONFIRM }));
    expect(await review.findByText(strings.SOMETHING_WENT_WRONG)).toBeVisible();
    expect(failedWrites).toHaveLength(1);
    expect(screen.getByText('Last modified on 2026-10-21 by Clara')).toBeInTheDocument();
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.SAVE_FAILED,
      expect.objectContaining({ entity_type: 'plot_settings' })
    );
    expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.FORM_VALIDATION_FAILED, expect.anything());
    expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED, expect.anything());

    const invalidWrites = captureRequests('put', settingsUrl, {}, 400);
    await user.click(review.getByRole('button', { name: strings.CONFIRM }));
    await waitFor(() =>
      expect(mixpanel.track).toHaveBeenCalledWith(
        MIXPANEL_EVENTS.FORM_VALIDATION_FAILED,
        expect.objectContaining({ form_name: 'plot_settings', error_count: 1 })
      )
    );
    expect(invalidWrites).toHaveLength(1);
    expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED, expect.anything());

    const highMonitoring = { observationType: 'Monitoring', mode: 'Precision Level', plotPrecisionLevel: 'High' };
    const writes = captureRequests('put', settingsUrl, {
      defaultPlotPrecisionLevel: 'High',
      strata: savedStrata.map((stratum) => ({
        ...stratum,
        settings: [{ ...highMonitoring, numPermanentPlots: 14, numTemporaryPlots: 4 }],
      })),
    });
    mockGet(settingsUrl, { defaultPlotPrecisionLevel: 'High', strata: [] });
    mockGet('/api/v1/tracking/observations', { observations: [{ state: 'InProgress' }] });
    mockPost('/api/v1/events/list', {
      events: [
        initialEvent,
        {
          ...initialEvent,
          eventId: 2,
          timestamp: '2026-10-22T12:00:00Z',
          action: { ...initialEvent.action, changedFrom: ['Medium'], changedTo: ['High'] },
        },
      ],
    });
    await user.click(review.getByRole('button', { name: strings.CONFIRM }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText(strings.HIGH)).toBeInTheDocument();
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.MODAL_OPENED,
      expect.objectContaining({ modal_name: 'plot_settings_confirmation' })
    );
    expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.MODAL_ABANDONED, expect.anything());
    await waitFor(() =>
      expect(mixpanel.track).toHaveBeenCalledWith(
        MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED,
        expect.objectContaining({
          planting_site_id: siteId,
          source: 'editor',
          scope: 'site',
          default_precision_level: 'High',
          previous_default_precision_level: 'Medium',
          strata_changed: 2,
          custom_strata: 0,
          direct_strata: 0,
          plots_before: 14,
          plots_after: 36,
          levels_previewed: ['High'],
          observation_in_progress: true,
        })
      )
    );
    const siteEvent = mixpanel.track.mock.calls.find(([event]) => event === MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED);
    expect(Object.keys(siteEvent?.[1] ?? {}).filter((key) => key.startsWith('stratum_'))).toEqual([]);
    expect(await screen.findByText('Last modified on 2026-10-22 by Clara')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: strings.CHANGE_HISTORY }));
    expect(
      screen.getByRole('heading', { name: 'Pond Conversion precision changed from Medium to High' })
    ).toBeVisible();
    expect(writes).toHaveLength(1);
    const change = {
      defaultPlotPrecisionLevel: 'High',
      strata: [
        { stratumId: 3, mode: 'Precision Level', plotPrecisionLevel: 'High' },
        { stratumId: 4, mode: 'Precision Level', plotPrecisionLevel: 'High' },
      ],
    };
    expect(await previews.at(-1)?.json()).toEqual(change);
    expect(await writes[0].json()).toEqual(change);
  });

  it('restores per-stratum scope from saved presets and reviews resetting all strata to the default', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName }) });
    const current = { numPermanentPlots: 8, numTemporaryPlots: 3 };
    const proposed = { numPermanentPlots: 8, numTemporaryPlots: 3 };
    const names = ['Pond Conversion', 'Upper Elevation'];
    const resetStrata = names.map((name, index) => ({
      name,
      stratumId: index + 3,
      settings: [{ mode: 'Precision Level', observationType: 'Monitoring', plotPrecisionLevel: 'Medium', ...proposed }],
    }));
    mockGet(settingsUrl, {
      defaultPlotPrecisionLevel: 'Medium',
      strata: resetStrata.map((stratum, index) =>
        index === 0
          ? { ...stratum, settings: [{ ...stratum.settings[0], plotPrecisionLevel: 'High', ...current }] }
          : stratum
      ),
    });
    const previews = captureRequests('post', `${settingsUrl}/preview`, {
      strata: resetStrata.map(({ name, stratumId }, index) => ({
        name,
        stratumId,
        settings: [{ observationType: 'Monitoring', current: index === 0 ? current : proposed, proposed }],
      })),
    });
    const saved = { defaultPlotPrecisionLevel: 'Medium', strata: resetStrata };
    const writes = captureRequests('put', settingsUrl, saved);
    const { user } = renderFlow(settingsPath, 'Admin');
    const perStratum = await screen.findByRole('radio', { name: strings.EDIT_PER_STRATUM });
    const siteWide = screen.getByRole('radio', { name: strings.SITE_WIDE_DEFAULT });
    const save = screen.getByRole('button', { name: strings.SAVE });
    expect(perStratum).toBeChecked();
    expect(save).toBeDisabled();
    const scopeCards = within(screen.getByRole('radiogroup', { name: strings.PRECISION }));
    expect(scopeCards.getByText(/Each stratum can have its own settings/)).toBeVisible();
    expect(within(scopeCards.getByRole('list')).getAllByRole('listitem')).toHaveLength(3);
    expect(scopeCards.queryByText(/Current precision applies to all/)).not.toBeInTheDocument();
    expect(scopeCards.queryByRole('button', { name: strings.EDIT_PRECISION })).not.toBeInTheDocument();
    await user.click(scopeCards.getByText(siteName));
    expect(siteWide).toBeChecked();
    expect(scopeCards.getByRole('button', { name: strings.EDIT_PRECISION })).toBeVisible();
    expect(save).toBeEnabled();
    await user.click(scopeCards.getByText(strings.SET_PRECISION_INDIVIDUALLY));
    expect(perStratum).toBeChecked();
    expect(save).toBeDisabled();
    await user.click(siteWide);
    expect(save).toBeEnabled();
    await user.click(screen.getByRole('button', { name: strings.CANCEL }));
    expect(perStratum).toBeChecked();
    expect(save).toBeDisabled();

    await user.click(siteWide);
    await user.click(save);
    const review = within(await screen.findByRole('dialog'));
    const table = within(await review.findByRole('table', { name: strings.PLANT_MONITORING }));
    const resetRow = within(table.getByRole('row', { name: new RegExp(names[0]) }));
    expect(resetRow.getAllByText('11')).toHaveLength(2);
    expect(writes).toHaveLength(0);

    mockGet(settingsUrl, saved);
    await user.click(review.getByRole('button', { name: strings.CONFIRM }));
    await waitFor(() => expect(writes).toHaveLength(1));
    const request = {
      defaultPlotPrecisionLevel: 'Medium',
      strata: [
        { stratumId: 3, mode: 'Precision Level', plotPrecisionLevel: 'Medium' },
        { stratumId: 4, mode: 'Precision Level', plotPrecisionLevel: 'Medium' },
      ],
    };
    expect(await previews.at(-1)?.json()).toEqual(request);
    expect(await writes[0].json()).toEqual(request);
    await waitFor(() => expect(siteWide).toBeChecked());
    await waitFor(() => expect(save).toBeDisabled());
    await waitFor(() =>
      expect(mixpanel.track).toHaveBeenCalledWith(
        MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED,
        expect.objectContaining({ scope: 'site', strata_changed: 1, plots_before: 22, plots_after: 22 })
      )
    );
  });

  it('reviews and saves a stratum preset without changing the site default or another stratum', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName }) });
    const current = { numPermanentPlots: 8, numTemporaryPlots: 3 };
    const changed = { numPermanentPlots: 19, numTemporaryPlots: 6 };
    const names = ['Pond Conversion', 'Upper Elevation'];
    mockGet(settingsUrl, {
      defaultPlotPrecisionLevel: 'Medium',
      strata: names.map((name, index) => ({
        name,
        stratumId: index + 3,
        settings: [
          { observationType: 'Monitoring', mode: 'Precision Level', plotPrecisionLevel: 'Medium', ...current },
          ...(index === 0 ? [{ observationType: 'Baseline Survey', mode: 'Direct' }] : []),
        ],
      })),
    });
    const previews = captureRequests('post', `${settingsUrl}/preview`, {
      strata: names.map((name, index) => ({
        name,
        stratumId: index + 3,
        settings: [
          {
            observationType: 'Monitoring',
            current,
            proposed:
              index === 0
                ? { ...changed, numPlaceablePermanentPlots: 15, numPlaceableTemporaryPlots: 5 }
                : { ...current, numPlaceablePermanentPlots: 8, numPlaceableTemporaryPlots: 0 },
            precisionLevels: [
              { plotPrecisionLevel: 'High', counts: index === 0 ? { ...changed, expectedPrecision: 14 } : null },
            ],
          },
        ],
      })),
    });
    const monitoring = { observationType: 'Monitoring', mode: 'Precision Level' };
    const writes = captureRequests('put', settingsUrl, {
      defaultPlotPrecisionLevel: 'Medium',
      strata: names.map((name, index) => ({
        stratumId: index + 3,
        name,
        settings: [
          { ...monitoring, plotPrecisionLevel: index === 0 ? 'High' : 'Medium', ...(index === 0 ? changed : current) },
        ],
      })),
    });
    const { user } = renderFlow(settingsPath, 'Admin');
    await user.click(await screen.findByRole('radio', { name: strings.EDIT_PER_STRATUM }));
    const edited = within(screen.getByRole('row', { name: new RegExp(names[0]) }));
    const untouched = within(screen.getByRole('row', { name: new RegExp(names[1]) }));
    await user.click(edited.getByRole('button', { name: strings.EDIT_PRECISION }));
    const picker = within(
      await screen.findByRole('dialog', { name: strings.SET_PRECISION_FOR.replace('{0}', names[0]) })
    );
    await user.click(await picker.findByRole('radio', { name: strings.HIGH }));
    expect(picker.getByText('25 plots')).toBeVisible();
    expect(picker.queryByText(/Pond Conversion.*within about 14%.*using 25 plots/)).not.toBeInTheDocument();
    const shortfall = strings.formatString(strings.X_CAN_ONLY_FIT_Y_OF_Z_PLOTS, names[0], '20', '25').toString();
    expect(await picker.findByText(shortfall)).toBeVisible();
    const calculation = picker.getByText(strings.HOW_IS_THIS_CALCULATED);
    expect(calculation.closest('details')).not.toHaveAttribute('open');
    await user.click(calculation);
    expect(picker.getByText(/High aims for results.*±14%.*25 plots/)).toBeVisible();
    await user.click(picker.getByRole('button', { name: strings.SELECT_BUTTON }));
    expect(edited.getByText('25')).toBeVisible();
    expect(untouched.getByText('11')).toBeVisible();

    await user.click(screen.getByRole('button', { name: strings.SAVE }));
    const review = within(await screen.findByRole('dialog'));
    const summary = within(await review.findByRole('table', { name: strings.PLANT_MONITORING }));
    expect(review.getByText(strings.THIS_REPLACES_ANY_CUSTOM_OR_DIRECT_PLOT_SETTINGS)).toBeVisible();
    expect(review.getByText(shortfall)).toBeVisible();
    expect(review.queryByText(new RegExp(`${names[1]} can only fit`))).not.toBeInTheDocument();
    expect(within(summary.getByRole('row', { name: new RegExp(names[0]) })).getByText('25')).toBeVisible();
    expect(within(summary.getByRole('row', { name: new RegExp(names[1]) })).getAllByText('11')).toHaveLength(2);
    expect(writes).toHaveLength(0);
    await user.click(review.getByRole('button', { name: strings.CONFIRM }));
    await waitFor(() => expect(writes).toHaveLength(1));
    const request = {
      defaultPlotPrecisionLevel: 'Medium',
      strata: [{ stratumId: 3, mode: 'Precision Level', plotPrecisionLevel: 'High' }],
    };
    expect(await previews.at(-1)?.json()).toEqual(request);
    expect(await writes[0].json()).toEqual(request);
    await waitFor(() =>
      expect(mixpanel.track).toHaveBeenCalledWith(
        MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED,
        expect.objectContaining({
          scope: 'strata',
          source: 'editor',
          default_precision_level: 'Medium',
          previous_default_precision_level: 'Medium',
          strata_changed: 1,
          plots_before: 22,
          plots_after: 36,
          stratum_ids: [3],
          stratum_previous_modes: ['Preset'],
          stratum_modes: ['Preset'],
          stratum_previous_precision_levels: ['Medium'],
          stratum_precision_levels: ['High'],
          stratum_plots_before: [11],
          stratum_plots_after: [25],
        })
      )
    );
  });

  it('previews valid Custom inputs for the selected stratum without using stale counts', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    const stratum = buildStratum({
      id: 3,
      latestObservationVariability: {
        observationId: 1,
        sampledPlotCount: 10,
        hasSmallSample: false,
        measuredVariability: 21.5,
        plausibleVariabilityRange: { low: 15.7, high: 35.4 },
      },
    });
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, strata: [stratum] }) });
    const current = { numPermanentPlots: 8, numTemporaryPlots: 3 };
    const base = { name: stratum.name, stratumId: stratum.id };
    const saved = {
      mode: 'Custom',
      observationType: 'Monitoring',
      confidenceLevel: 95,
      targetMarginOfError: 15,
      variability: 21.5,
      ...current,
    };
    mockGet(settingsUrl, { defaultPlotPrecisionLevel: 'Medium', strata: [{ ...base, settings: [saved] }] });
    const proposed = { numPermanentPlots: 16, numTemporaryPlots: 6, expectedPrecision: 14 };
    const preview = { observationType: 'Monitoring', current, precisionLevels: [], proposed };
    const response = { strata: [{ ...base, settings: [preview] }] };
    const pendingPreview = Promise.withResolvers<void>();
    server.use(
      http.post(`${settingsUrl}/preview`, async ({ request }) => {
        const body = (await request.json()) as { strata?: unknown[] };
        if (body.strata?.length) {
          await pendingPreview.promise;
        }
        return HttpResponse.json({ status: 'ok', ...response });
      })
    );
    const { user } = renderFlow(settingsPath, 'Admin');
    await user.click(await screen.findByRole('radio', { name: strings.EDIT_PER_STRATUM }));
    const row = within(screen.getByRole('row', { name: new RegExp(stratum.name) }));
    await user.click(row.getByRole('button', { name: strings.EDIT_PRECISION }));
    let picker = within(await screen.findByRole('dialog'));
    expect(await picker.findByRole('radio', { name: strings.CUSTOM_STATISTICAL_INPUTS })).toBeChecked();
    try {
      expect(await picker.findByRole('progressbar', { name: strings.LOADING })).toBeVisible();
    } finally {
      pendingPreview.resolve();
    }
    expect(await picker.findByText('22 plots')).toBeVisible();
    await user.click(picker.getByText(strings.HOW_IS_THIS_CALCULATED));
    expect(picker.getByText(strings.CUSTOM_STATISTICAL_INPUTS_LETS_YOU_SET_THE_STATISTICS)).toBeVisible();
    const hint = strings.formatString(strings.LAST_MEASURED_X_LIKELY_Y_TO_Z_FROM_N_PLOTS, '21.5', '15.7', '35.4', '10');
    expect(picker.getByText(hint.toString(), { exact: false })).toBeVisible();
    await user.click(picker.getByRole('button', { name: strings.SELECT_BUTTON }));
    expect(row.getByText('11')).toBeVisible();
    expect(screen.getByRole('button', { name: strings.SAVE })).toBeDisabled();

    await user.click(row.getByRole('button', { name: strings.EDIT_PRECISION }));
    picker = within(await screen.findByRole('dialog'));
    await picker.findByText('22 plots');
    const margin = picker.getByRole('textbox', { name: strings.MARGIN_OF_ERROR_PERCENT });
    const directOption = picker.getByRole('radio', { name: strings.SET_PLOT_COUNTS_DIRECTLY });
    expect(margin.compareDocumentPosition(directOption)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await user.clear(margin);
    await user.type(margin, '4.9');
    expect(picker.getByRole('button', { name: strings.SELECT_BUTTON })).toBeDisabled();
    expect(picker.queryByText('22 plots')).not.toBeInTheDocument();
    mockPost(
      `${settingsUrl}/preview`,
      { status: 'error', error: { message: 'Temporary plot count must not exceed 10000' } },
      400
    );
    await user.clear(margin);
    await user.type(margin, '5');
    expect(await picker.findByText(strings.TOTAL_PLOTS_CANNOT_EXCEED_X.replace('{0}', '10,000'))).toBeVisible();
    expect(picker.queryByRole('button', { name: strings.RETRY })).not.toBeInTheDocument();
    expect(picker.getByRole('button', { name: strings.SELECT_BUTTON })).toBeDisabled();

    const requests = captureRequests('post', `${settingsUrl}/preview`, response);
    await user.clear(margin);
    await user.type(margin, '12.5');
    expect(await picker.findByText(strings.EXPECTED_PRECISION_X.replace('{0}', '±14%'))).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(await requests.at(-1)?.json()).toEqual({
      defaultPlotPrecisionLevel: 'Medium',
      strata: [{ stratumId: 3, mode: 'Custom', confidenceLevel: 95, targetMarginOfError: 12.5, variability: 21.5 }],
    });
    await user.click(picker.getByRole('button', { name: strings.SELECT_BUTTON }));
    expect(screen.getByRole('button', { name: strings.SAVE })).toBeEnabled();
  });

  it('requires an explicit confidence selection for imported Custom settings with no standard confidence', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    const stratum = buildStratum({ id: 3 });
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, strata: [stratum] }) });
    const saved = {
      mode: 'Custom',
      observationType: 'Monitoring',
      confidenceLevel: null,
      targetMarginOfError: 15,
      variability: 21.5,
      numPermanentPlots: 8,
      numTemporaryPlots: 3,
    };
    const base = { name: stratum.name, stratumId: stratum.id };
    mockGet(settingsUrl, { defaultPlotPrecisionLevel: 'Medium', strata: [{ ...base, settings: [saved] }] });
    mockPost(`${settingsUrl}/preview`, {
      strata: [{ ...base, settings: [{ observationType: 'Monitoring', precisionLevels: [], proposed: saved }] }],
    });
    const { user } = renderFlow(settingsPath, 'Admin');
    await user.click(await screen.findByRole('radio', { name: strings.EDIT_PER_STRATUM }));
    const row = within(screen.getByRole('row', { name: new RegExp(stratum.name) }));
    await user.click(row.getByRole('button', { name: strings.EDIT_PRECISION }));
    const picker = within(await screen.findByRole('dialog'));
    expect(await picker.findByRole('radio', { name: strings.CUSTOM_STATISTICAL_INPUTS })).toBeChecked();
    const confidence = picker.getByDisplayValue('');
    expect(confidence).toBeVisible();
    expect(picker.getByRole('button', { name: strings.SELECT_BUTTON })).toBeDisabled();
    await user.click(confidence);
    await user.click(picker.getByText('95%'));
    await waitFor(() => expect(picker.getByRole('button', { name: strings.SELECT_BUTTON })).toBeEnabled());
  });

  it('validates Direct counts and reviews the expected precision before saving the entered split', async () => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId }) });
    const base = { name: 'Pond Conversion', stratumId: 3 };
    const current = { numPermanentPlots: 8, numTemporaryPlots: 3 };
    const saved = { mode: 'Direct', observationType: 'Monitoring', ...current };
    const baseline = { ...saved, observationType: 'Baseline Survey', numPermanentPlots: 0, numTemporaryPlots: 11 };
    mockGet(settingsUrl, { defaultPlotPrecisionLevel: 'Medium', strata: [{ ...base, settings: [saved, baseline] }] });
    const preview = { observationType: 'Monitoring', current, precisionLevels: [], proposed: current };
    mockPost(`${settingsUrl}/preview`, { strata: [{ ...base, settings: [preview] }] });
    const writes = captureRequests('put', settingsUrl, {
      defaultPlotPrecisionLevel: 'Medium',
      strata: [{ ...base, settings: [{ ...saved, numTemporaryPlots: 0 }] }],
    });
    const { user } = renderFlow(settingsPath, 'Owner');
    await user.click(await screen.findByRole('radio', { name: strings.EDIT_PER_STRATUM }));
    const row = within(screen.getByRole('row', { name: /Pond Conversion/ }));
    const edit = row.getByRole('button', { name: strings.EDIT_PRECISION });
    await user.click(edit);
    const picker = within(await screen.findByRole('dialog'));
    expect(await picker.findByRole('radio', { name: strings.SET_PLOT_COUNTS_DIRECTLY })).toBeChecked();
    await picker.findByText('11 plots');
    await waitFor(() => expect(picker.getByRole('button', { name: strings.SELECT_BUTTON })).toBeEnabled());
    await user.click(picker.getByRole('button', { name: strings.SELECT_BUTTON }));
    const save = screen.getByRole('button', { name: strings.SAVE });
    expect(save).toBeDisabled();
    await user.click(edit);

    const editor = within(await screen.findByRole('dialog'));
    const temporary = await editor.findByRole('textbox', { name: strings.TEMPORARY_PLOTS });
    const proposed = {
      numPermanentPlots: 8,
      numTemporaryPlots: 0,
      expectedPrecision: 18,
      numPlaceablePermanentPlots: 0,
      numPlaceableTemporaryPlots: 0,
    };
    const shortfall = strings
      .formatString(strings.X_COLON_Y, base.name, strings.NO_ROOM_FOR_MONITORING_PLOTS_LABEL)
      .toString();
    const previews = captureRequests('post', `${settingsUrl}/preview`, {
      strata: [{ ...base, settings: [{ ...preview, proposed }] }],
    });
    await user.clear(temporary);
    await user.type(temporary, '10000');
    expect(editor.getByRole('button', { name: strings.SELECT_BUTTON })).toBeDisabled();
    expect(editor.getByText(strings.TOTAL_PLOTS_CANNOT_EXCEED_X.replace('{0}', '10,000'))).toBeVisible();

    await user.clear(temporary);
    await user.type(temporary, '0');
    expect(editor.getByText('8 plots')).toBeVisible();
    expect(editor.getByRole('button', { name: strings.SELECT_BUTTON })).toBeDisabled();
    expect(await editor.findByText(strings.EXPECTED_PRECISION_X.replace('{0}', '±18%'))).toBeVisible();
    expect(editor.getByText(shortfall)).toBeVisible();
    expect(previews).toHaveLength(1);
    await user.click(editor.getByRole('button', { name: strings.SELECT_BUTTON }));
    await user.click(save);
    const review = within(await screen.findByRole('dialog', { name: strings.REVIEW_PRECISION_CHANGES }));
    expect(await review.findByText('8')).toBeVisible();
    expect(review.getByText(shortfall)).toBeVisible();
    expect(writes).toHaveLength(0);
    await user.click(review.getByRole('button', { name: strings.CONFIRM }));
    await waitFor(() => expect(writes).toHaveLength(1));
    const request = {
      defaultPlotPrecisionLevel: 'Medium',
      strata: [{ stratumId: 3, mode: 'Direct', numPermanentPlots: 8, numTemporaryPlots: 0 }],
    };
    expect(await previews.at(-1)?.json()).toEqual(request);
    expect(await writes[0].json()).toEqual(request);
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
        { ...initial, action: update('mode', 'Precision Level') },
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
      subjects: ['StratumPlotSelectionSettings', 'PlantingSite'],
    });
    expect(screen.getByText('Last modified on 2026-10-23 by Clara')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: initialSummary })).not.toBeInTheDocument();

    await user.click(history);

    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.PLOT_SETTINGS_HISTORY_VIEWED,
      expect.objectContaining({ planting_site_id: siteId, entry_count: 4 })
    );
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
    await user.click(history);
    expect(
      mixpanel.track.mock.calls.filter(([event]) => event === MIXPANEL_EVENTS.PLOT_SETTINGS_HISTORY_VIEWED)
    ).toHaveLength(1);
  });

  it.each([
    { count: 2, changedDefault: false },
    { count: 2, changedDefault: true },
    { count: 1, changedDefault: true },
    { count: 0, changedDefault: true },
  ])('shows a save with $count strata and default changed: $changedDefault', async ({ count, changedDefault }) => {
    rstest.mocked(useFeatureEnabled).mockReturnValue(true);
    mockGet(siteUrl, { site: buildPlantingSite({ id: siteId, name: siteName, organizationId: 1 }) });
    mockGet(`${siteUrl}/plotSettings`, { defaultPlotPrecisionLevel: 'Medium', strata: [] });
    const events: EventLogEntryPayload[] = ['Pond Conversion', 'Lower Elevation Slope'].map((stratumName, index) => ({
      eventId: index + 1,
      operationId: 1,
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
    const defaultEvent: EventLogEntryPayload = {
      eventId: 3,
      operationId: events[0].operationId,
      timestamp: '2026-10-22T12:00:00.200Z',
      userId: 1,
      userName: 'Clara',
      subject: {
        type: 'PlantingSite',
        plantingSiteId: siteId,
        fullText: siteName,
        shortText: siteName,
      },
      action: {
        type: 'FieldUpdated',
        fieldKey: 'defaultPlotPrecisionLevel',
        fieldName: 'Site-wide default precision level',
        changedFrom: ['Medium'],
        changedTo: ['High'],
      },
    };
    mockPost('/api/v1/events/list', {
      events: [
        ...(changedDefault ? [defaultEvent] : []),
        ...events.slice(0, count),
        {
          ...defaultEvent,
          eventId: 4,
          userName: 'Una',
          action: { ...defaultEvent.action, fieldKey: 'survivalRateIncludesTempPlots' },
        },
      ],
    });

    const { user } = renderFlow();
    await user.click(await screen.findByRole('button', { name: strings.CHANGE_HISTORY }));

    expect(screen.getByText('by Clara', { exact: true })).toBeInTheDocument();
    expect(screen.queryByText('by Una', { exact: true })).not.toBeInTheDocument();
    if (count === 2) {
      expect(screen.getByRole('heading', { name: '2 Strata were updated' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Lower Elevation Slope precision set to High' })).toBeInTheDocument();
    }
    if (count >= 1) {
      expect(screen.getByRole('heading', { name: 'Pond Conversion precision set to High' })).toBeInTheDocument();
    }
    if (changedDefault) {
      const headings = screen.getAllByRole('heading', { level: 3 });
      expect(headings).toHaveLength(count + (count === 2 ? 2 : 1));
      expect(headings[count === 2 ? 1 : 0]).toHaveTextContent('Site Wide Default changed from Medium to High');
    }
    expect(screen.queryAllByText(strings.CONFIDENCE_LEVEL)).toHaveLength(count);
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

    const { user } = renderFlow(settingsPath, 'Contributor', 'fr');
    await user.click(await screen.findByRole('button', { name: strings.CHANGE_HISTORY }));

    expect(screen.getByText('±1 234 % → ±29 %')).toBeInTheDocument();
  });
});
