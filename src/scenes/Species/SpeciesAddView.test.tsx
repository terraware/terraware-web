import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';

import strings from 'src/strings';
import { buildOrganization, captureRequests, mockGet, renderWithProviders } from 'src/test-utils';

import SpeciesAddView from './SpeciesAddView';

beforeEach(() => {
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/species/lookup/names', { names: [] });
  mockGet('/api/v1/species/lookup/details', {});
});

const familyInput = () => document.querySelector<HTMLInputElement>('input#family, #family input')!;

describe('SpeciesAddView', () => {
  it('requires a scientific name before creating a species', async () => {
    const requests = captureRequests('post', '/api/v1/species', { id: 7 });
    const { user } = renderWithProviders(<SpeciesAddView reloadData={rs.fn()} />);

    expect(screen.getByRole('button', { name: strings.SAVE })).toBeDisabled();
    await user.type(familyInput(), 'Fabaceae');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    expect(await screen.findByText(strings.REQUIRED_FIELD)).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('creates a species in the selected organization', async () => {
    const requests = captureRequests('post', '/api/v1/species', { id: 7 });
    const reloadData = rs.fn();
    const { user } = renderWithProviders(<SpeciesAddView reloadData={reloadData} />, {
      organization: { selectedOrganization: buildOrganization({ id: 42 }) },
    });
    const scientificName = document.querySelector<HTMLInputElement>('input#scientificName, #scientificName input')!;
    await user.type(scientificName, 'Acacia koa');
    await user.type(familyInput(), 'Fabaceae');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toMatchObject({
      organizationId: 42,
      scientificName: 'Acacia koa',
      familyName: 'Fabaceae',
    });
    await waitFor(() => expect(reloadData).toHaveBeenCalledTimes(1));
  });
});
