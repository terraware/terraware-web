import React from 'react';

import { rstest } from '@rstest/core';
import { screen, within } from '@testing-library/react';

import { useFeatureEnabled } from 'src/features';
import strings from 'src/strings';
import {
  buildFacility,
  buildOrganization,
  buildSpecies,
  buildUser,
  mockGet,
  mockPost,
  renderWithProviders,
} from 'src/test-utils';

import InventorySeedlingsTable from './InventorySeedlingsTable';

rstest.mock('src/features', () => ({ useFeatureEnabled: rstest.fn() }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rstest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  mockGet('/api/v1/species', { species: [buildSpecies({ id: 11, scientificName: 'Acacia koa' })] });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockPost('/api/v1/search', {
    results: [
      {
        id: '1',
        batchNumber: 'B-001',
        species_id: '11',
        'readyQuantity(raw)': '4',
        'activeGrowthQuantity(raw)': '0',
        'hardeningOffQuantity(raw)': '0',
        'germinatingQuantity(raw)': '0',
      },
    ],
  });
});

afterEach(() => rstest.restoreAllMocks());

it.each([false, true])('offers Filter by in the seedling batch column menu (V2: %s)', async (flag) => {
  rstest.mocked(useFeatureEnabled).mockImplementation((name) => name === 'Editable Table V2' && flag);
  const { user } = renderWithProviders(
    <InventorySeedlingsTable
      facilityId={101}
      origin='Nursery'
      columns={[{ key: 'batchNumber', name: strings.SEEDLING_BATCH, type: 'string' }]}
      openBatchNumber={null}
      onUpdateOpenBatch={() => undefined}
      isSelectionBulkWithdrawable={() => true}
    />,
    {
      organization: {
        selectedOrganization: buildOrganization({ id: 7, facilities: [buildFacility({ id: 101 })] }),
      },
    }
  );
  expect(await screen.findByRole('link', { name: 'B-001' })).toBeVisible();
  const header = screen.getByRole('columnheader', { name: new RegExp(strings.SEEDLING_BATCH) });

  await user.click(within(header).getByRole('button', { name: /^Column Actions/i }));

  expect(screen.getByRole('menuitem', { name: `Filter by ${strings.SEEDLING_BATCH}` })).toBeEnabled();
});
