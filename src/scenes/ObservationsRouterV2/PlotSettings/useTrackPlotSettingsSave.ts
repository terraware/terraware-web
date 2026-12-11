import { useCallback } from 'react';

import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS, MixpanelEventPropertyMap } from 'src/mixpanelEvents';
import { api as observationsApi } from 'src/queries/generated/observations';
import { PlotSelectionSettingPayload, PlotSettingsResponsePayload } from 'src/queries/generated/plotSettings';
import { useAppDispatch } from 'src/redux/store';
import { ALL_OBSERVATION_TYPES } from 'src/types/Observations';

const monitoringSettings = (settings: PlotSettingsResponsePayload) =>
  new Map(
    settings.strata.map(({ settings: strataSettings, stratumId }) => [
      stratumId,
      strataSettings.find(({ observationType }) => observationType === 'Monitoring'),
    ])
  );

const plotCount = (setting?: PlotSelectionSettingPayload) =>
  (setting?.numPermanentPlots ?? 0) + (setting?.numTemporaryPlots ?? 0);

const monitoringSettingsChanged = (before?: PlotSelectionSettingPayload, after?: PlotSelectionSettingPayload) =>
  before?.mode !== after?.mode ||
  before?.plotPrecisionLevel !== after?.plotPrecisionLevel ||
  before?.numPermanentPlots !== after?.numPermanentPlots ||
  before?.numTemporaryPlots !== after?.numTemporaryPlots;

const plotMode = ({ mode }: PlotSelectionSettingPayload) => (mode === 'Precision Level' ? 'Preset' : mode);
const precisionLevel = ({ mode, plotPrecisionLevel }: PlotSelectionSettingPayload) =>
  mode === 'Precision Level' ? (plotPrecisionLevel ?? null) : null;

type UpdateProperties = MixpanelEventPropertyMap[MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED];
type SaveContext = Pick<UpdateProperties, 'levels_previewed'> &
  (
    | { scope: 'site'; source: 'editor' }
    | ({ scope: 'strata'; stratumIds: number[] } & (
        | { source: 'editor' }
        | Pick<Extract<UpdateProperties, { source: 'recommendation' }>, 'source' | 'direction' | 'observation_id'>
      ))
  );

const useTrackPlotSettingsSave = (siteId: number) => {
  const trackEvent = useTrackEvent();
  const dispatch = useAppDispatch();

  const trackSaved = useCallback(
    (before: PlotSettingsResponsePayload, after: PlotSettingsResponsePayload, context: SaveContext) => {
      const previous = monitoringSettings(before);
      const updated = monitoringSettings(after);
      const stratumIds = new Set([...previous.keys(), ...updated.keys()]);
      const saved = [...updated.values()];
      const args = { plantingSiteId: siteId, observationType: ALL_OBSERVATION_TYPES };
      const request = dispatch(observationsApi.endpoints.listObservations.initiate(args, { forceRefetch: true }));
      void request
        .finally(() => request.unsubscribe())
        .then(({ data }) => {
          if (!data) {
            return;
          }
          const properties = {
            planting_site_id: siteId,
            previous_default_precision_level: before.defaultPlotPrecisionLevel,
            default_precision_level: after.defaultPlotPrecisionLevel,
            strata_changed: [...stratumIds].filter((id) => monitoringSettingsChanged(previous.get(id), updated.get(id)))
              .length,
            custom_strata: saved.filter((setting) => setting?.mode === 'Custom').length,
            direct_strata: saved.filter((setting) => setting?.mode === 'Direct').length,
            plots_before: [...previous.values()].reduce((sum, setting) => sum + plotCount(setting), 0),
            plots_after: saved.reduce((sum, setting) => sum + plotCount(setting), 0),
            observation_in_progress: data.observations.some(({ state }) => state === 'InProgress'),
          };
          if (context.scope === 'site') {
            trackEvent(MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED, { ...properties, ...context });
            return;
          }
          const { stratumIds: editedIds, ...stratumContext } = context;
          const beforeEdits = editedIds.map((id) => previous.get(id));
          const afterEdits = editedIds.map((id) => updated.get(id));
          if (
            !beforeEdits.every((setting) => setting !== undefined) ||
            !afterEdits.every((setting) => setting !== undefined)
          ) {
            return;
          }
          trackEvent(MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED, {
            ...properties,
            ...stratumContext,
            stratum_ids: editedIds,
            stratum_previous_modes: beforeEdits.map(plotMode),
            stratum_modes: afterEdits.map(plotMode),
            stratum_previous_precision_levels: beforeEdits.map(precisionLevel),
            stratum_precision_levels: afterEdits.map(precisionLevel),
            stratum_plots_before: beforeEdits.map(plotCount),
            stratum_plots_after: afterEdits.map(plotCount),
          });
        });
    },
    [dispatch, siteId, trackEvent]
  );

  const trackSaveFailed = useCallback(
    (error: { status: unknown } | { message?: string }) => {
      trackEvent(MIXPANEL_EVENTS.SAVE_FAILED, { entity_type: 'plot_settings' });
      if ('status' in error && error.status === 400) {
        trackEvent(MIXPANEL_EVENTS.FORM_VALIDATION_FAILED, { form_name: 'plot_settings', error_count: 1 });
      }
    },
    [trackEvent]
  );

  return { trackSaved, trackSaveFailed };
};

export default useTrackPlotSettingsSave;
