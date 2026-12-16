import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { PublishedReportPayload } from 'src/queries/generated/publishedReports';
import strings from 'src/strings';
import { buildFunderUser, mockGet, renderWithProviders } from 'src/test-utils';
import downloadZipFile from 'src/utils/downloadZipFile';

import FunderReportTabV2 from './FunderReportTabV2';

const { track } = rs.hoisted(() => ({ track: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => track }));
rs.mock('src/utils/downloadZipFile', () => ({ default: rs.fn().mockResolvedValue(undefined) }));

const renderPublishedReport = (targetPlanningMethod: PublishedReportPayload['targetPlanningMethod']) => {
  rs.stubGlobal(
    'ResizeObserver',
    class {
      observe = rs.fn();
      unobserve = rs.fn();
      disconnect = rs.fn();
    }
  );
  const report: PublishedReportPayload = {
    achievements: ['Reached a milestone'],
    autoCalculatedIndicators: [],
    challenges: [],
    commonIndicators: [],
    highlights: 'Published highlights',
    photos: [],
    projectId: 2,
    projectIndicators: [
      {
        name: 'Trees Planted',
        category: 'Climate',
        classId: 'Lifetime Cumulative',
        level: 'Output',
        precision: 0,
        progressNotes: 'North plot update',
        endOfProjectTarget: 200,
        value: 50,
      },
      {
        name: 'Trees Planted',
        category: 'Climate',
        classId: 'Not Cumulative',
        level: 'Output',
        precision: 0,
        progressNotes: 'South plot update',
      },
    ],
    projectName: 'Nursery',
    publishedBy: 1,
    publishedTime: '2026-04-01T00:00:00Z',
    quarter: 'Q1',
    reportId: 3,
    startDate: '2026-01-01',
    endDate: '2026-03-31',
    targetPlanningMethod,
  };
  mockGet('/api/v1/funder/reports/projects/2', { reports: [report] });
  mockGet('/api/v1/projects/2', {
    project: { id: 2, organizationId: 14, name: 'Nursery', phase: 'Phase 3 - Implement and Monitor' },
  });
  const funder = buildFunderUser();
  mockGet('/api/v1/users/me', { user: funder });
  mockGet('/api/v1/users/me/preferences', { preferences: { yearByYearReportTargetSettings: true } });
  const view = renderWithProviders(<FunderReportTabV2 selectedProjectId={2} onViewQuarterlyHighlights={rs.fn()} />, {
    currentUser: { user: funder },
  });
  return { ...view, funder };
};

it('exports only checked published content with funder attribution and the project owner organization', async () => {
  const { user, store, funder } = renderPublishedReport('Year by Year');

  await screen.findByText('Published highlights');
  expect(screen.getByText(strings.LIFETIME_CUMULATIVE)).toBeVisible();
  await waitFor(() => expect(screen.queryByText(strings.LIFETIME)).not.toBeInTheDocument());
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.SELECT_WHAT_TO_EXPORT }));
  expect(screen.queryByRole('checkbox', { name: strings.STATUS })).not.toBeInTheDocument();
  const [northPlot, southPlot] = screen.getAllByRole('checkbox', { name: 'Trees Planted' });
  expect(northPlot).toBeChecked();
  expect(southPlot).toBeChecked();
  const context = {
    location: 'funder_portal',
    partner_status: 'partner',
    project_id: 2,
    org_id: 14,
    user_role: 'Funder',
    user_id: funder.id,
  };
  expect(track).toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_EXPORT_SELECTION_STARTED, context);

  rs.mocked(downloadZipFile).mockRejectedValueOnce(new Error('CSV download failed'));
  await user.click(screen.getByRole('button', { name: strings.EXPORT_CSV }));
  await waitFor(() => expect(store.getState().snackbar.snackbars.toast?.msg).toBe(strings.GENERIC_ERROR));
  expect(track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_DOWNLOADED, expect.anything());
  rs.mocked(downloadZipFile).mockClear();

  await user.click(screen.getByRole('checkbox', { name: strings.PROGRESS }));
  await user.click(screen.getByRole('checkbox', { name: strings.HIGHLIGHTS }));
  await user.click(screen.getByRole('button', { name: strings.EXPORT_CSV }));
  await waitFor(() => expect(track).toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_DOWNLOADED, expect.anything()));
  expect(rs.mocked(downloadZipFile).mock.calls[0][0].files.map(({ fileName }) => fileName)).toEqual([
    `${strings.REPORT}.csv`,
    `${strings.ACHIEVEMENTS}.csv`,
  ]);
  expect(track).toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_DOWNLOADED, {
    ...context,
    export_type: 'selected',
    format: 'csv',
    report_status: 'Approved',
    report_type: 'accelerator_report',
    sections_included: ['Achievements'],
    indicators_selected_count: 0,
    indicators_total_count: 2,
  });

  expect(screen.getByRole('checkbox', { name: strings.HIGHLIGHTS })).not.toBeChecked();
  expect(northPlot).not.toBeChecked();
  expect(southPlot).not.toBeChecked();
  await user.click(southPlot);
  expect(northPlot).not.toBeChecked();
  expect(southPlot).toBeChecked();
  await user.click(screen.getByRole('button', { name: strings.EXPORT_CSV }));
  await waitFor(() => expect(downloadZipFile).toHaveBeenCalledTimes(2));

  const files = rs.mocked(downloadZipFile).mock.calls[1][0].files;
  const indicatorsCsv = files.find(({ fileName }) => fileName === `${strings.INDICATORS}.csv`)?.content;
  expect(indicatorsCsv).toBeInstanceOf(Blob);
  const csv = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(indicatorsCsv as Blob);
  });
  expect(csv).toContain('South plot update');
  expect(csv).not.toContain('North plot update');
});

