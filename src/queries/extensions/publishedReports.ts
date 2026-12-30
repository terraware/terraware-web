import { api } from '../generated/publishedReports';
import { QueryTagTypes, publishedReportMediaTag } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    listPublishedReports: {
      providesTags: (results) => [
        ...(results?.reports.map((report) => ({
          type: QueryTagTypes.PublishedAcceleratorReport,
          id: report.reportId,
        })) ?? []),
        { type: QueryTagTypes.PublishedAcceleratorReport, id: 'LIST' },
      ],
    },
    getPublishedReport: {
      providesTags: (_results, _error, reportId) => [{ type: QueryTagTypes.PublishedAcceleratorReport, id: reportId }],
    },
    getPublishedReportPhoto: {
      providesTags: (_results, _error, { fileId, reportId }) => [
        { type: QueryTagTypes.PublishedAcceleratorReportMedia, id: fileId },
        publishedReportMediaTag(reportId),
      ],
      query: ({ reportId, fileId, maxWidth, maxHeight }) => ({
        url: `/api/v1/funder/reports/${reportId}/photos/${fileId}`,
        params: { maxWidth, maxHeight },
        responseHandler: (response) => (response.ok ? response.blob() : response.text()),
      }),
    },
  },
});
