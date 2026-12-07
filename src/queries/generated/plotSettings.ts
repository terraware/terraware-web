import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    getPlotSettings: build.query<GetPlotSettingsApiResponse, GetPlotSettingsApiArg>({
      query: (queryArg) => ({ url: `/api/v1/tracking/sites/${queryArg}/plotSettings` }),
    }),
    updatePlotSettings: build.mutation<UpdatePlotSettingsApiResponse, UpdatePlotSettingsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/sites/${queryArg.id}/plotSettings`,
        method: 'PUT',
        body: queryArg.updatePlotSettingsRequestPayload,
      }),
    }),
    previewPlotSettings: build.query<PreviewPlotSettingsApiResponse, PreviewPlotSettingsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/sites/${queryArg.id}/plotSettings/preview`,
        method: 'POST',
        body: queryArg.updatePlotSettingsRequestPayload,
      }),
    }),
    acceptPlotCountRecommendation: build.mutation<
      AcceptPlotCountRecommendationApiResponse,
      AcceptPlotCountRecommendationApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/tracking/sites/${queryArg.id}/plotSettings/recommendations/accept`,
        method: 'POST',
        body: queryArg.resolvePlotCountRecommendationRequestPayload,
      }),
    }),
    dismissPlotCountRecommendation: build.mutation<
      DismissPlotCountRecommendationApiResponse,
      DismissPlotCountRecommendationApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/tracking/sites/${queryArg.id}/plotSettings/recommendations/dismiss`,
        method: 'POST',
        body: queryArg.resolvePlotCountRecommendationRequestPayload,
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type GetPlotSettingsApiResponse =
  /** status 200 The requested operation succeeded. */ PlotSettingsResponsePayload;
export type GetPlotSettingsApiArg = number;
export type UpdatePlotSettingsApiResponse =
  /** status 200 The requested operation succeeded. */ PlotSettingsResponsePayload;
export type UpdatePlotSettingsApiArg = {
  id: number;
  updatePlotSettingsRequestPayload: UpdatePlotSettingsRequestPayload;
};
export type PreviewPlotSettingsApiResponse =
  /** status 200 The requested operation succeeded. */ PlotSettingsPreviewResponsePayload;
export type PreviewPlotSettingsApiArg = {
  id: number;
  updatePlotSettingsRequestPayload: UpdatePlotSettingsRequestPayload;
};
export type AcceptPlotCountRecommendationApiResponse =
  /** status 200 The requested operation succeeded. */ SuccessResponsePayload;
export type AcceptPlotCountRecommendationApiArg = {
  id: number;
  resolvePlotCountRecommendationRequestPayload: ResolvePlotCountRecommendationRequestPayload;
};
export type DismissPlotCountRecommendationApiResponse =
  /** status 200 The requested operation succeeded. */ SuccessResponsePayload;
