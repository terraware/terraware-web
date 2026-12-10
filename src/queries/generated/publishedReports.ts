import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    listPublishedReports: build.query<ListPublishedReportsApiResponse, ListPublishedReportsApiArg>({
      query: (queryArg) => ({ url: `/api/v1/funder/reports/projects/${queryArg}` }),
    }),
    getPublishedReport: build.query<GetPublishedReportApiResponse, GetPublishedReportApiArg>({
      query: (queryArg) => ({ url: `/api/v1/funder/reports/${queryArg}` }),
    }),
    getPublishedReportPhoto: build.query<GetPublishedReportPhotoApiResponse, GetPublishedReportPhotoApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/funder/reports/${queryArg.reportId}/photos/${queryArg.fileId}`,
        params: {
          maxWidth: queryArg.maxWidth,
          maxHeight: queryArg.maxHeight,
        },
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type ListPublishedReportsApiResponse =
  /** status 200 The requested operation succeeded. */ ListPublishedReportsResponsePayload;
export type ListPublishedReportsApiArg = number;
export type GetPublishedReportApiResponse =
  /** status 200 The requested operation succeeded. */ GetPublishedReportResponsePayload;
export type GetPublishedReportApiArg = number;
export type GetPublishedReportPhotoApiResponse = /** status 200 The photo was successfully retrieved. */ Blob;
export type GetPublishedReportPhotoApiArg = {
  reportId: number;
  fileId: number;
  /** Maximum desired width in pixels. If neither this nor maxHeight is specified, the full-sized original image will be returned. If this is specified, an image no wider than this will be returned. The image may be narrower than this value if needed to preserve the aspect ratio of the original. */
  maxWidth?: number;
  /** Maximum desired height in pixels. If neither this nor maxWidth is specified, the full-sized original image will be returned. If this is specified, an image no taller than this will be returned. The image may be shorter than this value if needed to preserve the aspect ratio of the original. */
  maxHeight?: number;
};
export type PublishedCumulativeIndicatorProgressPayload = {
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  value: number;
};
export type PublishedReportIndicatorPayload = {
  baseline?: number;
  category: 'Project Objectives' | 'Climate' | 'Community' | 'Biodiversity';
  classId: 'Lifetime Cumulative' | 'Not Cumulative' | 'Yearly Cumulative';
  /** If the indicator is lifetime or yearly cumulative, the list of actual values for all quarters in the report's year. Note that only the report's quarter will be a published value, the rest will be current values whether or not they are the same as their published counterparts. */
  currentYearProgress?: PublishedCumulativeIndicatorProgressPayload[];
  description?: string;
  endOfProjectTarget?: number;
  level: 'Process' | 'Output' | 'Outcome' | 'Goal';
  name: string;
  precision: number;
  /** If the indicator is lifetime cumulative, the cumulative total at the end of the previous year. Always null for yearly cumulative indicators. */
  previousYearCumulativeTotal?: number;
  progressNotes?: string;
  projectsComments?: string;
  refId?: string;
  status?: 'Achieved' | 'On-Track' | 'At Risk' | 'Off-Track';
  supportingDocumentUrl?: string;
  target?: number;
  unit?: string;
  value?: number;
};
export type ReportChallengePayload = {
  challenge: string;
  mitigationPlan: string;
};
export type ReportPhotoPayload = {
  caption?: string;
  fileId: number;
};
export type PublishedReportPayload = {
  achievements: string[];
  additionalComments?: string;
  autoCalculatedIndicators: PublishedReportIndicatorPayload[];
  challenges: ReportChallengePayload[];
  commonIndicators: PublishedReportIndicatorPayload[];
  endDate: string;
  financialSummaries?: string;
  highlights?: string;
  photos: ReportPhotoPayload[];
  projectId: number;
  projectIndicators: PublishedReportIndicatorPayload[];
  projectName: string;
  publishedBy: number;
  publishedTime: string;
  quarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  reportId: number;
  startDate: string;
  targetPlanningMethod: 'End Date' | 'Year by Year';
};
export type SuccessOrError = 'ok' | 'error';
export type ListPublishedReportsResponsePayload = {
  reports: PublishedReportPayload[];
  status: SuccessOrError;
};
export type ErrorDetails = {
  message: string;
};
export type SimpleErrorResponsePayload = {
  error: ErrorDetails;
  status: SuccessOrError;
};
export type GetPublishedReportResponsePayload = {
  report: PublishedReportPayload;
  status: SuccessOrError;
};
export const {
  useListPublishedReportsQuery,
  useLazyListPublishedReportsQuery,
  useGetPublishedReportQuery,
  useLazyGetPublishedReportQuery,
  useGetPublishedReportPhotoQuery,
  useLazyGetPublishedReportPhotoQuery,
} = injectedRtkApi;
