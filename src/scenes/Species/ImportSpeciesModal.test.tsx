import React from 'react';

import { rs } from '@rstest/core';
import { screen } from '@testing-library/react';

import strings from 'src/strings';
import { buildOrganization, captureRequests, mockError, renderWithProviders } from 'src/test-utils';

import ImportSpeciesModal from './ImportSpeciesModal';

const UPLOAD_URL = '/api/v1/species/uploads';

const chooseFile = async (rendered: ReturnType<typeof renderWithProviders>, name = 'species.csv') => {
  const input = rendered.container.querySelector('input[type="file"]') as HTMLInputElement;
  await rendered.user.upload(input, new File(['scientificName\nAcacia koa'], name, { type: 'text/csv' }));
};

describe('ImportSpeciesModal', () => {
  it('uploads the selected file for the selected organization', async () => {
    const requests = captureRequests('post', UPLOAD_URL, { id: 17 });
    const onClose = rs.fn();
    const rendered = renderWithProviders(<ImportSpeciesModal open onClose={onClose} />, {
      organization: { selectedOrganization: buildOrganization({ id: 42 }) },
    });
    await chooseFile(rendered);
    expect(screen.getByText('species.csv')).toBeInTheDocument();
    await rendered.user.click(screen.getByRole('button', { name: strings.IMPORT }));

    expect(await screen.findByText(strings.IMPORTING_SPECIES)).toBeInTheDocument();
    expect(requests).toHaveLength(1);
    expect(new URL(requests[0].url).searchParams.get('organizationId')).toBe('42');

    await rendered.user.click(screen.getByRole('button'));
    expect(onClose).toHaveBeenCalledWith(false);
  });

  it('shows an upload failure and lets the user choose another file', async () => {
    mockError('post', UPLOAD_URL);
    const onClose = rs.fn();
    const rendered = renderWithProviders(<ImportSpeciesModal open onClose={onClose} />);
    await chooseFile(rendered);
    await rendered.user.click(screen.getByRole('button', { name: strings.IMPORT }));

    expect(await screen.findByText(strings.DATA_IMPORT_FAILED)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await rendered.user.click(screen.getByRole('button', { name: strings.TRY_AGAIN }));
    expect(screen.getByText(strings.IMPORT_SPECIES_LIST)).toBeInTheDocument();
    expect(screen.queryByText('species.csv')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.IMPORT })).not.toBeInTheDocument();
  });
});
