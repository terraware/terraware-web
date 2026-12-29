import { api } from '../generated/accessionsV1';
import { QueryTagTypes, accessionPhotoListTag } from '../tags';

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
      invalidatesTags: (_results, _error, id) => [
        { type: QueryTagTypes.Accessions, id },
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        QueryTagTypes.SeedbankSummary,
      ],
    },
    deleteApiV1SeedbankAccessionsById: {
      invalidatesTags: () => [
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        QueryTagTypes.SeedbankSummary,
      ],
    },
  },
});
