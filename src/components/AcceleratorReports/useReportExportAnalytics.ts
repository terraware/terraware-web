import { useCallback } from 'react';

import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS, ReportExportEventContext, ReportExportEventProperties } from 'src/mixpanelEvents';
import { useOrganization, useUser } from 'src/providers';
import { AcceleratorReport, PublishedReport, isAcceleratorReport } from 'src/types/AcceleratorReport';
import { Project } from 'src/types/Project';
import { User } from 'src/types/User';

import { ReportExportSection, ReportExportSelection } from './reportExportSelection';

const sectionNames: Record<ReportExportSection, string> = {
  status: 'status',
  projectHealth: 'Project Health',
  highlights: 'Highlights',
  progress: 'Progress',
  achievements: 'Achievements',
  challenges: 'Challenges and Mitigation Plan',
  financialSummaries: 'Financial Summaries',
  additionalComments: 'Additional Comments',
};

const consoleRoles: User['globalRoles'] = ['Super-Admin', 'Accelerator Admin', 'TF Expert', 'Read Only'];

export const getReportPartnerStatus = (project?: Pick<Project, 'phase'>): ReportExportEventContext['partner_status'] =>
  project ? (project.phase ? 'partner' : 'non_partner') : undefined;

export const useReportExportAnalytics = (
  location: ReportExportEventContext['location'],
  report: AcceleratorReport | PublishedReport | undefined,
  indicatorCount: number,
  organizationId?: number,
  partnerStatus?: ReportExportEventContext['partner_status']
) => {
  const trackEvent = useTrackEvent();
  const { user } = useUser();
  const { selectedOrganization } = useOrganization();
  const projectId = report?.projectId;
  const reportStatus = report ? (isAcceleratorReport(report) ? report.status : 'Approved') : undefined;
  const userId = user?.id;
  const userRole =
    location === 'forestry_view'
      ? selectedOrganization?.role
      : location === 'console'
        ? consoleRoles.find((role) => user?.globalRoles.includes(role))
        : user?.userType;

  const trackSelectionStarted = useCallback(() => {
    if (projectId !== undefined) {
      trackEvent(MIXPANEL_EVENTS.REPORT_EXPORT_SELECTION_STARTED, {
        location,
        ...(partnerStatus && { partner_status: partnerStatus }),
        project_id: projectId,
        org_id: organizationId,
        user_id: userId,
        user_role: userRole,
      });
    }
  }, [location, organizationId, partnerStatus, projectId, trackEvent, userId, userRole]);
  const trackExport = useCallback(
    (format: 'csv' | 'pdf', selection?: ReportExportSelection) => {
      if (projectId === undefined || !reportStatus) {
        return;
      }
      const properties: ReportExportEventProperties = {
        location,
        ...(partnerStatus && { partner_status: partnerStatus }),
        project_id: projectId,
        org_id: organizationId,
        user_id: userId,
        user_role: userRole,
        report_status: reportStatus,
        export_type: selection ? 'selected' : 'all',
        indicators_selected_count: selection?.indicatorKeys.size ?? indicatorCount,
        indicators_total_count: indicatorCount,
        ...(selection && {
          sections_included: [...selection.sections]
            .filter((section) => format !== 'csv' || section !== 'projectHealth')
            .map((section) => sectionNames[section]),
        }),
      };
      trackEvent(MIXPANEL_EVENTS.REPORT_DOWNLOADED, { report_type: 'accelerator_report', format, ...properties });
    },
    [indicatorCount, location, organizationId, partnerStatus, projectId, reportStatus, trackEvent, userId, userRole]
  );
  return { trackExport, trackSelectionStarted };
};
