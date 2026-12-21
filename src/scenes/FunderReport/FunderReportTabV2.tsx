import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import FunderReportContentV2 from 'src/components/AcceleratorReports/FunderReportContentV2';
import ReportDropdown, { REPORT_TITLE_STYLE, ReportOption } from 'src/components/AcceleratorReports/ReportDropdown';
import ReportEmptyState from 'src/components/AcceleratorReports/ReportEmptyState';
import { ReportExportContext } from 'src/components/AcceleratorReports/ReportExportCheckbox';
import ReportExportMenu from 'src/components/AcceleratorReports/ReportExportMenu';
import {
  ReportExportActions,
  ReportExportBanner,
} from 'src/components/AcceleratorReports/ReportExportSelectionControls';
import ReportPrint from 'src/components/AcceleratorReports/ReportPrint';
import { ReportExportSelection } from 'src/components/AcceleratorReports/reportExportSelection';
import useExportReportCsv from 'src/components/AcceleratorReports/useExportReportCsv';
import { useReportExport } from 'src/components/AcceleratorReports/useReportExport';
import { getReportPartnerStatus } from 'src/components/AcceleratorReports/useReportExportAnalytics';
import { getPublishedProgressIndicators, getReportName } from 'src/components/AcceleratorReports/utils';
import Card from 'src/components/common/Card';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import { useListPublishedReportsQuery } from 'src/queries/generated/publishedReports';
import useQuery from 'src/utils/useQuery';

type FunderReportTabV2Props = {
  onViewQuarterlyHighlights?: () => void;
  projectHighlightPhotoValueId?: number;
  selectedProjectId: number;
};

const FunderReportTabV2 = ({
  onViewQuarterlyHighlights,
  projectHighlightPhotoValueId,
  selectedProjectId,
}: FunderReportTabV2Props): JSX.Element => {
  const theme = useTheme();
  const trackEvent = useTrackEvent();
  const query = useQuery();
  const { exportFunderReport } = useExportReportCsv();

  const [selectedReportId, setSelectedReportId] = useState<number | undefined>(
    Number(query.get('reportId')) || undefined
  );
  const { currentData: listPublishedReportsData } = useListPublishedReportsQuery(selectedProjectId);
  const { currentData: projectData } = useGetProjectQuery(selectedProjectId);

  const reports = useMemo<ReportOption[]>(
    () =>
      listPublishedReportsData?.reports.map((report) => ({
        reportId: report.reportId,
        title: getReportName(report) ?? '',
      })) ?? [],
    [listPublishedReportsData]
  );

  const resolvedReportId = useMemo(
    () => reports.find((report) => report.reportId === selectedReportId)?.reportId ?? reports[0]?.reportId,
    [reports, selectedReportId]
  );

  useEffect(() => {
    if (resolvedReportId !== undefined) {
      trackEvent(MIXPANEL_EVENTS.REPORT_VIEWED, { viewer_persona: 'funder' });
    }
  }, [resolvedReportId, trackEvent]);

  const selectedReport = useMemo(
    () => listPublishedReportsData?.reports.find((report) => report.reportId === resolvedReportId),
    [listPublishedReportsData, resolvedReportId]
  );

  const indicators = useMemo(() => getPublishedProgressIndicators(selectedReport), [selectedReport]);
  const onCsv = useCallback(
    async (csvSelection?: ReportExportSelection) => {
      if (resolvedReportId !== undefined) {
        return exportFunderReport({
          projectId: selectedProjectId,
          reportId: resolvedReportId,
          selection: csvSelection,
        });
      }
      return false;
    },
    [exportFunderReport, resolvedReportId, selectedProjectId]
  );
  const exporting = useReportExport(
    'funder_portal',
    selectedReport,
    indicators,
    resolvedReportId,
    projectData?.project.organizationId,
    onCsv,
    getReportPartnerStatus(projectData?.project)
  );
  const { printing, selection } = exporting;

  const isEmpty = listPublishedReportsData !== undefined && reports.length === 0;

  if (isEmpty) {
    return (
      <Card style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, marginTop: theme.spacing(3) }}>
        <ReportEmptyState />
      </Card>
    );
  }

  return (
    <>
      {printing && (
        <ReportPrint
          key={printing.id}
          funderReportView
          indicators={printing.indicators}
          onClose={exporting.stopPrinting}
          projectName={selectedReport?.projectName}
          report={printing.report}
          selection={printing.selection}
        />
      )}

      <ReportExportContext.Provider value={exporting.exportContext}>
        <FunderReportContentV2
          header={
            <>
              <Box
                sx={{
                  alignItems: 'center',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                {selection && selectedReport ? (
                  <Typography sx={REPORT_TITLE_STYLE}>{getReportName(selectedReport)}</Typography>
                ) : (
                  <ReportDropdown
                    onChange={setSelectedReportId}
                    reports={reports}
                    selectedReportId={resolvedReportId}
                  />
                )}
                {selection ? (
                  <ReportExportActions
                    disabled={!selection.sections.size}
                    onCancel={exporting.cancelSelection}
                    onCsv={exporting.exportCsv}
                    onPrint={exporting.startPrinting}
                  />
                ) : (
                  <ReportExportMenu
                    disabled={!selectedReport}
                    onExport={exporting.exportCsv}
                    onPrint={exporting.startPrinting}
                    onSelectWhatToExport={exporting.beginSelection}
                  />
                )}
              </Box>
              {selection && (
                <Box
                  sx={{
                    marginTop: 3,
                  }}
                >
                  <ReportExportBanner onSelectAll={exporting.selectAll} onClearAll={exporting.clearAll} />
                </Box>
              )}
            </>
          }
          indicators={indicators}
          onViewQuarterlyHighlights={onViewQuarterlyHighlights}
          projectHighlightPhotoValueId={projectHighlightPhotoValueId}
          projectId={selectedProjectId}
          report={selectedReport}
        />
      </ReportExportContext.Provider>
    </>
  );
};

export default FunderReportTabV2;
