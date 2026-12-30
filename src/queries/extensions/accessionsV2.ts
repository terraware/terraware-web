import type { RootState } from 'src/redux/store';

import { api } from '../generated/accessionsV2';
import { QueryTagTypes, accessionPhotoListTag, projectAssignmentTags, subLocationAccessionCountsTag } from '../tags';

const csvTemplateResponseHandler = async (response: Response): Promise<string> => {
  const text = await response.text();

  try {
    const parsed = JSON.parse(text);
    return typeof parsed === 'string' ? parsed : text;
  } catch {
    return text;
  }
};

const accessionCountTags = (result?: { accession?: { facilityId: number } }) =>
  result ? [subLocationAccessionCountsTag(result.accession?.facilityId)] : [];

api.enhanceEndpoints({
  endpoints: {
    createAccession: {
      invalidatesTags: (result) => [
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        QueryTagTypes.SeedbankSummary,
        ...accessionCountTags(result),
      ],
    },
    getAccessionsListUploadTemplate: {
      query: () => ({
        url: '/api/v2/seedbank/accessions/uploads/template',
        headers: {
          accept: 'text/csv',
        },
        responseHandler: csvTemplateResponseHandler,
      }),
    },
    getAccessionsListUploadStatus: {
      onQueryStarted: async (_uploadId, { dispatch, queryFulfilled }) => {
        const result = await queryFulfilled.catch(() => undefined);
        if (result?.data.details.status === 'Completed') {
          dispatch(api.util.invalidateTags([QueryTagTypes.SeedbankSummary]));
        }
      },
    },
    getAccession: {
      providesTags: (result, _error, id) => [
        { type: QueryTagTypes.Accessions, id },
        ...projectAssignmentTags(result?.accession?.projectId),
        accessionPhotoListTag(id),
      ],
    },
    updateAccession: {
      invalidatesTags: (result, _error, payload) => [
        { type: QueryTagTypes.Accessions, id: payload.id },
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        QueryTagTypes.SeedbankSummary,
        ...(!payload.simulate && typeof payload.updateAccessionRequestPayloadV2.facilityId !== 'number'
          ? accessionCountTags(result)
          : []),
      ],
      onQueryStarted: async ({ id, simulate, updateAccessionRequestPayloadV2 }, lifecycle) => {
        if (simulate || typeof updateAccessionRequestPayloadV2.facilityId !== 'number') {
          return;
        }

        const cached = api.endpoints.getAccession.select(id)(lifecycle.getState() as RootState);
        const oldFacilityId = cached.data?.accession?.facilityId;
        const result = await lifecycle.queryFulfilled.catch(() => undefined);
        if (result) {
          const newFacilityId = result.data.accession?.facilityId;
          const facilityIds =
            oldFacilityId === undefined || newFacilityId === undefined
              ? [undefined]
              : [...new Set([oldFacilityId, newFacilityId])];
          lifecycle.dispatch(api.util.invalidateTags(facilityIds.map(subLocationAccessionCountsTag)));
        }
      },
    },
    resolveAccessionsListUpload: {
      invalidatesTags: [{ type: QueryTagTypes.Accessions, id: 'LIST' }, QueryTagTypes.SeedbankSummary],
    },
    getAccessionsListUploadStatus: {
      onQueryStarted: async (_uploadId, lifecycle) => {
        const previousStatus = lifecycle.getCacheEntry().data?.details.status;
        const result = await lifecycle.queryFulfilled.catch(() => undefined);
        if (
          previousStatus !== 'Completed' &&
          result?.data.details.finished &&
          result.data.details.status === 'Completed'
        ) {
          lifecycle.dispatch(api.util.invalidateTags([QueryTagTypes.SubLocationAccessionCounts]));
        }
      },
    },
    createNurseryTransferWithdrawal: {
      invalidatesTags: (results, _error, payload) => [
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
        { type: QueryTagTypes.NurseryBatches, id: 'LIST' },
        ...(payload.createNurseryTransferRequestPayload.batchId
          ? [
              {
                type: QueryTagTypes.NurseryBatches,
                id: payload.createNurseryTransferRequestPayload.batchId,
              },
            ]
          : []),
        { type: QueryTagTypes.NurserySummary },
        { type: QueryTagTypes.NurserySpeciesSummary, id: results?.batch?.speciesId },
        { type: QueryTagTypes.NurseryOrganizationSummary },
        { type: QueryTagTypes.InventoryPlanning, id: 'LIST' },
        ...accessionCountTags(results),
      ],
    },
    listViabilityTests: {
      providesTags: (results) => [
        ...(results?.viabilityTests ?? []).map((vt) => ({ type: QueryTagTypes.ViabilityTests as const, id: vt.id })),
        { type: QueryTagTypes.ViabilityTests, id: 'LIST' },
      ],
    },
    createViabilityTest: {
      invalidatesTags: (result, _error, payload) => [
        ...accessionCountTags(result),
        { type: QueryTagTypes.ViabilityTests, id: 'LIST' },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
      ],
    },
    updateViabilityTest: {
      invalidatesTags: (result, _error, payload) => [
        ...accessionCountTags(result),
        { type: QueryTagTypes.ViabilityTests, id: payload.viabilityTestId },
        { type: QueryTagTypes.ViabilityTests, id: 'LIST' },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
      ],
    },
    deleteViabilityTest: {
      invalidatesTags: (result, _error, payload) => [
        ...accessionCountTags(result),
        { type: QueryTagTypes.ViabilityTests, id: 'LIST' },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
      ],
    },
    getViabilityTest: {
      providesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.ViabilityTests, id: payload.viabilityTestId },
      ],
    },
    listWithdrawals: {
      providesTags: (results) => [
        ...(results?.withdrawals ?? []).map((w) => ({ type: QueryTagTypes.AccessionWithdrawals as const, id: w.id })),
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
      ],
    },
    createWithdrawal: {
      invalidatesTags: (result, _error, payload) => [
        ...accessionCountTags(result),
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
        // An Other withdrawal with a custom purpose can add that purpose to the organization's list
        { type: QueryTagTypes.WithdrawalCustomPurposes, id: 'SeedBank' },
      ],
    },
    updateWithdrawal: {
      invalidatesTags: (result, _error, payload) => [
        ...accessionCountTags(result),
        { type: QueryTagTypes.AccessionWithdrawals, id: payload.withdrawalId },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
        { type: QueryTagTypes.WithdrawalCustomPurposes, id: 'SeedBank' },
      ],
    },
    deleteWithdrawal: {
      invalidatesTags: (result, _error, payload) => [
        ...accessionCountTags(result),
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
      ],
    },
    getWithdrawal: {
      providesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.AccessionWithdrawals, id: payload.withdrawalId },
      ],
    },
  },
});
