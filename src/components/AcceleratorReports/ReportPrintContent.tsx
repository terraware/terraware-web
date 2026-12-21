import { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import AcceleratorReportStatusBadge from 'src/components/AcceleratorReports/AcceleratorReportStatusBadge';
import AchievementsBox from 'src/components/AcceleratorReports/AchievementsBox';
import AdditionalCommentsBox from 'src/components/AcceleratorReports/AdditionalCommentsBox';
import ChallengesMitigationBox from 'src/components/AcceleratorReports/ChallengesMitigationBox';
import FinancialSummariesBox from 'src/components/AcceleratorReports/FinancialSummaryBox';
import HighlightsBox from 'src/components/AcceleratorReports/HighlightsBox';
import { IndicatorProgressSectionContent } from 'src/components/AcceleratorReports/IndicatorProgressSection';
import { ProjectHealthBarContent } from 'src/components/AcceleratorReports/ProjectHealthBar';
import {
  ReportExportSelection,
  getExportProgressIndicators,
  includesReportExportSection,
} from 'src/components/AcceleratorReports/reportExportSelection';
import { type ProgressIndicator, getReportName } from 'src/components/AcceleratorReports/utils';
import { AcceleratorReportPayload } from 'src/queries/generated/acceleratorReports';
import { PublishedReportPayload } from 'src/queries/generated/publishedReports';
import { isAcceleratorReport } from 'src/types/AcceleratorReport';

export type ReportPrintContentProps = {
  funderReportView?: boolean;
  indicators: ProgressIndicator[];
  isConsoleView?: boolean;
  nonPartner?: boolean;
  projectId: number;
  projectName?: string;
  report: AcceleratorReportPayload | PublishedReportPayload;
  selection?: ReportExportSelection;
  showLifetimeProgress?: boolean;
};

const ReportPrintContent = ({
  funderReportView,
  indicators,
  isConsoleView,
  nonPartner,
  projectId,
  projectName,
  report,
  selection,
  showLifetimeProgress,
}: ReportPrintContentProps): JSX.Element => {
  const theme = useTheme();

  const year = report.startDate ? Number(report.startDate.split('-')[0]) : undefined;

  const sectionProps = { canEdit: false, printMode: true, projectId, report } as const;
  const exportedIndicators = getExportProgressIndicators(indicators, selection);

  return (
    <Box
      sx={{
        padding: theme.spacing(0, 3, 3),
      }}
    >
      <Box
        sx={{
          alignItems: 'flex-start',
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: theme.spacing(3),
          paddingTop: theme.spacing(3),
        }}
      >
        <Box>
          {projectName && (
            <Typography
              sx={{
                fontSize: '24px',
                fontWeight: 600,
                lineHeight: '32px',
              }}
            >
              {projectName}
            </Typography>
          )}

          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '20px',
              lineHeight: '28px',
            }}
          >
            {getReportName(report)}
          </Typography>
        </Box>

        {/* a published report has no review status; it is by definition approved */}
        {isAcceleratorReport(report) && (funderReportView || includesReportExportSection(selection, 'status')) && (
          <AcceleratorReportStatusBadge status={report.status} nonPartner={nonPartner} />
        )}
      </Box>

      {includesReportExportSection(selection, 'projectHealth') && (
        <Box className='print-section'>
          <ProjectHealthBarContent indicators={exportedIndicators} />
        </Box>
      )}

      {includesReportExportSection(selection, 'highlights') && (
        <Box className='print-section'>
          <HighlightsBox {...sectionProps} />
        </Box>
      )}

      {/* each row marks itself as unbreakable, so the section as a whole is free to span pages */}
      <IndicatorProgressSectionContent
        funderReportView={funderReportView}
        indicators={exportedIndicators}
        isConsoleView={isConsoleView}
        printMode
        quarter={report.quarter}
        showLifetimeProgress={showLifetimeProgress}
        year={year}
      />

      {includesReportExportSection(selection, 'achievements') && (
        <Box className='print-section'>
          <AchievementsBox {...sectionProps} />
        </Box>
      )}

      {includesReportExportSection(selection, 'challenges') && (
        <Box className='print-section'>
          <ChallengesMitigationBox {...sectionProps} />
        </Box>
      )}

      {includesReportExportSection(selection, 'financialSummaries') && (
        <Box className='print-section'>
          <FinancialSummariesBox {...sectionProps} />
        </Box>
      )}

      {includesReportExportSection(selection, 'additionalComments') && (
        <Box className='print-section'>
          <AdditionalCommentsBox {...sectionProps} />
        </Box>
      )}
    </Box>
  );
};

export default ReportPrintContent;
