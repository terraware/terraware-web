import React from 'react';

import { getStrings } from '@terraware/web-components';
import { screen, waitFor, within } from '@testing-library/react';

import AcceleratorReportTargetsTable from 'src/components/AcceleratorReports/AcceleratorReportTargetsTable';
import ReportsSettings from 'src/scenes/AcceleratorRouter/AcceleratorProjects/Reports/ReportsSettings';
import MatrixView from 'src/scenes/AcceleratorRouter/MatrixView';
import strings from 'src/strings';
import { buildUser, mockGet, mockPost, renderWithProviders } from 'src/test-utils';

it.each(['targets', 'settings', 'matrix'] as const)(
  'preserves toolbar placement and presentation: %s',
  async (scene) => {
    const userProfile = buildUser({ globalRoles: ['Super-Admin'] });
    mockGet('/api/v1/users/me', { user: userProfile });
    mockGet('/api/v1/users/me/preferences', { preferences: {} });
    const path = '/api/v1/accelerator/projects/1/reports';
    mockGet(`${path}/years`, { years: { startYear: 2025, endYear: 2025 } });
    mockGet(`${path}/configs`, { configs: [] });
    mockGet('/api/v1/projects/1', { project: { id: 1, organizationId: 1 } });
    for (const kind of ['project', 'common', 'autoCalculated']) {
      mockGet(`/api/v1/indicators/projects/1/${kind}`, { indicators: [] });
      mockGet(`${path}/${kind}IndicatorTargets`, { targets: [] });
    }
    mockGet('/api/v1/users/me/savedTableViews', { views: [] });
    mockGet('/api/v1/document-producer/variables', { variables: [] });
    mockPost('/api/v1/search', { results: [] });
    const { user } = renderWithProviders(
      scene === 'matrix' ? (
        <MatrixView />
      ) : scene === 'targets' ? (
        <AcceleratorReportTargetsTable />
      ) : (
        <ReportsSettings />
      ),
      {
        route: '/accelerator/projects/1/reports',
        path: '/accelerator/projects/:projectId/reports',
        currentUser: { user: userProfile },
      }
    );
    const table = await screen.findByRole('table');
    const toolbar = within(table.closest('.MuiPaper-root')! as HTMLElement);
    const matrix = scene === 'matrix';
    expect(toolbar.queryAllByRole('textbox')).toHaveLength(matrix ? 1 : 0);
    if (!matrix) {
      expect(toolbar.queryByRole('button', { name: /filters|density|full screen/i })).not.toBeInTheDocument();
      expect(
        toolbar.queryByRole('button', { name: new RegExp(getStrings().TABLE_COLUMN_ACTIONS) })
      ).not.toBeInTheDocument();
      return;
    }
    expect(table).toHaveStyle({ tableLayout: 'fixed' });
    const labels = getStrings();
    const buttons = [
      labels.TABLE_TOGGLE_FILTERS,
      strings.MANAGE_COLUMNS,
      labels.TABLE_TOGGLE_DENSITY,
      labels.TABLE_TOGGLE_FULLSCREEN,
    ];
    expect(
      screen
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'))
        .filter((label) => buttons.includes(label!))
    ).toEqual(buttons);
    const manage = document.getElementById('manageColumns')!;
    const controls = manage.parentElement!;
    expect(controls.querySelectorAll('button')).toHaveLength(4);
    expect(within(controls).getByRole('button', { name: labels.TABLE_TOGGLE_FILTERS })).toBeInTheDocument();
    const currentView = screen.getByRole('combobox', { name: strings.CURRENT_VIEW });
    expect(controls).not.toContainElement(currentView);
    expect(currentView.closest('.MuiFormControl-root')!.parentElement!.parentElement).not.toContainElement(manage);
    await user.click(
      screen.getAllByRole('button', {
        name: `${labels.TABLE_COLUMN_ACTIONS}: ${strings.DEAL_NAME}`,
      })[0]
    );
    await waitFor(() => expect(screen.getAllByRole('menuitem').length).toBeGreaterThan(0));
    expect(
      screen.queryByRole('menuitem', {
        name: labels.TABLE_SHOW_ALL_COLUMNS,
      })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', {
        name: labels.TABLE_SORT_ASCENDING.replace('{column}', strings.DEAL_NAME),
      })
    ).toBeVisible();
  }
);
