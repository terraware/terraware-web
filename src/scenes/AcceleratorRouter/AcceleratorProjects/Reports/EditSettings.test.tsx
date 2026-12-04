import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { MIXPANEL_EVENTS, ReportEventContext } from 'src/mixpanelEvents';
import strings from 'src/strings';
import { mockGet, renderWithProviders, server } from 'src/test-utils';

import EditSettings from './EditSettings';

const mixpanel = { track: rs.fn() };
rs.mock('react-mixpanel-browser', () => ({ useMixpanel: () => mixpanel }));

it.each(['create', 'update', 'error'])('blocks duplicate report settings saves (%s)', async (mode) => {
  mixpanel.track.mockClear();
  mockGet('/build-version.txt');
  const url = '/api/v1/accelerator/projects/7/reports/configs';
  const config = {
    configId: 1,
    projectId: 7,
    reportingStartDate: '2026-01-01',
    reportingEndDate: '2026-12-31',
    logframeUrl: 'https://example.com/logframe',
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
});
