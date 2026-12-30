import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAccessionStalledLimits: build.query<GetAccessionStalledLimitsApiResponse, GetAccessionStalledLimitsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/seedbank/stalledLimits`,
        params: {
          organizationId: queryArg,
        },
      }),
    }),
    updateAccessionStalledLimits: build.mutation<
      UpdateAccessionStalledLimitsApiResponse,
      UpdateAccessionStalledLimitsApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/seedbank/stalledLimits`,
        method: 'PUT',
        body: queryArg.updateAccessionStalledLimitsRequestPayload,
        params: {
          organizationId: queryArg.organizationId,
        },
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type GetAccessionStalledLimitsApiResponse =
  /** status 200 The requested operation succeeded. */ GetAccessionStalledLimitsResponsePayload;
export type GetAccessionStalledLimitsApiArg = number;
export type UpdateAccessionStalledLimitsApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type UpdateAccessionStalledLimitsApiArg = {
  organizationId: number;
  updateAccessionStalledLimitsRequestPayload: UpdateAccessionStalledLimitsRequestPayload;
};
export type SuccessOrError = 'ok' | 'error';
export type GetAccessionStalledLimitsResponsePayload = {
  awaitingCheckInDays: number;
  awaitingProcessingDays: number;
  dryingDays: number;
  processingDays: number;
  status: SuccessOrError;
};
export type ErrorDetails = {
  message: string;
};
export type SimpleErrorResponsePayload = {
  error: ErrorDetails;
  status: SuccessOrError;
};
export type SimpleSuccessResponsePayload = {
  status: SuccessOrError;
};
export type UpdateAccessionStalledLimitsRequestPayload = {
  awaitingCheckInDays?: number;
  awaitingProcessingDays?: number;
  dryingDays?: number;
  processingDays?: number;
};
export const {
  useGetAccessionStalledLimitsQuery,
  useLazyGetAccessionStalledLimitsQuery,
  useUpdateAccessionStalledLimitsMutation,
} = injectedRtkApi;
