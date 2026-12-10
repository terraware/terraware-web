import { useCallback, useEffect, useMemo, useRef } from 'react';

import { ALL_PLANTING_SITES, type PlantingSiteId } from 'src/hooks/useStickyPlantingSiteId';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import {
  MIXPANEL_EVENTS,
  MONITORING_TYPE_LABELS,
  ObservationCalculationsEventContext,
  ObservationCalculationsTable,
  ObservationStateLabel,
} from 'src/mixpanelEvents';
import { useOrganization } from 'src/providers';
import { ObservationResultsPayload } from 'src/queries/generated/observations';
import { ObservationState } from 'src/types/Observations';

const OBSERVATION_STATE_LABELS: Record<ObservationState, ObservationStateLabel> = {
  Upcoming: 'Upcoming',
  InProgress: 'In Progress',
  Overdue: 'Overdue',
  Completed: 'Completed',
  Abandoned: 'Completed (Ended)',
};

const hasEnded = (results: ObservationResultsPayload) => results.state === 'Completed' || results.state === 'Abandoned';

/**
 * Whether an observation ended before every plot was observed. Undefined while it is still running,
 * when "partial" does not mean anything yet.
 */
const isPartial = (results: ObservationResultsPayload) =>
  hasEnded(results)
    ? results.strata.some((stratum) =>
        stratum.substrata.some((substratum) => substratum.monitoringPlots.some((plot) => plot.status !== 'Completed'))
      )
    : undefined;

/** Event properties for a calculations table that belongs to one biomass observation. */
export const useObservationCalculationsContext = (
  table: Extract<ObservationCalculationsTable, 'strata' | 'monitoring_plots'>,
  results: ObservationResultsPayload | undefined
): ObservationCalculationsEventContext | undefined => {
  const { selectedOrganization } = useOrganization();

  return useMemo(() => {
    const monitoringType = results && MONITORING_TYPE_LABELS[results.type];
    if (!results || monitoringType === 'Plant Monitoring' || monitoringType === undefined) {
      return undefined;
    }
    return {
      table,
      monitoring_type: monitoringType,
      org_id: selectedOrganization?.id,
      observation_id: results.observationId,
      observation_state: OBSERVATION_STATE_LABELS[results.state],
      is_partial: isPartial(results),
    };
  }, [results, selectedOrganization?.id, table]);
};

/** Event properties for the ad hoc plots table, which lists plots from many observations. */
export const useAdHocCalculationsContext = (
  plantingSiteId: PlantingSiteId | undefined
): ObservationCalculationsEventContext => {
  const { selectedOrganization } = useOrganization();

  return useMemo(
    () => ({
      table: 'ad_hoc_plots',
      monitoring_type: 'Ad Hoc',
      org_id: selectedOrganization?.id,
      planting_site_id: plantingSiteId === ALL_PLANTING_SITES ? undefined : plantingSiteId,
    }),
    [plantingSiteId, selectedOrganization?.id]
  );
};

/** Reports that a table of calculations was looked at, once per table the user opens. */
export const useTrackCalculationsViewed = (
  context: ObservationCalculationsEventContext | undefined,
  hasRows: boolean
) => {
  const trackEvent = useTrackEvent();
  const reported = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!context || !hasRows) {
      return;
    }
    const key = `${context.table}:${context.observation_id ?? context.planting_site_id ?? ALL_PLANTING_SITES}`;
    if (reported.current === key) {
      return;
    }
    reported.current = key;
    trackEvent(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED, context);
  }, [context, hasRows, trackEvent]);
};

/** Reports a downloaded file of calculations, once the download has succeeded. */
export const useTrackCalculationsExported = (context: ObservationCalculationsEventContext | undefined) => {
  const trackEvent = useTrackEvent();

  return useCallback(
    (rowCount: number) => {
      if (context) {
        trackEvent(MIXPANEL_EVENTS.OBSERVATION_TABLE_EXPORTED, { ...context, row_count: rowCount });
      }
    },
    [context, trackEvent]
  );
};
