import { api } from '../generated/accessionsV2';
import { QueryTagTypes } from '../tags';

const csvTemplateResponseHandler = async (response: Response): Promise<string> => {
  const text = await response.text();

  try {
    const parsed = JSON.parse(text);
    return typeof parsed === 'string' ? parsed : text;
  } catch {
    return text;
  }
};

api.enhanceEndpoints({
  endpoints: {
    createAccession: {
      invalidatesTags: [{ type: QueryTagTypes.Accessions, id: 'LIST' }, QueryTagTypes.SeedbankSummary],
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
      providesTags: (_results, _error, id) => [{ type: QueryTagTypes.Accessions, id }],
    },
    updateAccession: {
      invalidatesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.Accessions, id: payload.id },
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        QueryTagTypes.SeedbankSummary,
      ],
    },
    resolveAccessionsListUpload: {
      invalidatesTags: [{ type: QueryTagTypes.Accessions, id: 'LIST' }, QueryTagTypes.SeedbankSummary],
    },
    createNurseryTransferWithdrawal: {
      invalidatesTags: (_results, _error, payload) => [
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
      ],
    },
    listViabilityTests: {
      providesTags: (results) => [
        ...(results?.viabilityTests ?? []).map((vt) => ({ type: QueryTagTypes.ViabilityTests as const, id: vt.id })),
        { type: QueryTagTypes.ViabilityTests, id: 'LIST' },
      ],
    },
    createViabilityTest: {
      invalidatesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.ViabilityTests, id: 'LIST' },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
      ],
    },
    updateViabilityTest: {
      invalidatesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.ViabilityTests, id: payload.viabilityTestId },
        { type: QueryTagTypes.ViabilityTests, id: 'LIST' },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
      ],
    },
    deleteViabilityTest: {
      invalidatesTags: (_results, _error, payload) => [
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
      invalidatesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
        // An Other withdrawal with a custom purpose can add that purpose to the organization's list
        { type: QueryTagTypes.WithdrawalCustomPurposes, id: 'SeedBank' },
      ],
    },
    updateWithdrawal: {
      invalidatesTags: (_results, _error, payload) => [
        { type: QueryTagTypes.AccessionWithdrawals, id: payload.withdrawalId },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: payload.accessionId },
        QueryTagTypes.SeedbankSummary,
        { type: QueryTagTypes.WithdrawalCustomPurposes, id: 'SeedBank' },
      ],
    },
    deleteWithdrawal: {
      invalidatesTags: (_results, _error, payload) => [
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
