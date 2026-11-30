import React from 'react';

import { rs } from '@rstest/core';
import { screen } from '@testing-library/react';

import { useFeatureEnabled } from 'src/features';
import strings from 'src/strings';
import { buildOrganization, mockGet, renderWithProviders } from 'src/test-utils';
import { Project } from 'src/types/Project';

import AcceleratorReportsRouter from '.';

rs.mock('src/features', () => ({ useFeatureEnabled: rs.fn() }));

const organization = buildOrganization({ role: 'Admin' });
const project: Project = {
  id: 7,
  organizationId: organization.id,
  name: 'Nursery',
  phase: 'Phase 3 - Implement and Monitor',
};
const reportsPath = `/api/v1/accelerator/projects/${project.id}/reports`;

const renderReports = (route = '/reports') =>
  renderWithProviders(<AcceleratorReportsRouter />, {
    route,
    path: '/reports/*',
    organization: { selectedOrganization: organization },
    participant: { allAcceleratorProjects: [project], currentAcceleratorProject: project },
  });

beforeEach(() => {
  mockGet('/build-version.txt');
  mockGet(reportsPath, { reports: [] });
});

it('keeps Indicators unavailable even from a direct link when the flag is off', () => {
  rs.mocked(useFeatureEnabled).mockReturnValue(false);

  renderReports('/reports/indicators');

  expect(screen.getByRole('tab', { name: strings.TARGETS })).toBeVisible();
  expect(screen.queryByRole('tab', { name: strings.INDICATORS })).not.toBeInTheDocument();
});

it('shows read-only indicator settings without TF Owner / Reviewer when the flag is on', async () => {
  rs.mocked(useFeatureEnabled).mockImplementation((feature) => feature === 'Non-Partner Reports');
  const indicatorsPath = `/api/v1/indicators/projects/${project.id}`;
  mockGet(`${indicatorsPath}/common`, { indicators: [] });
  mockGet(`${indicatorsPath}/autoCalculated`, { indicators: [] });
  const name = 'Seedlings Distributed';
  mockGet(`${indicatorsPath}/project`, {
    indicators: [{ id: 1, name, active: true, category: 'Climate', isPublishable: true, tfOwner: 'Internal Reviewer' }],
  });

  const { user } = renderReports();
  await user.click(screen.getByRole('tab', { name: strings.INDICATORS }));

  expect(await screen.findByText(name)).toBeVisible();
  expect(screen.getByRole('heading', { name: strings.SETTINGS })).toBeVisible();
  expect(screen.getByRole('heading', { name: strings.INDICATORS })).toBeVisible();
  expect(screen.getByText(strings.PUBLISH_TO_FUNDER_PORTAL)).toBeVisible();
  expect(screen.queryByText(strings.TF_OWNER_REVIEWER)).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.ADD_INDICATOR })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.EDIT_SETTINGS })).not.toBeInTheDocument();
});
