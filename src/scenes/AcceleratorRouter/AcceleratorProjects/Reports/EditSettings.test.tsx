import React from 'react';

import { beforeEach, rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { MIXPANEL_EVENTS, ReportEventContext } from 'src/mixpanelEvents';
import strings from 'src/strings';
import { buildAcceleratorReport, captureRequests, mockGet, renderWithProviders, server } from 'src/test-utils';

import EditSettings from './EditSettings';

const mixpanel = { track: rs.fn() };
rs.mock('react-mixpanel-browser', () => ({ useMixpanel: () => mixpanel }));

beforeEach(() => {
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
});

it('allows exactly 100 reporting years and blocks later end dates', async () => {
  mockGet('/build-version.txt');
  mockGet('/api/v1/accelerator/projects/7/reports', { reports: [] });
  const config = {
    configId: 1,
    projectId: 7,
    reportingStartDate: '2000-02-29',
    reportingEndDate: '2100-02-28',
    targetPlanningMethod: 'End Date' as const,
  };
  const { user } = renderWithProviders(<EditSettings projectId={7} config={config} onClose={rs.fn()} />);

  const save = screen.getByRole('button', { name: strings.SAVE });
  expect(save).toBeEnabled();
  await user.click(screen.getByRole('button', { name: /Choose date, selected date is Feb 28/ }));
  expect(screen.getByRole('gridcell', { name: '28' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
  await user.keyboard('{Escape}');

  await user.click(screen.getByRole('textbox', { name: strings.END_DATE_REQUIRED }));
  await user.keyboard('{Control>}a{/Control}');
  await user.paste('2100-03-01');
  await user.tab();

  expect(screen.getByText(strings.REPORTING_END_DATE_TOO_LATE)).toBeVisible();
  expect(save).toBeDisabled();
});

it.each(['Submitted', 'Needs Update'] as const)(
  'blocks dates before the latest %s report end date but allows that date',
  async (status) => {
    mockGet('/build-version.txt');
    mockGet('/api/v1/accelerator/projects/7/reports', {
      reports: [
        buildAcceleratorReport({ id: 1, status: 'Approved', endDate: '2026-06-30' }),
        buildAcceleratorReport({ id: 2, status, endDate: '2026-09-30' }),
        buildAcceleratorReport({ id: 3, status: 'Not Submitted', endDate: '2026-12-31' }),
        buildAcceleratorReport({ id: 4, status: 'Not Needed', endDate: '2027-03-31' }),
      ],
    });
    const config = {
      configId: 1,
      projectId: 7,
      reportingStartDate: '2026-01-01',
      reportingEndDate: '2026-12-31',
      targetPlanningMethod: 'End Date' as const,
    };
    const { user } = renderWithProviders(<EditSettings projectId={7} config={config} onClose={rs.fn()} />);
    const save = screen.getByRole('button', { name: strings.SAVE });
    await user.click(screen.getByRole('textbox', { name: strings.END_DATE_REQUIRED }));
    await user.keyboard('{Control>}a{/Control}');
    await user.paste('2026-09-29');
    await user.tab();

    expect(
      await screen.findByText(
        "End date can't be before 2026-09-30, because reports up to that date have already been submitted."
      )
    ).toBeVisible();
    expect(save).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Choose date, selected date is Sep 29/ }));
    expect(screen.getByRole('gridcell', { name: '29' })).toBeDisabled();
    await user.click(screen.getByRole('gridcell', { name: '30' }));

    expect(save).toBeEnabled();
    await user.click(save);
    expect(screen.getByText(strings.CHANGE_REPORT_DATES_WARNING)).toBeVisible();
  }
);

it.each(['create', 'update', 'error'])('blocks duplicate report settings saves (%s)', async (mode) => {
  mixpanel.track.mockClear();
  mockGet('/build-version.txt');
  mockGet('/api/v1/accelerator/projects/7/reports', { reports: [] });
  const url = '/api/v1/accelerator/projects/7/reports/configs';
  const config = {
    configId: 1,
    projectId: 7,
    reportingStartDate: '2026-01-01',
    reportingEndDate: '2026-12-31',
    logframeUrl: 'https://example.com/logframe',
    targetPlanningMethod: 'End Date' as const,
  };
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requests: Request[] = [];
  server.use(
    http[mode === 'update' ? 'post' : 'put'](url, async ({ request }) => {
      requests.push(request.clone());
      await pending;
      return HttpResponse.json({ status: mode === 'error' ? 'error' : 'ok' }, { status: mode === 'error' ? 500 : 200 });
    })
  );
  const onClose = rs.fn();
  const analytics: ReportEventContext = { location: 'console', project_id: 7, org_id: 12, user_id: 11 };
  const { user, store } = renderWithProviders(
    <EditSettings
      analytics={analytics}
      projectId={7}
      config={mode === 'update' ? config : undefined}
      onClose={onClose}
    />
  );
  const save = screen.getByRole('button', { name: strings.SAVE });
  const cancel = screen.getByRole('button', { name: strings.CANCEL });
  if (mode === 'update') {
    await screen.findByDisplayValue('https://example.com/logframe');
  } else {
    expect(save).toBeDisabled();
    for (const [label, date] of [
      [strings.START_DATE_REQUIRED, config.reportingStartDate],
      [strings.END_DATE_REQUIRED, config.reportingEndDate],
    ]) {
      await user.click(screen.getByRole('textbox', { name: label }));
      await user.paste(date);
    }
  }
  expect(save).toBeEnabled();
  await user.click(save);
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.TARGET_PLANNING_METHOD_CHANGED, expect.anything());
  expect(save).toBeDisabled();
  expect(cancel).toBeDisabled();
  save.click();
  expect(requests).toHaveLength(1);
  release();
  await waitFor(() => expect(save).toBeEnabled());
  expect(cancel).toBeEnabled();
  if (mode === 'error') {
    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({
        priority: 'critical',
        msg: strings.GENERIC_ERROR,
      })
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.TARGET_PLANNING_METHOD_CHANGED, expect.anything());
  } else {
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  }
  const updates = mixpanel.track.mock.calls.filter(([event]) => event === MIXPANEL_EVENTS.REPORT_SETTINGS_UPDATED);
  if (mode === 'create') {
    expect(updates).toEqual([
      [
        MIXPANEL_EVENTS.REPORT_SETTINGS_UPDATED,
        expect.objectContaining({ ...analytics, changed_fields: ['start_date', 'end_date'] }),
      ],
    ]);
  } else {
    expect(updates).toHaveLength(0);
  }
  expect(requests).toHaveLength(1);
  expect(screen.queryByRole('radiogroup', { name: /Target Planning Method/ })).not.toBeInTheDocument();
  expect((await requests[0].json()).config).toHaveProperty('targetPlanningMethod', 'End Date');
});

