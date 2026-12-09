import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import strings from 'src/strings';
import {
  buildAcceleratorAdmin,
  buildAcceleratorReport,
  buildReportIndicator,
  buildUser,
  mockGet,
  renderWithProviders,
} from 'src/test-utils';
import downloadZipFile from 'src/utils/downloadZipFile';

import { AcceleratorProjectContext } from '../AcceleratorProjectContext';
import ReportsSegmentedView from './ReportsSegmentedView';

const { track } = rs.hoisted(() => ({ track: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => track }));
rs.mock('src/utils/downloadZipFile', () => ({ default: rs.fn().mockResolvedValue(undefined) }));

it.each([true, false])('offers report setup only when the viewer can edit settings (%s)', async (canEdit) => {
  mockGet('/build-version.txt');
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/projects/2', { project: { id: 2, organizationId: 14, name: 'Nursery' } });
  mockGet('/api/v1/accelerator/projects/2/reports', { reports: [] });
  mockGet('/api/v1/accelerator/projects/2/reports/configs', { configs: [] });

  const { user } = renderWithProviders(
    <AcceleratorProjectContext.Provider
      value={{ crumbs: [], projectId: 2, project: { id: 2, organizationId: 14, name: 'Nursery' }, reload: rs.fn() }}
    >
      <ReportsSegmentedView />
    </AcceleratorProjectContext.Provider>,
    {
      currentUser: { user: canEdit ? buildAcceleratorAdmin() : buildUser({ globalRoles: ['Read Only'] }) },
      route: '/accelerator/projects/2/reports',
      path: '/accelerator/projects/:projectId/reports',
    }
  );

  expect(await screen.findByText(strings.THIS_PROJECT_HAS_NO_REPORTS)).toBeVisible();
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  const setup = { name: strings.REPORTS_SETUP_CTA };
  if (canEdit) {
    await user.click(screen.getByRole('button', setup));
    expect(await screen.findByRole('dialog', { name: strings.EDIT_SETTINGS })).toBeVisible();
  } else {
    expect(screen.queryByRole('button', setup)).not.toBeInTheDocument();
  }
});

it('selects and exports only checked report sections with Console attribution', async () => {
  rs.stubGlobal(
    'ResizeObserver',
    class {
      observe = rs.fn();
      unobserve = rs.fn();
      disconnect = rs.fn();
    }
  );
  const report = buildAcceleratorReport({
    id: 3,
    projectId: 2,
    highlights: 'Keep this highlight',
    internalComment: 'Sensitive comment',
    projectIndicators: [buildReportIndicator({ name: 'Trees Planted' })],
  });
  mockGet('/build-version.txt');
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences');
  mockGet('/api/v1/projects/2', { project: { id: 2, organizationId: 14, name: 'Nursery' } });
  mockGet('/api/v1/accelerator/projects/2/reports', { reports: [report] });
  mockGet('/api/v1/accelerator/projects/2/reports/configs', {
    configs: [{ configId: 1, projectId: 2, reportingStartDate: '2026-01-01', reportingEndDate: '2026-12-31' }],
  });
  mockGet('/api/v1/accelerator/reports/3', { report });
  mockGet('/api/v1/funder/reports/projects/2', { reports: [] });

  const admin = buildAcceleratorAdmin();
  const { user, store } = renderWithProviders(
    <AcceleratorProjectContext.Provider
      value={{ crumbs: [], projectId: 2, project: { id: 2, organizationId: 14, name: 'Nursery' }, reload: rs.fn() }}
    >
      <ReportsSegmentedView />
    </AcceleratorProjectContext.Provider>,
    {
      currentUser: { user: admin },
      route: '/accelerator/projects/2/reports/3',
      path: '/accelerator/projects/:projectId/reports/:reportId',
    }
  );

  await screen.findByText('Keep this highlight');
  const editComments = { name: `${strings.EDIT}: ${strings.INTERNAL_COMMENTS}` };
  expect(screen.getByRole('button', editComments)).toBeEnabled();
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.SELECT_WHAT_TO_EXPORT }));
  expect(screen.queryByRole('button', editComments)).not.toBeInTheDocument();
  expect(screen.getByText('Sensitive comment')).toBeVisible();
  expect(screen.queryByRole('checkbox', { name: strings.INTERNAL_COMMENTS })).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: strings.STATUS })).toBeChecked();
  expect(screen.getByText(strings.NOT_SUBMITTED, { exact: true })).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'Trees Planted' })).toBeChecked();
  const context = {
    location: 'console',
    partner_status: 'non_partner',
    project_id: report.projectId,
    org_id: 14,
    user_role: 'Accelerator Admin',
    user_id: admin.id,
  };
  expect(track).toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_EXPORT_SELECTION_STARTED, context);
  await user.click(screen.getByRole('checkbox', { name: strings.HIGHLIGHTS }));
  rs.mocked(downloadZipFile).mockRejectedValueOnce(new Error('CSV download failed'));
  await user.click(screen.getByRole('button', { name: strings.EXPORT_CSV }));
  await waitFor(() => expect(store.getState().snackbar.snackbars.toast?.msg).toBe(strings.GENERIC_ERROR));
  expect(track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_DOWNLOADED, expect.anything());

  expect(screen.getByRole('checkbox', { name: strings.HIGHLIGHTS })).not.toBeChecked();
  await user.click(screen.getByRole('button', { name: strings.EXPORT_CSV }));
  await waitFor(() =>
    expect(track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.REPORT_DOWNLOADED,
      expect.objectContaining({
        ...context,
        export_type: 'selected',
        format: 'csv',
        sections_included: ['status', 'Progress'],
      })
    )
  );
  expect(screen.getByRole('checkbox', { name: strings.HIGHLIGHTS })).not.toBeChecked();
  expect(screen.queryByRole('button', editComments)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: strings.CANCEL }));
  expect(screen.queryByRole('checkbox', { name: strings.HIGHLIGHTS })).not.toBeInTheDocument();
  expect(screen.getByRole('button', editComments)).toBeEnabled();
});
