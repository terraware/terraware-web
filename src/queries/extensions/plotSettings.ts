import { api } from '../generated/plotSettings';
import { QueryTagTypes } from '../tags';

const plotSettingsTags = (id: number) => [
  { type: QueryTagTypes.PlotSelectionParams, id },
  { type: QueryTagTypes.PlantingSites, id },
];

const recommendationTags = (id: number, observationId: number) => [
  ...plotSettingsTags(id),
  { type: QueryTagTypes.Observation, id: observationId },
];

api.enhanceEndpoints({
  endpoints: {
    getPlotSettings: {
      providesTags: (_result, _error, siteId) => [{ type: QueryTagTypes.PlotSelectionParams, id: siteId }],
    },
    previewPlotSettings: {
      providesTags: (_result, _error, { id }) => [{ type: QueryTagTypes.PlotSelectionParams, id }],
    },
    updatePlotSettings: {
      invalidatesTags: (result, _error, { id }) => (result ? plotSettingsTags(id) : []),
    },
    acceptPlotCountRecommendation: {
      invalidatesTags: (result, _error, { id, resolvePlotCountRecommendationRequestPayload: { observationId } }) =>
        result ? recommendationTags(id, observationId) : [],
    },
    dismissPlotCountRecommendation: {
      invalidatesTags: (result, _error, { id, resolvePlotCountRecommendationRequestPayload: { observationId } }) =>
        result ? recommendationTags(id, observationId) : [],
    },
  },
});
