import { type JSX, type ReactNode, useContext, useMemo } from 'react';

import { Box, useTheme } from '@mui/material';

import AchievementsBox from 'src/components/AcceleratorReports/AchievementsBox';
import AdditionalCommentsBox from 'src/components/AcceleratorReports/AdditionalCommentsBox';
import ChallengesMitigationBox from 'src/components/AcceleratorReports/ChallengesMitigationBox';
import FinancialSummariesBox from 'src/components/AcceleratorReports/FinancialSummaryBox';
import HighlightsBox from 'src/components/AcceleratorReports/HighlightsBox';
import { ProjectIndicatorProgressSection } from 'src/components/AcceleratorReports/IndicatorProgressSection';
import { ProjectHealthBarContent } from 'src/components/AcceleratorReports/ProjectHealthBar';
import QuarterlyHighlightsBox from 'src/components/AcceleratorReports/QuarterlyHighlightsBox';
import { ReportExportContext } from 'src/components/AcceleratorReports/ReportExportCheckbox';
import { ProgressIndicator } from 'src/components/AcceleratorReports/utils';
import Card from 'src/components/common/Card';
import { AcceleratorReportPayload } from 'src/queries/generated/acceleratorReports';
import { PublishedReportPayload } from 'src/queries/generated/publishedReports';
import { isAcceleratorReport } from 'src/types/AcceleratorReport';

export type FunderReportContentV2Props = {
  /** the report selector in the funder portal, or a static report name in the console preview */
  header?: ReactNode;
  indicators: ProgressIndicator[];
  onViewQuarterlyHighlights?: () => void;
  projectId: number;
  projectHighlightPhotoValueId?: number;
  report?: AcceleratorReportPayload | PublishedReportPayload;
};

const FunderReportContentV2 = ({
  header,
  indicators,
  onViewQuarterlyHighlights,
  projectId,
  projectHighlightPhotoValueId,
  report,
}: FunderReportContentV2Props): JSX.Element => {
  const theme = useTheme();
  const isWorkingReport = isAcceleratorReport(report);
  const exportContext = useContext(ReportExportContext);

  // the highlights box holds its own copy of the text, so it is remounted when the report changes
  const reportKey = useMemo(
    () => (report === undefined ? undefined : isAcceleratorReport(report) ? report.id : report.reportId),
    [report]
  );

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, marginTop: theme.spacing(3) }}>
      {header !== undefined && (
        <Box
          sx={{
            marginBottom: theme.spacing(3),
          }}
        >
          {header}
        </Box>
      )}

      <ProjectHealthBarContent indicators={indicators} />

      <HighlightsBox key={reportKey} projectId={projectId} report={report} />

      <ProjectIndicatorProgressSection
        funderReportView
        indicators={indicators}
        projectId={isWorkingReport ? report.projectId : undefined}
        publishedMethod={isWorkingReport ? undefined : report?.targetPlanningMethod}
        quarter={report?.quarter}
        year={report?.startDate ? Number(report.startDate.split('-')[0]) : undefined}
      />

      <AchievementsBox projectId={projectId} report={report} />

      <ChallengesMitigationBox projectId={projectId} report={report} />

      <FinancialSummariesBox projectId={projectId} report={report} />

      <AdditionalCommentsBox projectId={projectId} report={report} />

      {onViewQuarterlyHighlights && !exportContext && (
        <QuarterlyHighlightsBox
          onViewHighlights={onViewQuarterlyHighlights}
          projectId={projectId}
          projectHighlightPhotoValueId={projectHighlightPhotoValueId}
          report={report}
        />
      )}
    </Card>
  );
};

export default FunderReportContentV2;
