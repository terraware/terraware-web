import { type JSX, ReactNode, useCallback, useEffect, useMemo } from 'react';
import { useParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';

import AcceleratorReportStatusBadge from 'src/components/AcceleratorReports/AcceleratorReportStatusBadge';
import AchievementsBox from 'src/components/AcceleratorReports/AchievementsBox';
import AdditionalCommentsBox from 'src/components/AcceleratorReports/AdditionalCommentsBox';
import ChallengesMitigationBox from 'src/components/AcceleratorReports/ChallengesMitigationBox';
import FinancialSummariesBox from 'src/components/AcceleratorReports/FinancialSummaryBox';
import HighlightsBox from 'src/components/AcceleratorReports/HighlightsBox';
import IndicatorProgressSection from 'src/components/AcceleratorReports/IndicatorProgressSection';
import ProjectHealthBar from 'src/components/AcceleratorReports/ProjectHealthBar';
import ReportDropdown, { ReportOption } from 'src/components/AcceleratorReports/ReportDropdown';
import ReportEmptyState from 'src/components/AcceleratorReports/ReportEmptyState';
import { ReportExportBanner } from 'src/components/AcceleratorReports/ReportExportSelectionControls';
import ReportMessages from 'src/components/AcceleratorReports/ReportMessages';
import ReportStatusExportRow from 'src/components/AcceleratorReports/ReportStatusExportRow';
import { getReportName } from 'src/components/AcceleratorReports/utils';
import Card from 'src/components/common/Card';
import { APP_PATHS } from 'src/constants';
import { SCROLL_ANCHOR } from 'src/hooks/useScrollRestoration';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { AcceleratorReportPayload, useListAcceleratorReportsQuery } from 'src/queries/generated/acceleratorReports';

type AcceleratorReportTabV2Props = {
  active?: boolean;
  exportActions?: ReactNode;
  nonPartner?: boolean;
  onClearAll: () => void;
  onSelectAll: () => void;
  projectId?: number;
  report?: AcceleratorReportPayload;
};

const AcceleratorReportTabV2 = ({
  active,
  exportActions,
  nonPartner,
  onClearAll,
  onSelectAll,
  projectId,
  report: selectedReport,
}: AcceleratorReportTabV2Props): JSX.Element => {
  const theme = useTheme();
  const trackEvent = useTrackEvent();
  const navigate = useSyncNavigate();
  const pathParams = useParams<{ reportId?: string }>();

  const pathReportId = Number(pathParams.reportId) || undefined;

  const selectReport = useCallback(
    (reportId: number, replace = false) => navigate(`${APP_PATHS.REPORTS}/${reportId}`, { replace }),
    [navigate]
  );

  const listReportsResponse = useListAcceleratorReportsQuery(projectId === undefined ? skipToken : { projectId });

  const reports = useMemo<ReportOption[]>(
    () =>
      listReportsResponse.currentData?.reports.map((report) => ({
        reportId: report.id,
        title: getReportName(report) ?? '',
      })) ?? [],
    [listReportsResponse.currentData]
  );

  const resolvedReportId = useMemo(
    () => reports.find((report) => report.reportId === pathReportId)?.reportId ?? reports[0]?.reportId,
    [pathReportId, reports]
  );

  // the reports path has no report of its own, so send it to the latest one
  useEffect(() => {
    if (active && resolvedReportId !== undefined && pathReportId !== resolvedReportId) {
      selectReport(resolvedReportId, true);
    }
  }, [active, pathReportId, resolvedReportId, selectReport]);

  useEffect(() => {
    if (active && resolvedReportId !== undefined) {
      trackEvent(MIXPANEL_EVENTS.REPORT_VIEWED, { viewer_persona: 'forester' });
    }
  }, [active, resolvedReportId, trackEvent]);

  const isEmpty = listReportsResponse.currentData !== undefined && reports.length === 0;

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, marginTop: theme.spacing(3) }}>
      {isEmpty ? (
        <ReportEmptyState />
      ) : (
        <>
          <Box
            {...{ [SCROLL_ANCHOR]: 'reportTitle' }}
            sx={{
              alignItems: 'center',
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: theme.spacing(3),
            }}
          >
            {exportActions && selectedReport ? (
              <>
                <Typography
                  sx={{
                    fontSize: '24px',
                    fontWeight: 600,
                  }}
                >
                  {getReportName(selectedReport)}
                </Typography>
                {exportActions}
              </>
            ) : (
              <>
                <ReportDropdown onChange={selectReport} reports={reports} selectedReportId={resolvedReportId} />
                {selectedReport && (
                  <AcceleratorReportStatusBadge status={selectedReport.status} nonPartner={nonPartner} />
                )}
              </>
            )}
          </Box>

          {exportActions && <ReportExportBanner onSelectAll={onSelectAll} onClearAll={onClearAll} />}

          {resolvedReportId !== undefined && <ReportMessages reportId={resolvedReportId} />}

          {exportActions && selectedReport && (
            <ReportStatusExportRow status={selectedReport.status} nonPartner={nonPartner} />
          )}

          <ProjectHealthBar reportId={resolvedReportId} />

          {projectId !== undefined && (
            <HighlightsBox key={resolvedReportId} projectId={projectId} report={selectedReport} />
          )}

          <IndicatorProgressSection reportId={resolvedReportId} />

          {projectId !== undefined && (
            <>
              <AchievementsBox projectId={projectId} report={selectedReport} />

              <ChallengesMitigationBox projectId={projectId} report={selectedReport} />

              <FinancialSummariesBox projectId={projectId} report={selectedReport} />

              <AdditionalCommentsBox projectId={projectId} report={selectedReport} />
            </>
          )}
        </>
      )}
    </Card>
  );
};

export default AcceleratorReportTabV2;
