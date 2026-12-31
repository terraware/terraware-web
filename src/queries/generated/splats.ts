import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    generateSplat: build.mutation<GenerateSplatApiResponse, GenerateSplatApiArg>({
      query: (queryArg) => ({ url: `/api/v1/splats`, method: 'POST', body: queryArg.generateSplatRequestPayload }),
    }),
    deleteSplat: build.mutation<DeleteSplatApiResponse, DeleteSplatApiArg>({
      query: (queryArg) => ({ url: `/api/v1/splats/${queryArg.fileId}`, method: 'DELETE' }),
    }),
    getSplatFile: build.query<GetSplatFileApiResponse, GetSplatFileApiArg>({
      query: (queryArg) => ({ url: `/api/v1/splats/${queryArg.fileId}` }),
    }),
    getSplatInfo: build.query<GetSplatInfoApiResponse, GetSplatInfoApiArg>({
      query: (queryArg) => ({ url: `/api/v1/splats/${queryArg.fileId}/info` }),
    }),
    setSplatAnnotations: build.mutation<SetSplatAnnotationsApiResponse, SetSplatAnnotationsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/splats/${queryArg.fileId}/annotations`,
        method: 'POST',
        body: queryArg.setSplatAnnotationsRequestPayload,
      }),
    }),
    setSplatNeedsAttention: build.mutation<SetSplatNeedsAttentionApiResponse, SetSplatNeedsAttentionApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/splats/${queryArg.fileId}/needsAttention`,
        method: 'PUT',
        body: queryArg.setSplatNeedsAttentionRequestPayload,
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type GenerateSplatApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type GenerateSplatApiArg = {
  generateSplatRequestPayload: GenerateSplatRequestPayload;
};
export type DeleteSplatApiResponse = /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type DeleteSplatApiArg = {
  fileId: number;
};
export type GetSplatFileApiResponse =
  | /** status 200 The requested operation succeeded. */ object
  | /** status 202 The video is still being processed and the model is not ready yet. */ object;
export type GetSplatFileApiArg = {
  fileId: number;
};
export type GetSplatInfoApiResponse =
  /** status 200 The requested operation succeeded. */ GetObservationSplatInfoResponsePayload;
export type GetSplatInfoApiArg = {
  fileId: number;
};
export type SetSplatAnnotationsApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type SetSplatAnnotationsApiArg = {
  fileId: number;
  setSplatAnnotationsRequestPayload: SetSplatAnnotationsRequestPayload;
};
export type SetSplatNeedsAttentionApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type SetSplatNeedsAttentionApiArg = {
  fileId: number;
  setSplatNeedsAttentionRequestPayload: SetSplatNeedsAttentionRequestPayload;
};
export type SuccessOrError = 'ok' | 'error';
export type SimpleSuccessResponsePayload = {
  status: SuccessOrError;
};
export type ErrorDetails = {
  message: string;
};
export type SimpleErrorResponsePayload = {
  error: ErrorDetails;
  status: SuccessOrError;
};
export type GenerateSplatRequestPayload = {
  fileId: number;
};
export type CoordinatePayload = {
  m?: number;
  x: number;
  y: number;
  z: number;
};
export type SplatAnnotationMediaPayload = {
  contentType: string;
  fileId: number;
  position: number;
};
export type SplatAnnotationPayload = {
  bodyText?: string;
  cameraPosition?: CoordinatePayload;
  fileId: number;
  id: number;
  label?: string;
  media: SplatAnnotationMediaPayload[];
  position: CoordinatePayload;
  title: string;
};
export type GetObservationSplatInfoResponsePayload = {
  annotations: SplatAnnotationPayload[];
  averageCameraHeight?: number;
  cameraPosition?: CoordinatePayload;
  groundColor?: string;
  groundPlane?: CoordinatePayload[];
  originPosition?: CoordinatePayload;
  sceneBounds?: CoordinatePayload;
  skyColor?: string;
  status: SuccessOrError;
};
export type SetSplatAnnotationRequestPayload = {
  bodyText?: string;
  cameraPosition?: CoordinatePayload;
  id?: number;
  label?: string;
  position: CoordinatePayload;
  title: string;
};
export type SetSplatAnnotationsRequestPayload = {
  annotations: SetSplatAnnotationRequestPayload[];
};
export type SetSplatNeedsAttentionRequestPayload = {
  needsAttention: boolean;
};
export const {
  useGenerateSplatMutation,
  useDeleteSplatMutation,
  useGetSplatFileQuery,
  useLazyGetSplatFileQuery,
  useGetSplatInfoQuery,
  useLazyGetSplatInfoQuery,
  useSetSplatAnnotationsMutation,
  useSetSplatNeedsAttentionMutation,
} = injectedRtkApi;
