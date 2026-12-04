import { useMemo } from 'react';

import { snakeCase } from 'lodash';

import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { ReportIndicatorsEventContext } from 'src/mixpanelEvents';
import { useOrganization, useUser } from 'src/providers';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import { User } from 'src/types/User';

const consoleRolePriority: User['globalRoles'] = ['Super-Admin', 'Accelerator Admin', 'TF Expert', 'Read Only'];

export const useReportIndicatorsAnalytics = (projectId: number, isParticipant: boolean) => {
  const trackEvent = useTrackEvent();
  const { user } = useUser();
  const { selectedOrganization } = useOrganization();
  const { currentData, isFetching } = useGetProjectQuery(projectId, { skip: isParticipant || !projectId });
  const orgId = isParticipant ? selectedOrganization?.id : currentData?.project.organizationId;
  const userId = user?.id;
  const role = isParticipant
    ? selectedOrganization?.role
    : consoleRolePriority.find((item) => user?.globalRoles.includes(item));
  const context = useMemo<ReportIndicatorsEventContext>(
    () => ({
      location: isParticipant ? 'forestry_view' : 'console',
      project_id: projectId,
      org_id: orgId,
      user_id: userId,
      user_role: role,
    }),
    [isParticipant, orgId, projectId, role, userId]
  );

  return { context, isProjectLoading: isFetching && !currentData, trackEvent };
};

export const getChangedFields = <T extends object>(before: Partial<NoInfer<T>>, after: T): string[] =>
  (Object.keys(after) as (keyof T)[])
    .filter((key) => (before[key] ?? '') !== (after[key] ?? ''))
    .map((key) => snakeCase(String(key)));
