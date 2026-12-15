import { skipToken } from '@reduxjs/toolkit/query';

import { useFeatureEnabled } from 'src/features';
import { useOrganization } from 'src/providers';
import { useGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import { isAdmin } from 'src/utils/organization';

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
  const { selectedOrganization } = useOrganization();
  const canView = enabled && !!site && (projectId === undefined || (!!project && !project.phase));
  const canEdit =
    canView &&
    isAdmin(selectedOrganization) &&
    selectedOrganization.id === site?.organizationId &&
    selectedOrganization.role !== 'Terraformation Contact';

  return {
    site,
    isLoading: (!site && isFetchingSite) || (projectId !== undefined && !project && isFetchingProject),
    canView,
    canEdit,
  };
};

export default usePlotSettingsAccess;
