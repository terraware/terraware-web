import { useEffect } from 'react';

import { API_PULL_INTERVAL } from 'src/constants';
import { ALL_PLANTING_SITES, type PlantingSiteId } from 'src/hooks/useStickyPlantingSiteId';
import { useLazyListObservationResultsQuery } from 'src/queries/generated/observations';
import { ObservationState } from 'src/types/Observations';
import { hasPendingResults } from 'src/utils/observation';

import { ObservationDepth } from './types';

type UseListObservationResultsArgs = {
  organizationId: number | undefined;
  plantingSiteId?: PlantingSiteId;
  depth?: ObservationDepth;
  isAdHoc?: boolean;
  state?: ObservationState[];
  limit?: number;
};

const useListObservationResults = ({
  organizationId,
  plantingSiteId,
  depth,
  isAdHoc,
  state,
  limit,
}: UseListObservationResultsArgs) => {
  const [listObservationResults, result] = useLazyListObservationResultsQuery();

  // Listing results for 'all' planting sites means querying with no site filter.
  const plantingSiteIdFilter = plantingSiteId === ALL_PLANTING_SITES ? undefined : plantingSiteId;

  useEffect(() => {
    if (organizationId !== undefined) {
      void listObservationResults(
        { organizationId, plantingSiteId: plantingSiteIdFilter, depth, isAdHoc, state, limit },
        true
      );
    }
  }, [depth, isAdHoc, limit, listObservationResults, organizationId, plantingSiteIdFilter, state]);

  useEffect(() => {
    if (result.isFetching || !result.originalArgs || !result.data?.observations.some(hasPendingResults)) {
      return;
    }
    const args = result.originalArgs;
    const timer = setTimeout(() => void listObservationResults(args), API_PULL_INTERVAL);
    return () => clearTimeout(timer);
  }, [listObservationResults, result.data, result.isFetching, result.originalArgs]);

  return result;
};

export default useListObservationResults;
