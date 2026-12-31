import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    listObservationSplats: build.query<ListObservationSplatsApiResponse, ListObservationSplatsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/splats`,
        params: {
          monitoringPlotId: queryArg.monitoringPlotId,
          fileId: queryArg.fileId,
        },
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type ListObservationSplatsApiResponse =
  /** status 200 The requested operation succeeded. */ ListObservationSplatsResponsePayload;
export type ListObservationSplatsApiArg = {
  observationId: number;
  /** If present, only list splats for this monitoring plot. */
  monitoringPlotId?: number;
  /** If present, only return information about the splat for this video file. */
  fileId?: number;
};
export type ObservationSplatPayload = {
  fileId: number;
  monitoringPlotId: number;
  status: 'Preparing' | 'Ready' | 'Errored';
};
export type SuccessOrError = 'ok' | 'error';
export type ListObservationSplatsResponsePayload = {
  splats: ObservationSplatPayload[];
  status: SuccessOrError;
};
export type ErrorDetails = {
  message: string;
};
export type SimpleErrorResponsePayload = {
  error: ErrorDetails;
  status: SuccessOrError;
};
export const { useListObservationSplatsQuery, useLazyListObservationSplatsQuery } = injectedRtkApi;
