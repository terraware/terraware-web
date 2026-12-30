import { rstest } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';

import type { BarChartProps } from 'src/components/common/Chart/BarChart';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { api as accessionsApi } from 'src/queries/generated/accessionsV2';
import strings from 'src/strings';
import { captureRequests, mockGet, mockPost, renderWithProviders, server } from 'src/test-utils';

import SpeciesInventory from './SpeciesInventory';

const charts = rstest.hoisted(() => [] as BarChartProps[]);
const track = rstest.hoisted(() => rstest.fn());
rstest.mock('react-mixpanel-browser', () => ({ useMixpanel: () => ({ track }) }));
rstest.mock('src/components/common/Chart/BarChart', () => ({
  default: (props: BarChartProps) => {
    charts.push(props);
    return null;
  },
}));

const endpoint = '/api/v1/seedbank/dashboard/speciesInventory';
const scope = { organizationId: 1, facilityId: 20, noProject: true };
const koa = {
  speciesId: 42,
  commonName: 'Koa',
  scientificName: 'Acacia koa',
  activeAccessions: 3,
  seedsRemaining: 90,
  seedsRemainingByAge: { Under1Year: 50, Years3To5: 30, Unknown: 10 },
};

it('loads the most or fewest species in scope and links to the filtered accession lists', async () => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get(`*${endpoint}`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      const species =
        params.get('order') === 'most'
          ? [koa]
          : [{ ...koa, speciesId: 43, commonName: undefined, scientificName: 'Acacia confusa' }];
      return HttpResponse.json({ status: 'ok', totalSpecies: 8, species });
    })
  );
  const { user } = renderWithProviders(<SpeciesInventory scope={scope} />);
  const koaLink = await screen.findByRole('link', { name: /Koa.*Acacia koa/i });
  expect(koaLink).toHaveAttribute(
    'href',
    '/accessions?organizationId=1&tab=byAccession&speciesId=42&activeOnly=true&facilityId=20&noProject=true'
  );
  expect(screen.getByText('3 active accessions')).toBeVisible();
  expect(screen.getByRole('link', { name: strings.SEE_ALL_SPECIES })).toHaveAttribute(
    'href',
    '/accessions?organizationId=1&tab=bySpecies&dashboard=true&facilityId=20&noProject=true'
  );
  expect(screen.getByText('Top 5 of 8 species by seeds remaining')).toBeVisible();
  expect(screen.getByText(strings.UNDER_ONE_YEAR)).toBeVisible();
  expect(charts.at(-1)).toMatchObject({
    indexAxis: 'y',
    chartData: {
      labels: ['Acacia koa'],
      datasets: [{ values: [50] }, { values: [null] }, { values: [30] }, { values: [null] }, { values: [10] }],
    },
  });
  await user.click(screen.getByRole('button', { name: strings.FEWEST }));
  expect(await screen.findByRole('link', { name: 'Acacia confusa' })).toBeVisible();
  expect(screen.getByRole('button', { name: strings.FEWEST })).toHaveAttribute('aria-pressed', 'true');
  expect(requests.map((params) => Object.fromEntries(params))).toEqual(
    ['most', 'fewest'].map((order) => ({ organizationId: '1', facilityId: '20', noProject: 'true', order, limit: '5' }))
  );
  await user.click(screen.getByRole('link', { name: 'Acacia confusa' }));
  expect(track).toHaveBeenCalledWith(
    MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED,
    expect.objectContaining({ section: 'inventory_by_species_and_age', target: 'accession_list' })
  );
});

it.each([0, 1])('does not show the ranking toggle with %i species', async (totalSpecies) => {
  mockGet(endpoint, { totalSpecies, species: totalSpecies ? [koa] : [] });
  renderWithProviders(<SpeciesInventory scope={scope} />);
  expect(await screen.findByText(`Seeds remaining for ${totalSpecies} species`)).toBeVisible();
  expect(screen.queryByRole('button', { name: strings.MOST })).not.toBeInTheDocument();
  if (!totalSpecies) {
    expect(screen.getByText(strings.NO_DATA_YET)).toBeVisible();
  }
});

it('refreshes remaining seeds after a withdrawal', async () => {
  const requests = captureRequests('get', endpoint, { totalSpecies: 1, species: [koa] });
  mockPost('/api/v2/seedbank/accessions/1/withdrawals', { status: 'ok' });
  const { store } = renderWithProviders(<SpeciesInventory scope={scope} />);
  await screen.findByRole('link', { name: /Acacia koa/ });

  await store
    .dispatch(
      accessionsApi.endpoints.createWithdrawal.initiate({
        accessionId: 1,
        createWithdrawalRequestPayload: { purpose: 'Nursery', withdrawnQuantity: { quantity: 2, units: 'Seeds' } },
      })
    )
    .unwrap();
  await waitFor(() => expect(requests).toHaveLength(2));
});
