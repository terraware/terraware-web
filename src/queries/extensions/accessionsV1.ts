import type { RootState } from 'src/redux/store';

import { api } from '../generated/accessionsV1';
import { api as accessionsV2Api } from '../generated/accessionsV2';
import { QueryTagTypes, accessionPhotoListTag, subLocationAccessionCountsTag } from '../tags';

const accessionPhotoTag = ({ id, photoFilename }: { id: number; photoFilename: string }) => ({
  type: QueryTagTypes.AccessionPhotos,
  id: `${id}:${photoFilename}`,
});

api.enhanceEndpoints({
  endpoints: {
    getAccessionHistory: {
      providesTags: (_results, _error, id) => [{ type: QueryTagTypes.Accessions, id }],
    },
    listPhotos: {
      providesTags: (_results, _error, id) => [accessionPhotoListTag(id)],
    },
    getPhoto: {
      providesTags: (_results, _error, payload) => [accessionPhotoTag(payload)],
    },
    uploadPhoto: {
      invalidatesTags: (_results, _error, payload) => [accessionPhotoListTag(payload.id), accessionPhotoTag(payload)],
    },
    deletePhoto: {
      invalidatesTags: (_results, _error, payload) => [accessionPhotoListTag(payload.id)],
    },
    checkIn: {
      invalidatesTags: (result, _error, id) => [
        { type: QueryTagTypes.Accessions, id },
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        QueryTagTypes.SeedbankSummary,
        ...(result ? [subLocationAccessionCountsTag(result.accession?.facilityId)] : []),
      ],
    },
    deleteApiV1SeedbankAccessionsById: {
      onQueryStarted: async (id, lifecycle) => {
        const cached = accessionsV2Api.endpoints.getAccession.select(id)(lifecycle.getState() as RootState);
        const result = await lifecycle.queryFulfilled.catch(() => undefined);
        if (result) {
          lifecycle.dispatch(
            api.util.invalidateTags([subLocationAccessionCountsTag(cached.data?.accession?.facilityId)])
          );
        }
      },
      invalidatesTags: () => [
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        QueryTagTypes.SeedbankSummary,
      ],
    },
  },
});
