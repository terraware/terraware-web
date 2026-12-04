import React from 'react';

import { rstest } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { useFeatureEnabled } from 'src/features';
import strings from 'src/strings';
import {
  buildPlantingSite,
  buildStratum,
  buildSubstratum,
  captureRequests,
  mockGet,
  renderWithProviders,
} from 'src/test-utils';

import PlantingProgressList from './PlantingProgressList';

rstest.mock('src/features', () => ({ useFeatureEnabled: rstest.fn() }));

it.each([false, true])('marks only the selected substratum complete (V2: %s)', async (flag) => {
  rstest.mocked(useFeatureEnabled).mockImplementation((name) => name === 'Editable Table V2' && flag);
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/tracking/sites', {
    sites: [
      buildPlantingSite({
        strata: [
          buildStratum({
            substrata: [
              buildSubstratum({ id: 21, name: 'East Basin', plantingCompleted: false }),
              buildSubstratum({ id: 22, name: 'West Basin', plantingCompleted: false }),
            ],
          }),
        ],
      }),
    ],
  });
  mockGet('/api/v1/tracking/sites/reportedPlants', {
    sites: [
      {
        id: 1,
        species: [],
        totalPlants: 20,
        strata: [
          {
            id: 1,
            species: [],
            totalPlants: 20,
            totalSpecies: 0,
            progressPercent: 0,
            substrata: [21, 22].map((id) => ({ id, species: [], totalPlants: 10, totalSpecies: 0 })),
          },
        ],
      },
    ],
  });
  const requests = captureRequests('put', '/api/v1/tracking/substrata/:id');

  const { user } = renderWithProviders(<PlantingProgressList />);
  await user.click(
    within(await screen.findByRole('columnheader', { name: new RegExp(strings.PLANTING_SITE) })).getByRole('button', {
      name: /^Column Actions/i,
    })
  );
  expect(screen.getByRole('menuitem', { name: `Filter by ${strings.PLANTING_SITE}` })).toBeEnabled();
  await user.keyboard('{Escape}');

  await user.click(within(await screen.findByRole('row', { name: /West Basin/ })).getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: strings.SET_PLANTING_COMPLETE }));

  await waitFor(() => expect(requests).toHaveLength(1));
  expect(new URL(requests[0].url).pathname).toBe('/api/v1/tracking/substrata/22');
  expect(await requests[0].json()).toEqual({ plantingCompleted: true });
});
