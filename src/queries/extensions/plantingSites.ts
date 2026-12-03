import { PreviewPlotSettingsApiArg, PreviewPlotSettingsApiResponse, api } from '../generated/plantingSites';
import { QueryTagTypes } from '../tags';

const plotSettingsTags = (id: number) => [
  { type: QueryTagTypes.PlotSelectionParams, id },
  { type: QueryTagTypes.PlantingSites, id },
];

const recommendationTags = (id: number, observationId: number) => [
  ...plotSettingsTags(id),
  { type: QueryTagTypes.Observation, id: observationId },
];

const previewApi = api.injectEndpoints({
  endpoints: (build) => ({
    plotSettingsPreview: build.query<PreviewPlotSettingsApiResponse, PreviewPlotSettingsApiArg>({
      query: ({ id, updatePlotSettingsRequestPayload }) => ({
        url: `/api/v1/tracking/sites/${id}/plotSettings/preview`,
        method: 'POST',
        body: updatePlotSettingsRequestPayload,
      }),
      providesTags: (_result, _error, { id }) => [{ type: QueryTagTypes.PlotSelectionParams, id }],
    }),
  }),
});

export const { usePlotSettingsPreviewQuery } = previewApi;
export const plotSettingsPreview = previewApi.endpoints.plotSettingsPreview;

api.enhanceEndpoints({
  endpoints: {
    listPlantingSites: {
      providesTags: (results) => [
        ...(results ? results.sites.map((site) => ({ type: QueryTagTypes.PlantingSites, id: site.id })) : []),
        { type: QueryTagTypes.PlantingSites, id: 'LIST' },
      ],
    },
    createPlantingSite: {
      invalidatesTags: (result) => [
        ...(result ? [{ type: QueryTagTypes.PlantingSites, id: result.id }] : []),
        { type: QueryTagTypes.PlantingSites, id: 'LIST' },
      ],
    },
    listPlantingSiteReportedPlants: {
      providesTags: (results) => [
        ...(results ? results.sites.map((site) => ({ type: QueryTagTypes.PlantingSites, id: site.id })) : []),
        { type: QueryTagTypes.PlantingSites, id: 'LIST' },
      ],
    },
    deletePlantingSite: {
      invalidatesTags: [{ type: QueryTagTypes.PlantingSites, id: 'LIST' }],
    },
    getPlantingSite: {
      providesTags: (_result, _error, siteApiArg) => [{ type: QueryTagTypes.PlantingSites, id: siteApiArg.id }],
    },
    getPlotSettings: {
      providesTags: (_result, _error, siteId) => [{ type: QueryTagTypes.PlotSelectionParams, id: siteId }],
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
    updatePlantingSite: {
      invalidatesTags: (_result, _error, siteApiArg) => [
        { type: QueryTagTypes.PlantingSites, id: siteApiArg.id },
        { type: QueryTagTypes.PlantingSites, id: 'LIST' },
        // this mutation is called to change the survivalRateIncludesTempPlots, which is included in the T0 response for a site
        { type: QueryTagTypes.T0, id: siteApiArg.id },
        { type: QueryTagTypes.TrackingStats },
      ],
    },
    updatePlantingSiteMap: {
      invalidatesTags: (_result, _error, siteApiArg) => [
        ...plotSettingsTags(siteApiArg.id),
        { type: QueryTagTypes.PlantingSites, id: 'LIST' },
        { type: QueryTagTypes.T0, id: siteApiArg.id },
        { type: QueryTagTypes.TrackingStats },
      ],
    },
    listPlantingSiteHistoryEvents: {
      providesTags: (_result, _error, plantingSiteId) => [{ type: QueryTagTypes.PlantingSites, id: plantingSiteId }],
    },
    getPlantingSiteHistory: {
      providesTags: (_result, _error, payload) => [{ type: QueryTagTypes.PlantingSites, id: payload.id }],
    },
    downloadCurrentPlantingSiteMap: {
      providesTags: (_result, _error, { id }) => [{ type: QueryTagTypes.PlantingSites, id }],
      query: ({ id, format }) => ({
        url: `/api/v1/tracking/sites/${id}/download`,
        params: { format },
        responseHandler: (response) => (response.ok ? response.blob() : response.text()),
      }),
    },
    downloadPlantingSiteMap: {
      providesTags: (_result, _error, { id }) => [{ type: QueryTagTypes.PlantingSites, id }],
      query: ({ id, historyId, format }) => ({
        url: `/api/v1/tracking/sites/${id}/history/${historyId}/download`,
        params: { format },
        responseHandler: (response) => (response.ok ? response.blob() : response.text()),
      }),
    },
    getPlantingSiteReportedPlants: {
      providesTags: (_result, _error, plantingSiteId) => [{ type: QueryTagTypes.PlantingSites, id: plantingSiteId }],
    },
    listPlantingSiteSpeciesTargets: {
      providesTags: (_result, _error, siteId) => [{ type: QueryTagTypes.PlantingSiteSpeciesTargets, id: siteId }],
    },
    updatePlantingSiteSpeciesTarget: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSiteSpeciesTargets, id: arg.plantingSiteId },
      ],
    },
    deletePlantingSiteSpeciesTarget: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSiteSpeciesTargets, id: arg.plantingSiteId },
      ],
    },
  },
});
