import React, { useCallback, useMemo } from 'react';
import { useParams } from 'react-router';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import EmptyStateContent from 'src/components/emptyStatePages/EmptyStateContent';
import { APP_PATHS } from 'src/constants';
import useBoolean from 'src/hooks/useBoolean';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useUser } from 'src/providers';
import { useListAcceleratorReportConfigQuery } from 'src/queries/generated/acceleratorReports';
import { isReportingPartner } from 'src/scenes/Reports/useReportingProjects';

import { useAcceleratorProjectData } from '../AcceleratorProjectContext';
import { ConsoleReportExportProvider } from './ConsoleReportExport';
import EditSettings from './EditSettings';
import ReportActions from './ReportActions';
import ReportsContent, { ReportsSegment, SEGMENT_PATHS } from './ReportsContent';
import { useReportEventContext } from './reportAnalytics';
import useResolvedReportId from './useResolvedReportId';

type ReportsSegmentedViewProps = {
  tab?: string;
};

const ReportsSegmentedView = ({ tab }: ReportsSegmentedViewProps) => {
  const { crumbs, acceleratorProject, project } = useAcceleratorProjectData();
  const navigate = useSyncNavigate();
  const { strings } = useLocalization();
  const pathParams = useParams<{ projectId: string; reportId?: string }>();

  const projectId = Number(pathParams.projectId);
  const { isAllowed } = useUser();
  const canEditSettings = isAllowed('UPDATE_REPORTS_SETTINGS');
  const { currentData, isFetching } = useListAcceleratorReportConfigQuery(projectId);
  const needsSetup = currentData?.configs.length === 0;
  const loadingConfig = isFetching && !currentData;
  const [settingsOpen, , openSettings, closeSettings] = useBoolean(false);
  const analytics = useReportEventContext(projectId, false);
  const dateOnly =
    !!(project || acceleratorProject) && !isReportingPartner(project?.phase ?? acceleratorProject?.phase);

  const resolvedReportId = useResolvedReportId(projectId, Number(pathParams.reportId) || undefined);

  // the routes predate the segment control, so 'settings' is the indicators segment
  const segment: ReportsSegment = tab === 'targets' ? 'targets' : tab === 'settings' ? 'indicators' : 'reports';

  const reportsPath = APP_PATHS.ACCELERATOR_PROJECT_REPORTS.replace(':projectId', pathParams.projectId ?? '');

  const onChangeSegment = useCallback(
    (newSegment: ReportsSegment) => navigate(`${reportsPath}${SEGMENT_PATHS[newSegment]}`),
    [navigate, reportsPath]
  );

  const pageCrumbs = useMemo(
    () => [
      ...crumbs,
      {
        name: acceleratorProject?.dealName || project?.name || '',
        to: APP_PATHS.ACCELERATOR_PROJECT_VIEW.replace(':projectId', acceleratorProject?.projectId.toString() || ''),
      },
    ],
    [acceleratorProject, crumbs, project]
  );

  return (
    <ConsoleReportExportProvider reportId={segment === 'reports' ? resolvedReportId : undefined}>
      <Page
        hierarchicalCrumbs={false}
        crumbs={pageCrumbs}
        rightComponent={
          !needsSetup && !loadingConfig && segment === 'reports' && resolvedReportId !== undefined ? (
            <ReportActions projectId={projectId} reportId={resolvedReportId} />
          ) : undefined
        }
        rightComponentGridSize={6}
        stickyHeader
        title={strings.REPORTS}
        titleStyle={{ paddingTop: '16px' }}
      >
        {needsSetup ? (
          <Card>
            <EmptyStateContent
              title={strings.THIS_PROJECT_HAS_NO_REPORTS}
              subtitle={canEditSettings ? strings.REPORTS_PRE_SETUP_SUBTITLE_2 : []}
              buttonText={strings.REPORTS_SETUP_CTA}
              onClickButton={canEditSettings ? openSettings : undefined}
            />
            {canEditSettings && settingsOpen && (
              <EditSettings analytics={analytics} dateOnly={dateOnly} onClose={closeSettings} projectId={projectId} />
            )}
          </Card>
        ) : (
          !loadingConfig && <ReportsContent onChangeSegment={onChangeSegment} segment={segment} />
        )}
      </Page>
    </ConsoleReportExportProvider>
  );
};

export default ReportsSegmentedView;
