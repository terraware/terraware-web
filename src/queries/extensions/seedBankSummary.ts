import { api } from '../generated/seedBankSummary';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    getSeedBankSpeciesSummary: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankSummary: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
  },
});
