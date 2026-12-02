import { api } from '../generated/withdrawalCustomPurposes';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    // The nursery and seed bank lists are fetched and invalidated separately, so each is tagged
    // with the type it holds.
    listCustomPurposes: {
      providesTags: (_results, _error, payload) => [{ type: QueryTagTypes.WithdrawalCustomPurposes, id: payload.type }],
    },
    updateCustomPurpose: {
      // A rename or archive arrives by id alone, so neither list can be ruled out.
      invalidatesTags: () => [
        { type: QueryTagTypes.WithdrawalCustomPurposes },
        // Renaming a purpose changes how past withdrawals and histories read. It leaves the
        // batches themselves alone: refetching those would pull the ground out from under a
        // withdrawal form open on this very field.
        { type: QueryTagTypes.NurseryWithdrawals },
        { type: QueryTagTypes.NurseryBatchHistory },
        { type: QueryTagTypes.AccessionWithdrawals },
        { type: QueryTagTypes.Accessions },
      ],
    },
  },
});
