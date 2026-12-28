import { screen, waitFor, within } from '@testing-library/react';

import strings from 'src/strings';
import { captureRequests, renderWithProviders } from 'src/test-utils';

import SeedBankViability from './SeedBankViability';

const path = '/api/v1/seedbank/dashboard/viability';

it('shows scoped viability and the tested counts for the ranked species', async () => {
  const requests = captureRequests('get', path, {
    status: 'ok',
    hasData: true,
    averageRecentViability: 61,
    testedAccessions: 8,
    lowestSpecies: [
      {
        speciesId: 11,
        commonName: 'Koa',
        scientificName: 'Acacia koa',
        averageRecentViability: 0,
        testedAccessions: 1,
      },
    ],
    highestSpecies: [
      { speciesId: 12, scientificName: 'Metrosideros polymorpha', averageRecentViability: 99, testedAccessions: 3 },
    ],
  });
  renderWithProviders(<SeedBankViability scope={{ organizationId: 1, facilityId: 20, noProject: true }} />);

  expect(await screen.findByRole('heading', { name: strings.VIABILITY })).toBeVisible();
  expect(screen.getByText(strings.STORED_ACCESSIONS_VIABILITY_NOTE)).toBeVisible();
  expect(screen.getByText('61%')).toBeVisible();
  expect(screen.getByText('Across 8 tested accessions')).toBeVisible();
  const [lowest, highest] = screen.getAllByRole('list');
  expect(within(lowest).getByText('Koa')).toBeVisible();
  expect(within(lowest).getByText('Acacia koa')).toBeVisible();
  expect(within(lowest).getByText('0%')).toBeVisible();
  expect(within(lowest).getByText('1 tested accession')).toBeVisible();
  expect(within(highest).getByText('Metrosideros polymorpha')).toBeVisible();
  expect(within(highest).getByText('99%')).toBeVisible();
  expect(within(highest).getByText('3 tested accessions')).toBeVisible();
  expect(Object.fromEntries(new URL(requests[0].url).searchParams)).toEqual({
    organizationId: '1',
    facilityId: '20',
    noProject: 'true',
  });
});

it('removes the card when the selected scope has no applicable data', async () => {
  const requests = captureRequests('get', path, {
    status: 'ok',
    hasData: false,
    testedAccessions: 0,
    lowestSpecies: [],
    highestSpecies: [],
  });
  const { container } = renderWithProviders(<SeedBankViability scope={{ organizationId: 1, projectId: 2 }} />);

  await waitFor(() => expect(requests).toHaveLength(1));
  expect(container).toBeEmptyDOMElement();
});
