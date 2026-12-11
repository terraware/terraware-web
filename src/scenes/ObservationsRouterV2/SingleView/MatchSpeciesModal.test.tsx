import React from 'react';

import { rstest } from '@rstest/core';
import { screen } from '@testing-library/react';

import strings from 'src/strings';
import { mockPost, renderWithProviders } from 'src/test-utils';

import MatchSpeciesModal from './MatchSpeciesModal';

beforeEach(() => {
  mockPost('/api/v1/search', {
    results: [
      { id: '50', scientificName: 'Acacia koa' },
      { id: '51', scientificName: 'Kokia drynarioides' },
    ],
  });
});

describe('MatchSpeciesModal', () => {
  it('saves the selected match alongside any unmatched names', async () => {
    const onSave = rstest.fn();
    const { user } = renderWithProviders(
      <MatchSpeciesModal onClose={rstest.fn()} onSave={onSave} unrecognizedSpecies={['Koa tree', 'Unknown shrub']} />
    );

    expect(screen.getByText('Koa tree')).toBeInTheDocument();
    expect(screen.getByText('Unknown shrub')).toBeInTheDocument();
    await user.click(document.querySelector('#speciesSelector0') as Element);
    await user.click(await screen.findByText('Acacia koa'));
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    expect(onSave).toHaveBeenCalledWith(
      expect.arrayContaining([{ otherSpeciesName: 'Koa tree', speciesId: 50 }, { otherSpeciesName: 'Unknown shrub' }])
    );
  });

  it('closes without saving when cancelled', async () => {
    const onClose = rstest.fn();
    const onSave = rstest.fn();
    const { user } = renderWithProviders(
      <MatchSpeciesModal onClose={onClose} onSave={onSave} unrecognizedSpecies={['Koa tree']} />
    );

    await user.click(screen.getByRole('button', { name: strings.CANCEL }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });
});
