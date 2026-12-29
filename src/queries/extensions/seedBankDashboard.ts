import { api } from '../generated/seedBankDashboard';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    getSeedBankDashboardSummary: {
      providesTags: (_result, _error, { organizationId }) => [
        QueryTagTypes.SeedbankSummary,
        { type: QueryTagTypes.SeedbankStalledLimits, id: organizationId },
      ],
    },
    getSeedBankStalledPreview: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
  },
});
