import { api as stalledLimitsApi } from '../generated/seedBankStalledLimits';
import { QueryTagTypes } from '../tags';

stalledLimitsApi.enhanceEndpoints({
  endpoints: {
    getAccessionStalledLimits: {
      providesTags: (_result, _error, organizationId) => [
        { type: QueryTagTypes.SeedbankStalledLimits, id: organizationId },
      ],
    },
    updateAccessionStalledLimits: {
      invalidatesTags: (_result, error, { organizationId }) =>
        error ? [] : [{ type: QueryTagTypes.SeedbankStalledLimits, id: organizationId }],
    },
  },
});
