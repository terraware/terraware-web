import { rs } from '@rstest/core';
import { act, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { API_PULL_INTERVAL } from 'src/constants';
import { ObservationResultsPayload } from 'src/queries/generated/observations';
import { renderWithProviders, server } from 'src/test-utils';

import useListObservationResults from './useListObservationResults';
import useGetOneObservationResults from './useOneObservationResults';

const buildObservation = (isAdHoc: boolean, pending: boolean, numTrees: number): ObservationResultsPayload => ({
  observationId: 7,
  plantingSiteId: 1,
  isAdHoc,
  pending: false,
  species: [],
  startDate: '2026-01-01',
  state: 'Completed',
  type: isAdHoc ? 'Biomass Measurements' : 'Baseline Survey',
  strata: isAdHoc ? [] : [{ areaHa: 1, name: 'East', pending, species: [], substrata: [], biomassStats: { numTrees } }],
  adHocPlot: isAdHoc
    ? {
        biomassStats: { numTrees },
        boundary: { type: 'Polygon', coordinates: [] },
        conditions: [],
        coordinates: [],
        isAdHoc: true,
        isPermanent: false,
        media: [],
        monitoringPlotId: 9,
        monitoringPlotName: 'Plot 9',
        monitoringPlotNumber: 9,
        overlappedByPlotIds: [],
        overlapsWithPlotIds: [],
        pending,
        photos: [],
        sizeMeters: 30,
        species: [],
        status: 'Completed',
      }
    : undefined,
});

const BaselineTreeCount = () => {
  const { data } = useGetOneObservationResults({ observationId: 7 });
  return <p>Trees: {data?.observation.strata[0]?.biomassStats?.numTrees}</p>;
};

const AdHocTreeCount = () => {
  const { data } = useListObservationResults({ organizationId: 1, isAdHoc: true });
  return <p>Trees: {data?.observations[0]?.adHocPlot?.biomassStats?.numTrees}</p>;
};

const advancePastPollInterval = () =>
  act(async () => {
    await rs.advanceTimersByTimeAsync(API_PULL_INTERVAL + 1000);
  });

describe('observation results polling', () => {
  beforeEach(() => {
    rs.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    });
  });

  afterEach(() => {
    rs.useRealTimers();
  });

  it.each([
    { view: 'baseline survey details', isAdHoc: false, Count: BaselineTreeCount, path: '7/results' },
    { view: 'the ad hoc observations list', isAdHoc: true, Count: AdHocTreeCount, path: 'results' },
  ])('refreshes the tree count for $view when only a nested result is pending', async ({ isAdHoc, Count, path }) => {
    let requestCount = 0;
    server.use(
      http.get(`/api/v1/tracking/observations/${path}`, () => {
        const pending = requestCount++ === 0;
        const observation = buildObservation(isAdHoc, pending, pending ? 42 : 43);
        return HttpResponse.json(
          isAdHoc ? { status: 'ok', observations: [observation] } : { status: 'ok', observation }
        );
      })
    );

    renderWithProviders(<Count />);

    expect(await screen.findByText('Trees: 42')).toBeInTheDocument();

    await advancePastPollInterval();
    expect(await screen.findByText('Trees: 43')).toBeInTheDocument();

    await advancePastPollInterval();
    expect(requestCount).toBe(2);
  });
});
