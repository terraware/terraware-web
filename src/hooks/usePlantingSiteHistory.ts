import { useEffect, useMemo } from 'react';

import { useLazyGetPlantingSiteHistoryQuery } from 'src/queries/generated/plantingSites';

type UsePlantingSiteHistoryProps = {
  plantingSiteId?: number;
  plantingSiteHistoryId?: number;
};

const usePlantingSiteHistory = ({ plantingSiteId, plantingSiteHistoryId }: UsePlantingSiteHistoryProps) => {
  const [getPlantingSiteHistory, { currentData: plantingSiteHistoryResponse, isFetching: isLoading }] =
    useLazyGetPlantingSiteHistoryQuery();

  const plantingSiteHistory = useMemo(() => {
    const site = plantingSiteHistoryResponse?.site;
    return site && site.plantingSiteId === plantingSiteId && site.id === plantingSiteHistoryId ? site : undefined;
  }, [plantingSiteHistoryResponse?.site, plantingSiteId, plantingSiteHistoryId]);

  useEffect(() => {
    if (plantingSiteId && plantingSiteHistoryId) {
      void getPlantingSiteHistory(
        {
          id: plantingSiteId,
          historyId: plantingSiteHistoryId,
        },
        true
      );
    }
  }, [getPlantingSiteHistory, plantingSiteHistoryId, plantingSiteId]);

  return {
    isLoading,
    plantingSiteHistory,
  };
};

export default usePlantingSiteHistory;
