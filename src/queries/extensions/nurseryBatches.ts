import { api } from '../generated/nurseryBatches';
import { QueryTagTypes, projectAssignmentTags } from '../tags';

const batchListTags = [
  { type: QueryTagTypes.NurseryBatches, id: 'LIST' },
  { type: QueryTagTypes.NurserySummary },
  { type: QueryTagTypes.NurserySpeciesSummary },
  { type: QueryTagTypes.NurseryOrganizationSummary },
  { type: QueryTagTypes.InventoryPlanning, id: 'LIST' },
];

const batchMutationTags = (batchId: number) => [{ type: QueryTagTypes.NurseryBatches, id: batchId }, ...batchListTags];

api.enhanceEndpoints({
  endpoints: {
    getBatch: {
      providesTags: (result, _error, batchId) => [
        { type: QueryTagTypes.NurseryBatches, id: batchId },
        ...projectAssignmentTags(result?.batch?.projectId),
      ],
    },
    getBatchHistory: {
      providesTags: (_results, _error, batchId) => [
        { type: QueryTagTypes.NurseryBatches, id: batchId },
        { type: QueryTagTypes.NurseryBatchHistory, id: batchId },
      ],
    },
    createBatch: {
      invalidatesTags: batchListTags,
    },
    updateBatch: {
      invalidatesTags: (_results, _error, payload) => batchMutationTags(payload.id),
    },
    updateBatchQuantities: {
      invalidatesTags: (_results, _error, payload) => batchMutationTags(payload.id),
    },
    changeBatchStatuses: {
      invalidatesTags: (_results, _error, payload) => batchMutationTags(payload.id),
    },
    deleteBatch: {
      invalidatesTags: batchListTags,
    },
    listBatchPhotos: {
      providesTags: (_results, _error, batchId) => [{ type: QueryTagTypes.NurseryBatchPhotos, id: batchId }],
    },
    getBatchPhoto: {
      providesTags: (_results, _error, payload) => [{ type: QueryTagTypes.NurseryBatchPhotos, id: payload.batchId }],
    },
    createBatchPhoto: {
      invalidatesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.NurseryBatchPhotos, id: payload.batchId },
        { type: QueryTagTypes.NurseryBatches, id: payload.batchId },
      ],
    },
    deleteBatchPhoto: {
      invalidatesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.NurseryBatchPhotos, id: payload.batchId },
        { type: QueryTagTypes.NurseryBatches, id: payload.batchId },
      ],
    },
    getSeedlingBatchesUploadTemplate: {
      query: () => ({ url: '/api/v1/nursery/batches/uploads/template', responseHandler: 'text' }),
      keepUnusedDataFor: Infinity,
    },
    getSeedlingBatchesListUploadStatus: {
      providesTags: (_result, _error, id) => [{ type: QueryTagTypes.UploadStatus, id }],
      onQueryStarted: async (_uploadId, lifecycle) => {
        const previousStatus = lifecycle.getCacheEntry().data?.details.status;
        const { data } = await lifecycle.queryFulfilled.catch(() => ({ data: undefined }));
        if (previousStatus !== 'Completed' && data?.details.finished && data.details.status === 'Completed') {
          lifecycle.dispatch(api.util.invalidateTags(batchListTags));
        }
      },
    },
  },
});
