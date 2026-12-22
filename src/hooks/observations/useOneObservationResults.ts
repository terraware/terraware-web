import { useEffect } from 'react';

import { API_PULL_INTERVAL } from 'src/constants';
import { useLazyGetObservationResultsQuery } from 'src/queries/generated/observations';
import { hasPendingResults } from 'src/utils/observation';

import { ObservationDepth } from './types';

type UseGetOneObservationResultsArgs = {
  observationId: number | undefined;
  depth?: ObservationDepth;
};

const useGetOneObservationResults = ({ observationId, depth }: UseGetOneObservationResultsArgs) => {
  const [getObservationResults, result] = useLazyGetObservationResultsQuery();

  useEffect(() => {
    if (observationId !== undefined) {
      void getObservationResults({ observationId, depth });
    }
  }, [depth, getObservationResults, observationId]);

  useEffect(() => {
    if (result.isFetching || !result.originalArgs || !hasPendingResults(result.data?.observation)) {
      return;
    }
    const args = result.originalArgs;
    const timer = setTimeout(() => void getObservationResults(args), API_PULL_INTERVAL);
    return () => clearTimeout(timer);
  }, [getObservationResults, result.data, result.isFetching, result.originalArgs]);

  return result;
};

export default useGetOneObservationResults;
