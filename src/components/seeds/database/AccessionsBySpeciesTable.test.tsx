import React from 'react';

import { rs } from '@rstest/core';
import { getStrings } from '@terraware/web-components';
import { screen } from '@testing-library/react';

import { useFeatureEnabled } from 'src/features';
import strings from 'src/strings';
import { buildOrganization, buildUser, mockGet, renderWithProviders } from 'src/test-utils';
import { SearchResponseElementWithId } from 'src/types/Search';

import AccessionsBySpeciesTable from './AccessionsBySpeciesTable';

const ORG_ID = 1;

rs.mock('src/features', () => ({ useFeatureEnabled: rs.fn() }));

const buildRow = (overrides: Partial<Record<string, unknown>> = {}): SearchResponseElementWithId => {
  const row = {
    id: '1',
    accessionNumber: 'ACC-001',
    speciesName: 'Acacia koa',
    species_id: 10,
    state: 'In Storage',
    'estimatedCount(raw)': '100',
    'remainingQuantity(raw)': '100',
    ...overrides,
  };
  // The search API localizes `state`; `state(raw)` carries the enum value. They match in English.
  return { 'state(raw)': row.state, ...row } as unknown as SearchResponseElementWithId;
};

const renderTable = (searchResults: SearchResponseElementWithId[], role: 'Owner' | 'Contributor' = 'Owner') => {
  // The by-species table pulls the project list on mount; keep the request handled.
  mockGet('/api/v1/projects', { projects: [] });
  return renderWithProviders(<AccessionsBySpeciesTable searchResults={searchResults} />, {
    organization: { selectedOrganization: buildOrganization({ id: ORG_ID, role }) },
  });
};

beforeEach(() => {
  rs.mocked(useFeatureEnabled).mockReturnValue(false);
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
});

describe('AccessionsBySpeciesTable bulk withdrawal', () => {
  it('shows no selection for a contributor', () => {
    // Contributors cannot edit accessions, so the withdrawal entry point must stay hidden.
    renderTable([buildRow({ id: '1', species_id: 10, speciesName: 'Acacia koa' })], 'Contributor');

    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: strings.WITHDRAW })).not.toBeInTheDocument();
  });

  it('enables withdrawal when exactly one species row is selected', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', species_id: 10, speciesName: 'Acacia koa' }),
      buildRow({ id: '2', species_id: 20, speciesName: 'Metrosideros polymorpha' }),
    ]);

    const rowCheckboxes = screen.getAllByRole('checkbox', { name: 'Toggle select row' });
    await user.click(rowCheckboxes[0]);

    expect(
      screen.getByText(strings.formatString(strings.BULK_WITHDRAW_SPECIES_BANNER, 'Acacia koa').toString())
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeEnabled();
  });

  it.each([false, true])('blocks withdrawal when two species rows are selected (V2: %s)', async (flag) => {
    rs.mocked(useFeatureEnabled).mockImplementation((name) => name === 'Editable Table V2' && flag);
    const { user } = renderTable([
      buildRow({ id: '1', species_id: 10, speciesName: 'Acacia koa' }),
      buildRow({ id: '2', species_id: 20, speciesName: 'Metrosideros polymorpha' }),
    ]);

    await user.click(
      screen.getByRole('checkbox', { name: flag ? getStrings().TABLE_SELECT_ALL_ROWS : 'Toggle select all' })
    );

    expect(screen.getByRole('button', { name: strings.WITHDRAW })).toBeDisabled();
    expect(
      screen.queryByText(strings.formatString(strings.BULK_WITHDRAW_SPECIES_BANNER, 'Acacia koa').toString())
    ).not.toBeInTheDocument();
  });

  it('disables the checkbox for a species whose accessions are all awaiting check-in', () => {
    renderTable([buildRow({ id: '1', species_id: 10, speciesName: 'Acacia koa', state: 'Awaiting Check-In' })]);

    // The species has no withdrawable (checked-in) accessions, so its row can't be selected.
    expect(screen.getByRole('checkbox', { name: 'Toggle select row' })).toBeDisabled();
  });

  it('disables the checkbox for a checked-in species whose accessions have no quantity', () => {
    renderTable([
      buildRow({
        id: '1',
        species_id: 10,
        speciesName: 'Acacia koa',
        state: 'In Storage',
        'remainingQuantity(raw)': undefined,
      }),
    ]);

    expect(screen.getByRole('checkbox', { name: 'Toggle select row' })).toBeDisabled();
  });

  it('disables the checkbox for a species backed only by a zero-balance accession', () => {
    renderTable([
      buildRow({
        id: '1',
        species_id: 10,
        speciesName: 'Acacia koa',
        state: 'In Storage',
        'remainingQuantity(raw)': '0',
      }),
    ]);

    expect(screen.getByRole('checkbox', { name: 'Toggle select row' })).toBeDisabled();
  });

  it('disables other species rows once one species row is selected', async () => {
    const { user } = renderTable([
      buildRow({ id: '1', species_id: 10, speciesName: 'Acacia koa' }),
      buildRow({ id: '2', species_id: 20, speciesName: 'Metrosideros polymorpha' }),
    ]);

    const rowCheckboxes = screen.getAllByRole('checkbox', { name: 'Toggle select row' });
    await user.click(rowCheckboxes[0]);

    const after = screen.getAllByRole('checkbox', { name: 'Toggle select row' });
    // Only one species can be withdrawn at a time, so the other species row is disabled.
    expect(after[1]).toBeDisabled();
  });
});

describe('AccessionsBySpeciesTable used-up species', () => {
  const rows = () => [
    buildRow({ id: '1', species_id: 10, speciesName: 'Acacia koa' }),
    buildRow({ id: '2', species_id: 20, speciesName: 'Metrosideros polymorpha', state: 'Used Up' }),
  ];

  it('hides species whose accessions are all used up by default', () => {
    renderTable(rows());

    expect(screen.getByText('Acacia koa')).toBeInTheDocument();
    expect(screen.queryByText('Metrosideros polymorpha')).not.toBeInTheDocument();
  });

  it('shows used-up species when the used-up preset view is chosen', async () => {
    const { user } = renderTable(rows());
    expect(screen.queryByText('Metrosideros polymorpha')).not.toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: new RegExp(strings.CURRENT_VIEW) }));
    await user.click(await screen.findByRole('option', { name: strings.INCLUDE_SPECIES_WITH_ALL_ACCESSIONS_USED_UP }));

    expect(await screen.findByText('Metrosideros polymorpha')).toBeInTheDocument();
  });

  it('has no toolbar filter button', () => {
    const { container } = renderTable(rows());

    expect(container.querySelector('#filterAccessionsBySpecies')).toBeNull();
  });
});
