import { type JSX, useCallback } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router';

import { Box } from '@mui/material';

import Page from 'src/components/Page';
import AccessionsTable from 'src/components/seeds/database/AccessionsTable';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useProjects } from 'src/hooks/useProjects';
import { useLocalization } from 'src/providers/hooks';
import { useGetSeedBankSpeciesSummaryQuery } from 'src/queries/generated/seedBankSummary';
import { accessionState } from 'src/types/Accession';

import SpeciesAccessionSummary from './SpeciesAccessionSummary';
import SpeciesTimeInStatus from './SpeciesTimeInStatus';
import { ACCESSIONS_BY_SPECIES_PATH, INCLUDE_USED_UP_PARAM, speciesAccessionPath } from './speciesAccessionPaths';
import { useSpeciesAccessions } from './useSpeciesAccessions';

const SpeciesAccessionsView = (): JSX.Element => {
  const { speciesId } = useParams<{ speciesId: string }>();
  const { strings } = useLocalization();
  const { findSpeciesById, isInitialLoading } = useOrganizationSpecies();
  const species = findSpeciesById(Number(speciesId));
  const { currentData: speciesSummaryResponse } = useGetSeedBankSpeciesSummaryQuery(species?.id ?? 0, {
    skip: !species?.id,
  });
  const summary = speciesSummaryResponse?.summary;
  const { accessions, isFetching, refetch } = useSpeciesAccessions(species?.id);
  const { availableProjects } = useProjects();
  const [searchParams, setSearchParams] = useSearchParams();
  const includeUsedUpParam = searchParams.get(INCLUDE_USED_UP_PARAM);

  const accessionLink = useCallback(
    (id: string) => speciesAccessionPath(String(speciesId), id, includeUsedUpParam),
    [includeUsedUpParam, speciesId]
  );
  const onIncludeUsedUpChange = (include: boolean) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set(INCLUDE_USED_UP_PARAM, String(include));
        return next;
      },
      { replace: true }
    );
  };

  if (isInitialLoading) {
    return <Page isLoading />;
  }
  if (!species) {
    return <Navigate to={ACCESSIONS_BY_SPECIES_PATH} replace />;
  }

  const allUsedUp = !!accessions?.length && accessions.every((row) => accessionState(row) === 'Used Up');
  const includeUsedUp = includeUsedUpParam === 'true' || (includeUsedUpParam !== 'false' && allUsedUp);
  const title = species.commonName ? `${species.scientificName} (${species.commonName})` : species.scientificName;

  return (
    <Page
      contentStyle={{ display: 'block' }}
      crumbs={[{ name: strings.ACCESSIONS, to: ACCESSIONS_BY_SPECIES_PATH }]}
      hierarchicalCrumbs={false}
      title={title}
      titleComponent='h1'
      titleContainerStyle={{ paddingX: 3 }}
      titleStyle={{ fontSize: '20px', fontStyle: 'italic', marginTop: 3, paddingLeft: 0 }}
    >
      {summary?.timeInState && (
        <Box
          sx={{
            marginBottom: 3,
          }}
        >
          <SpeciesTimeInStatus timeInState={summary.timeInState} />
        </Box>
      )}
      {accessions && (
        <Box
          sx={{
            marginBottom: 3,
          }}
        >
          <SpeciesAccessionSummary accessions={accessions} />
        </Box>
      )}
      <AccessionsTable
        searchResults={accessions}
        isFetching={isFetching}
        projects={availableProjects}
        reloadData={() => void refetch()}
        speciesView={{ accessionLink, includeUsedUp, onIncludeUsedUpChange }}
      />
    </Page>
  );
};

export default SpeciesAccessionsView;