it.each(['create', 'update'] as const)('saves Year by Year without an end date (%s)', async (mode) => {
  mixpanel.track.mockClear();
  mockGet('/build-version.txt');
  mockGet('/api/v1/users/me/preferences', { preferences: { yearByYearReportTargetSettings: true } });
  mockGet('/api/v1/accelerator/projects/7/reports', { reports: [] });
  const requests = captureRequests(
    mode === 'create' ? 'put' : 'post',
    '/api/v1/accelerator/projects/7/reports/configs',
    {}
  );
  const config = {
    configId: 1,
    projectId: 7,
    reportingStartDate: '2026-01-01',
    targetPlanningMethod: 'End Date' as const,
  };
  const analytics: ReportEventContext = {
    location: 'console',
    project_id: 7,
    org_id: 12,
    user_id: 11,
    user_role: 'Accelerator Admin',
  };
  const { user, store } = renderWithProviders(
    <EditSettings
      analytics={analytics}
      config={mode === 'update' ? { ...config, reportingEndDate: '2026-12-31' } : undefined}
      onClose={rs.fn()}
      partnerStatus='non_partner'
      projectId={7}
    />
  );
  expect(await screen.findByRole('radiogroup', { name: /Target Planning Method/ })).toBeVisible();
  const endDate = screen.getByRole('radio', { name: strings.PLAN_TO_AN_END_DATE });
  const yearByYear = screen.getByRole('radio', { name: strings.PLAN_YEAR_BY_YEAR });
  expect(endDate).toBeChecked();
  expect(yearByYear).not.toBeChecked();
  expect(screen.getByText(strings.PLAN_TO_AN_END_DATE_DESCRIPTION)).toBeVisible();
  expect(screen.getByText(strings.PLAN_YEAR_BY_YEAR_DESCRIPTION)).toBeVisible();
  if (mode === 'create') {
    await user.click(screen.getByRole('textbox', { name: strings.START_DATE_REQUIRED }));
    await user.paste(config.reportingStartDate);
  }
  const save = screen.getByRole('button', { name: strings.SAVE });
  if (mode === 'create') {
    expect(save).toBeDisabled();
  }

  await user.click(yearByYear);
  expect(yearByYear).toBeChecked();
  const endDateInput = screen.getByRole<HTMLInputElement>('textbox', { name: strings.END_DATE });
  expect(endDateInput).toBeVisible();
  await user.click(endDateInput);
  await user.keyboard('{Control>}a{/Control}');
  const valueBeforePaste = endDateInput.value;
  await user.paste('2026-02-30');
  expect(store.getState().snackbar.snackbars.toast).toMatchObject({ msg: strings.INVALID_DATE });
  expect(endDateInput).toHaveValue(valueBeforePaste);
  expect(save).toBeEnabled();

  await user.keyboard('{Control>}a{/Control}{Delete}');
  expect(save).toBeEnabled();
  await user.click(save);
  if (mode === 'update') {
    await user.click(screen.getByRole('button', { name: strings.CONTINUE }));
  }
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({
    config: { reportingStartDate: '2026-01-01', reportingEndDate: null, targetPlanningMethod: 'Year by Year' },
  });
  await waitFor(() =>
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.TARGET_PLANNING_METHOD_CHANGED,
      expect.objectContaining({
        ...analytics,
        new_method: 'plan_year_by_year',
        previous_method: mode === 'create' ? 'none' : 'plan_to_end_date',
        has_end_date: false,
        partner_status: 'non_partner',
      })
    )
  );
});
