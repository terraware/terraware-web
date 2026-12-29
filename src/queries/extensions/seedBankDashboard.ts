import { api } from '../generated/seedBankDashboard';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    getSeedBankDashboardActivity: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankDashboardCollectionSites: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankSpeciesInventory: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankDashboardSummary: {
      providesTags: (_result, _error, { organizationId }) => [
        QueryTagTypes.SeedbankSummary,
        { type: QueryTagTypes.SeedbankStalledLimits, id: organizationId },
      ],
    },
    getSeedBankStalledPreview: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankDashboardViability: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
  },
});
