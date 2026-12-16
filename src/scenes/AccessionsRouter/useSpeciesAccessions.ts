import { useOrganization } from 'src/providers/hooks';
import { ALL_ACCESSION_FIELDS, useSearchAccessionsQuery } from 'src/queries/search/accessions';
import { SearchResponseElementWithId } from 'src/types/Search';

export const useSpeciesAccessions = (speciesId?: number) => {
  const { selectedOrganization } = useOrganization();
  const organizationId = selectedOrganization?.id;
  const { currentData, isError, isFetching, refetch } = useSearchAccessionsQuery(
    {
      organizationId: organizationId ?? 0,
      fields: ALL_ACCESSION_FIELDS,
      searchCriteria: {
        species: { operation: 'field', field: 'species_id', type: 'Exact', values: [String(speciesId)] },
      },
    },
    { skip: !organizationId || !speciesId }
  );

  return {
    accessions: isError ? null : (currentData as SearchResponseElementWithId[] | undefined),
    isFetching,
    refetch,
  };
};
