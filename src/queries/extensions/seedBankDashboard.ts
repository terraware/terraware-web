import { api } from '../generated/seedBankDashboard';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    getSeedBankDashboardSummary: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
  },
});
