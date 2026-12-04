import { useCallback, useMemo } from 'react';

import { snakeCase } from 'lodash';

import { getTableViewUserRole } from 'src/components/common/CurrentView/tableViewAnalytics';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS, ReportEventContext, ReportIndicatorType } from 'src/mixpanelEvents';
import { useOrganization, useUser } from 'src/providers';
import { useGetProjectQuery } from 'src/queries/generated/projects';

export const useReportEventContext = (projectId: number, isParticipant: boolean) => {
  const { user } = useUser();
  const { selectedOrganization } = useOrganization();
  const { currentData } = useGetProjectQuery(projectId, { skip: isParticipant || !projectId });
  const orgId = isParticipant ? selectedOrganization?.id : currentData?.project.organizationId;
  const userRole = getTableViewUserRole(!isParticipant, user, selectedOrganization?.role);

  return useMemo<ReportEventContext>(
    () => ({
      location: isParticipant ? 'forestry_view' : 'console',
      project_id: projectId,
      org_id: orgId,
      user_id: user?.id,
      user_role: userRole,
    }),
    [isParticipant, orgId, projectId, user?.id, userRole]
  );
};

export const getChangedFields = <T extends object>(previous: Partial<T> | undefined, next: T) =>
  (Object.keys(next) as (keyof T & string)[]).filter((key) => (previous?.[key] ?? '') !== (next[key] ?? ''));

export const useTrackIndicatorUpdate = (
  projectId: number,
  isParticipant: boolean,
  indicatorType: ReportIndicatorType
) => {
  const trackEvent = useTrackEvent();
  const context = useReportEventContext(projectId, isParticipant);
  return useCallback(
    <T extends object>(previous: Partial<T>, next: T) => {
      const changedFields = getChangedFields(previous, next)
        .filter((key) => key !== 'id' && key !== 'projectId')
        .map((key) => snakeCase(key));
      if (changedFields.length) {
        trackEvent(MIXPANEL_EVENTS.INDICATOR_UPDATED, {
          ...context,
          indicator_type: indicatorType,
          changed_fields: changedFields,
        });
      }
    },
    [context, indicatorType, trackEvent]
  );
};
