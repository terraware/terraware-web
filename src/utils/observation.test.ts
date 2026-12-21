import {
  ObservationMonitoringPlotResultsPayload,
  ObservationStratumResultsPayload,
} from 'src/queries/generated/observations';

import { getBiomassStratumPlotsObserved } from './observation';

const plot = (
  status: ObservationMonitoringPlotResultsPayload['status'],
  completedTime?: string
): ObservationMonitoringPlotResultsPayload => (({
  status,
  completedTime
}) as ObservationMonitoringPlotResultsPayload);

const stratum = (
  plotsBySubstratum: ObservationMonitoringPlotResultsPayload[][],
  numPlotsObserved?: number
): ObservationStratumResultsPayload =>
  (({
    biomassStats: { numPlotsObserved },
    substrata: plotsBySubstratum.map((monitoringPlots) => ({ monitoringPlots }))
  }) as ObservationStratumResultsPayload);

describe('getBiomassStratumPlotsObserved', () => {
  it('counts completed plots across substrata instead of using stale aggregate statistics', () => {
    const results = stratum(
      [
        [plot('Completed', '2026-12-16T10:00:00Z'), plot('Claimed')],
        [plot('Completed', '2026-12-16T10:01:00Z'), plot('Completed'), plot('Not Observed', '2026-12-16T10:02:00Z')],
      ],
      0
    );

    expect(getBiomassStratumPlotsObserved(results)).toBe(2);
  });

  it('returns zero when plots exist but none have been observed', () => {
    expect(getBiomassStratumPlotsObserved(stratum([[plot('Unclaimed'), plot('Completed')]], 3))).toBe(0);
  });

  it('uses aggregate statistics when no plot records exist', () => {
    expect(getBiomassStratumPlotsObserved(stratum([[], []], 3))).toBe(3);
    expect(getBiomassStratumPlotsObserved(stratum([], 0))).toBe(0);
    expect(getBiomassStratumPlotsObserved(stratum([]))).toBeUndefined();
  });
});