export type DismissPlotCountRecommendationApiArg = {
  id: number;
  resolvePlotCountRecommendationRequestPayload: ResolvePlotCountRecommendationRequestPayload;
};
export type SuccessOrError = 'ok' | 'error';
export type PlotSelectionSettingPayload = {
  /** Confidence percentage in any mode, or null for a nonstandard stored Student's t. */
  confidenceLevel?: number;
  /** Unrounded expected precision percentage in any mode, or null for a nonstandard stored Student's t or fewer than two plots. */
  expectedPrecision?: number;
  mode: 'Precision Level' | 'Custom' | 'Direct';
  numPermanentPlots: number;
  /** Permanent plots that fit in the stratum, or null if the planting site has no map. */
  numPlaceablePermanentPlots?: number;
  /** Temporary plots that fit in the stratum, or null if the planting site has no map. */
  numPlaceableTemporaryPlots?: number;
  numTemporaryPlots: number;
  observationType: 'Monitoring' | 'Biomass Measurements' | 'Baseline Survey';
  /** Set when mode is PrecisionLevel; null when mode is Custom or Direct. */
  plotPrecisionLevel?: 'Very Low' | 'Low' | 'Medium' | 'High' | 'Very High';
  targetMarginOfError: number;
  /** Variability percentage rounded to one decimal place. */
  variability: number;
};
export type StratumPlotSettingsPayload = {
  name: string;
  settings: PlotSelectionSettingPayload[];
  stratumId: number;
};
export type PlotSettingsResponsePayload = {
  defaultPlotPrecisionLevel: 'Very Low' | 'Low' | 'Medium' | 'High' | 'Very High';
  status: SuccessOrError;
  strata: StratumPlotSettingsPayload[];
};
export type ErrorDetails = {
  message: string;
};
export type SimpleErrorResponsePayload = {
  error: ErrorDetails;
  status: SuccessOrError;
};
export type UpdateStratumPlotSettingPayload = {
  /** Required in Custom mode; ignored otherwise. Confidence percentage: 70, 80, 90, 95, or 99. */
  confidenceLevel?: 70 | 80 | 90 | 95 | 99;
  /** Selects required fields: PrecisionLevel requires plotPrecisionLevel; Custom requires confidenceLevel, targetMarginOfError, and variability; Direct requires numPermanentPlots and numTemporaryPlots. Fields for other modes are ignored. */
  mode: 'Precision Level' | 'Custom' | 'Direct';
  /** Required in Direct mode; ignored otherwise. At least one, except BaselineSurvey requires zero. */
  numPermanentPlots?: number;
  /** Required in Direct mode; ignored otherwise. Nonnegative, except BaselineSurvey requires at least one. */
  numTemporaryPlots?: number;
  /** Observation type to update. Omit or set null to apply to all three types. In Direct mode, an all-types entry preserves the supplied counts for Monitoring and Biomass Measurements and assigns their sum as temporary plots with zero permanent plots for Baseline Survey. Explicit Baseline Survey entries retain the zero-permanent and positive-temporary requirements. Overlapping entries for the same stratum and type, including an all-types entry plus an explicit type, are rejected. */
  observationType?: ('Monitoring' | 'Biomass Measurements' | 'Baseline Survey') | null;
  /** Required in PrecisionLevel mode; ignored otherwise. */
  plotPrecisionLevel?: 'Very Low' | 'Low' | 'Medium' | 'High' | 'Very High';
  stratumId: number;
  /** Required in Custom mode; ignored otherwise. Range 5–25, with at most one decimal place. */
  targetMarginOfError?: number;
  /** Required in Custom mode; ignored otherwise. Range 1–200, with at most one decimal place. */
  variability?: number;
};
export type UpdatePlotSettingsRequestPayload = {
  defaultPlotPrecisionLevel: 'Very Low' | 'Low' | 'Medium' | 'High' | 'Very High';
  /** Settings to merge into existing strata. Omit to update only the site default. */
  strata?: UpdateStratumPlotSettingPayload[];
};
export type PlaceablePlotCountsPreviewPayload = {
  expectedPrecision?: number;
  numPermanentPlots: number;
  /** Permanent plots that fit in the stratum, or null if the planting site has no map. */
  numPlaceablePermanentPlots?: number;
  /** Temporary plots that fit in the stratum, or null if the planting site has no map. */
  numPlaceableTemporaryPlots?: number;
  numTemporaryPlots: number;
};
export type PlotCountsPreviewPayload = {
  expectedPrecision?: number;
  numPermanentPlots?: number;
  numTemporaryPlots?: number;
};
export type PrecisionLevelPlotCountsPreviewPayload = {
  counts: PlotCountsPreviewPayload;
  plotPrecisionLevel: 'Very Low' | 'Low' | 'Medium' | 'High' | 'Very High';
};
export type PlotSettingPreviewPayload = {
  current: PlaceablePlotCountsPreviewPayload;
  /** Custom alternative using the proposed parameters, or null for nonstandard confidence. Counts and expected precision are null when the alternative exceeds the supported plot count limit. Requested settings must still satisfy the limit. */
  custom?: PlotCountsPreviewPayload;
  observationType: 'Monitoring' | 'Biomass Measurements' | 'Baseline Survey';
  /** Alternatives for every precision level. Counts and expected precision are null when an alternative exceeds the supported plot count limit. */
  precisionLevels: PrecisionLevelPlotCountsPreviewPayload[];
  proposed: PlaceablePlotCountsPreviewPayload;
};
export type StratumPlotSettingsPreviewPayload = {
  name: string;
  settings: PlotSettingPreviewPayload[];
  stratumId: number;
};
export type PlotSettingsPreviewResponsePayload = {
  status: SuccessOrError;
  strata: StratumPlotSettingsPreviewPayload[];
};
export type SuccessResponsePayload = {
  status: SuccessOrError;
};
export type ResolvePlotCountRecommendationRequestPayload = {
  /** Observation that recorded the stratum's latest variability snapshot. */
  observationId: number;
  stratumId: number;
};
export const {
  useGetPlotSettingsQuery,
  useLazyGetPlotSettingsQuery,
  useUpdatePlotSettingsMutation,
  usePreviewPlotSettingsQuery,
  useLazyPreviewPlotSettingsQuery,
  useAcceptPlotCountRecommendationMutation,
  useDismissPlotCountRecommendationMutation,
} = injectedRtkApi;
