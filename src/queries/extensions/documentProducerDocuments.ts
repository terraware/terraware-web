import { GetSavedDocumentVersionApiArg, api } from '../generated/documentProducerDocuments';
import { QueryTagTypes } from '../tags';

const documentTags = (documentId: number) => [
  { type: QueryTagTypes.Documents, id: documentId },
  { type: QueryTagTypes.Documents, id: 'LIST' },
  { type: QueryTagTypes.DocumentHistory, id: documentId },
];

const savedDocumentVersionTag = ({ documentId, versionId }: GetSavedDocumentVersionApiArg) => ({
  type: QueryTagTypes.Documents,
  id: `version:${documentId}:${versionId}`,
});

api.enhanceEndpoints({
  endpoints: {
    listDocuments: {
      providesTags: (result) => [
        ...(result?.documents.map((document) => ({ type: QueryTagTypes.Documents, id: document.id })) ?? []),
        { type: QueryTagTypes.Documents, id: 'LIST' },
      ],
    },
    getDocument: {
      providesTags: (_result, _error, documentId) => [{ type: QueryTagTypes.Documents, id: documentId }],
    },
    getDocumentHistory: {
      providesTags: (_result, _error, documentId) => [{ type: QueryTagTypes.DocumentHistory, id: documentId }],
    },
    getSavedDocumentVersion: {
      providesTags: (_result, _error, arg) => [savedDocumentVersionTag(arg)],
    },
    createDocument: {
      invalidatesTags: [{ type: QueryTagTypes.Documents, id: 'LIST' }],
    },
    updateDocument: {
      invalidatesTags: (_result, _error, { id }) => documentTags(id),
    },
    upgradeManifest: {
      invalidatesTags: (_result, _error, { documentId }) => [
        ...documentTags(documentId),
        QueryTagTypes.Variables,
        QueryTagTypes.VariableValues,
      ],
    },
    createSavedDocumentVersion: {
      invalidatesTags: (_result, _error, { documentId }) => documentTags(documentId),
    },
    updateSavedDocumentVersion: {
      invalidatesTags: (_result, _error, arg) => [...documentTags(arg.documentId), savedDocumentVersionTag(arg)],
    },
  },
});
