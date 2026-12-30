import { rstest } from '@rstest/core';
import { screen } from '@testing-library/react';

import type { BarChartProps } from 'src/components/common/Chart/BarChart';
import strings from 'src/strings';
import { captureRequests, renderWithProviders } from 'src/test-utils';

import SeedBankActivity from './SeedBankActivity';

const charts = rstest.hoisted(() => new Map<string, BarChartProps>());
rstest.mock('src/components/common/Chart/BarChart', () => ({
  default: (props: BarChartProps) => {
    charts.set(props.chartId, props);
    return null;
  },
}));

it('shows period totals and stacked monthly withdrawals for the selected scope', async () => {
  const noWithdrawals = { Nursery: 0, 'Out-planting': 0, 'Viability Testing': 0, Other: 0 };
  const requests = captureRequests('get', '/api/v1/seedbank/dashboard/activity', {
    months: [
      { month: '2025-01', accessionsCollected: 5, seedsWithdrawnByPurpose: { ...noWithdrawals, Nursery: 15 } },
      ...Array.from({ length: 11 }, (_, index) => ({
        month: `2025-${String(index + 2).padStart(2, '0')}`,
        accessionsCollected: 0,
        seedsWithdrawnByPurpose: noWithdrawals,
      })),
      {
        month: '2026-01',
        accessionsCollected: 7,
        seedsWithdrawnByPurpose: { ...noWithdrawals, Nursery: 5, Other: 80 },
      },
    ],
  });
  renderWithProviders(<SeedBankActivity scope={{ organizationId: 1, facilityId: 20, noProject: true }} />);

  expect(await screen.findByRole('heading', { name: strings.SEEDS_WITHDRAWN })).toBeVisible();
  expect(screen.getByText('January 2025 – January 2026')).toBeVisible();
  expect(screen.getByText('12').parentElement).toHaveTextContent('12 accessions');
  expect(screen.getByText('100').parentElement).toHaveTextContent('100 seeds');
  expect(Object.fromEntries(new URL(requests[0].url).searchParams)).toEqual({
    organizationId: '1',
    facilityId: '20',
    noProject: 'true',
  });
  const intermediateMonths = Array.from({ length: 11 }, () => null);
  expect(charts.get('seed-bank-accessions-collected')?.chartData?.datasets).toMatchObject([
    { values: [5, ...intermediateMonths, 7] },
  ]);
  const withdrawals = charts.get('seed-bank-seeds-withdrawn');
  expect(withdrawals?.chartData?.datasets).toMatchObject([
    { label: strings.NURSERY, values: [15, ...intermediateMonths, 5] },
    { label: strings.OTHER, values: [null, ...intermediateMonths, 80] },
  ]);
  expect(withdrawals?.customTooltipTitles?.at(-1)).toBe('January 2026: 85');
  expect(withdrawals?.customScales?.x).toMatchObject({ stacked: true });
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
