import React, { type JSX, useMemo } from 'react';

import { Box, useTheme } from '@mui/material';

import AcceleratorReportTargetsTable from 'src/components/AcceleratorReports/AcceleratorReportTargetsTable';
import Card from 'src/components/common/Card';
import SegmentControl, { SegmentOption } from 'src/components/common/SegmentControl';
import EmptyStateContent from 'src/components/emptyStatePages/EmptyStateContent';
import useBoolean from 'src/hooks/useBoolean';
import { useLocalization, useUser } from 'src/providers';
import { isReportingPartner } from 'src/scenes/Reports/useReportingProjects';

import { useAcceleratorProjectData } from '../AcceleratorProjectContext';
import EditSettings from './EditSettings';
import ReportTabV2 from './ReportTabV2';
import ReportsSettings from './ReportsSettings';
import { useReportEventContext } from './reportAnalytics';
import useReportConfigStatus from './useReportConfigStatus';

export type ReportsSegment = 'reports' | 'targets' | 'indicators';

export const SEGMENT_PATHS: Record<ReportsSegment, string> = {
  reports: '',
  targets: '/targets',
  indicators: '/indicators',
};

type ReportsContentProps = {
  onChangeSegment: (segment: ReportsSegment) => void;
  onSelectReport?: (reportId: number, replace?: boolean) => void;
  segment: ReportsSegment;
  selectedReportId?: number;
};

const ReportsContent = ({
  onChangeSegment,
  onSelectReport,
  segment,
  selectedReportId,
}: ReportsContentProps): JSX.Element | null => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const { projectId, project, acceleratorProject } = useAcceleratorProjectData();
  const { isAllowed } = useUser();
  const canEditSettings = isAllowed('UPDATE_REPORTS_SETTINGS');
  const { needsSetup, loadingConfig } = useReportConfigStatus(projectId);
  const [settingsOpen, , openSettings, closeSettings] = useBoolean(false);
  const analytics = useReportEventContext(projectId, false);
  const dateOnly =
    !!(project || acceleratorProject) && !isReportingPartner(project?.phase ?? acceleratorProject?.phase);

  const segments = useMemo<SegmentOption<ReportsSegment>[]>(
    () => [
      { id: 'reports', label: strings.REPORTS },
      { id: 'targets', label: strings.TARGETS },
      { id: 'indicators', label: strings.INDICATORS },
    ],
    [strings]
  );

  if (loadingConfig) {
    return null;
  }

  if (needsSetup) {
    return (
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
    );
  }

  // each segment puts this at the top of its own card, so the selector sits on the same white surface
  const header = <SegmentControl segments={segments} selected={segment} onChange={onChangeSegment} />;

  return (
    <Box display='flex' flexDirection='column' flexGrow={1} width='100%'>
      {segment === 'reports' && (
        <ReportTabV2 active header={header} onSelectReport={onSelectReport} selectedReportId={selectedReportId} />
      )}

      {segment === 'targets' && (
        <Card style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          <Box marginBottom={theme.spacing(3)}>{header}</Box>
          <AcceleratorReportTargetsTable />
        </Card>
      )}

      {segment === 'indicators' && <ReportsSettings header={header} />}
    </Box>
  );
};

export default ReportsContent;