it.each([
  { method: 'Year by Year', showLifetime: false },
  { method: 'End Date', showLifetime: true },
] as const)('prints the applicable lifetime progress for $method planning', async ({ method, showLifetime }) => {
  const events = new EventTarget();
  const preview = document.implementation.createHTMLDocument();
  Object.defineProperty(preview, 'fonts', { value: { ready: Promise.resolve() } });
  const print = rs.fn();
  const open = rs.spyOn(window, 'open').mockReturnValue({
    addEventListener: events.addEventListener.bind(events),
    close: () => events.dispatchEvent(new Event('beforeunload')),
    document: preview,
    print,
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
  } as unknown as Window);
  try {
    const { user } = renderPublishedReport(method);
    await screen.findByText('Published highlights');
    await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
    await user.click(await screen.findByRole('menuitem', { name: strings.SELECT_WHAT_TO_EXPORT }));
    await user.click(screen.getByRole('button', { name: strings.PRINT_REPORT }));
    await waitFor(() => expect(print).toHaveBeenCalled());
    const printedReport = within(preview.body);
    expect(printedReport.getByText(strings.LIFETIME_CUMULATIVE)).toBeTruthy();
    if (showLifetime) {
      expect(printedReport.getByText(strings.LIFETIME)).toBeTruthy();
    } else {
      expect(printedReport.queryByText(strings.LIFETIME)).toBeNull();
    }
  } finally {
    open.mockRestore();
  }
});

it('prints only the selected published report content in the funder portal', async () => {
  const events = new EventTarget();
  const preview = document.implementation.createHTMLDocument();
  Object.defineProperty(preview, 'fonts', { value: { ready: Promise.resolve() } });
  const print = rs.fn();
  const open = rs.spyOn(window, 'open').mockReturnValue({
    addEventListener: events.addEventListener.bind(events),
    close: () => events.dispatchEvent(new Event('beforeunload')),
    document: preview,
    print,
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
  } as unknown as Window);

  try {
    const { user, funder } = renderPublishedReport('End Date');
    await screen.findByText('Published highlights');
    await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
    await user.click(await screen.findByRole('menuitem', { name: strings.SELECT_WHAT_TO_EXPORT }));
    await user.click(screen.getByRole('checkbox', { name: strings.HIGHLIGHTS }));
    const [northPlot] = screen.getAllByRole('checkbox', { name: 'Trees Planted' });
    await user.click(northPlot);
    await user.click(screen.getByRole('button', { name: strings.PRINT_REPORT }));
    await waitFor(() => expect(print).toHaveBeenCalled());
    expect(track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.REPORT_DOWNLOADED,
      expect.objectContaining({
        format: 'pdf',
        export_type: 'selected',
        location: 'funder_portal',
        org_id: 14,
        project_id: 2,
        user_id: funder.id,
        user_role: 'Funder',
      })
    );

    const printedReport = within(preview.body);
    expect(printedReport.getByText('Nursery')).toBeTruthy();
    expect(preview.title).toBe('Nursery 2026-Q1');
    expect(printedReport.getByText('Reached a milestone')).toBeTruthy();
    expect(printedReport.getByText('South plot update')).toBeTruthy();
    expect(printedReport.queryByText('North plot update')).toBeNull();
    expect(printedReport.queryByText('Published highlights')).toBeNull();
    expect(printedReport.queryByText(strings.APPROVED, { exact: true })).toBeNull();
  } finally {
    open.mockRestore();
  }
});

it('hides quarterly highlights during export selection and restores them on cancel', async () => {
  const { user } = renderPublishedReport('Year by Year');

  await screen.findByText('Published highlights');
  await waitFor(() => expect(screen.queryByText(strings.LIFETIME)).not.toBeInTheDocument());
  expect(screen.getByText(strings.QUARTERLY_HIGHLIGHTS)).toBeVisible();
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.SELECT_WHAT_TO_EXPORT }));
  expect(screen.queryByText(strings.QUARTERLY_HIGHLIGHTS)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: strings.CANCEL }));
  expect(screen.getByText(strings.QUARTERLY_HIGHLIGHTS)).toBeVisible();
});
