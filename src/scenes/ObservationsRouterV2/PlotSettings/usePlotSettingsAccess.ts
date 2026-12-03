import { skipToken } from '@reduxjs/toolkit/query';

import { useFeatureEnabled } from 'src/features';
import { useGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import { useGetProjectQuery } from 'src/queries/generated/projects';

const usePlotSettingsAccess = (plantingSiteId: number) => {
  const enabled = useFeatureEnabled('Plot Selection Params');
  const siteArg =
    enabled && Number.isSafeInteger(plantingSiteId) && plantingSiteId > 0
      ? { id: plantingSiteId, includeZones: false }
      : skipToken;
  const { currentData: siteData, isFetching: isFetchingSite } = useGetPlantingSiteQuery(siteArg);
  const site = siteData?.site;
  const projectId = site?.projectId ?? undefined;
  const { currentData: projectData, isFetching: isFetchingProject } = useGetProjectQuery(projectId ?? skipToken);
  const project = projectData?.project;

  return {
    site,
    isLoading: (!site && isFetchingSite) || (projectId !== undefined && !project && isFetchingProject),
    canView: enabled && !!site && (projectId === undefined || (!!project && !project.phase)),
  };
};

export default usePlotSettingsAccess;
