import React, { type JSX } from 'react';

import ReportPrintContent from 'src/components/AcceleratorReports/ReportPrintContent';
import { ReportExportSelection } from 'src/components/AcceleratorReports/reportExportSelection';
import { type ProgressIndicator, getReportName, reportExportPrefix } from 'src/components/AcceleratorReports/utils';
import PrintWindow from 'src/components/common/PrintWindow';
import useAcceleratorConsole from 'src/hooks/useAcceleratorConsole';
import useReportTargetPlanning from 'src/hooks/useReportTargetPlanning';
import { useLocalization } from 'src/providers';
import { AcceleratorReportPayload } from 'src/queries/generated/acceleratorReports';
import { PublishedReportPayload } from 'src/queries/generated/publishedReports';
import { isAcceleratorReport } from 'src/types/AcceleratorReport';

export type ReportPrintProps = {
  funderReportView?: boolean;
  /**
   * Which indicators to print. The caller decides, because that is where the audience lives: the
   * whole set for the working report, the publishable ones for a funder preview, and whatever the
   * published payload happens to carry for a funder.
   */
  indicators: ProgressIndicator[];
  isConsoleView?: boolean;
  nonPartner?: boolean;
  onClose: () => void;
  projectName?: string;
  report?: AcceleratorReportPayload | PublishedReportPayload;
  selection?: ReportExportSelection;
};

/** Opens the print window for a report the caller has already loaded. */
const ReportPrint = ({
  funderReportView,
  indicators,
  isConsoleView,
  nonPartner,
  onClose,
  projectName,
  report,
  selection,
}: ReportPrintProps): JSX.Element => {
  const { strings } = useLocalization();
  // the print window's title is what the browser offers as the PDF filename
  const { isAcceleratorRoute } = useAcceleratorConsole();
  const isWorkingReport = isAcceleratorReport(report);
  const { isLoading, yearByYear } = useReportTargetPlanning(
    indicators.length && isWorkingReport ? report.projectId : undefined,
    isWorkingReport ? undefined : report?.targetPlanningMethod
  );

  const prefix = reportExportPrefix(isAcceleratorRoute, !!funderReportView);
  const title = report
    ? `${prefix}${[projectName, getReportName(report)].filter(Boolean).join(' ')}`
    : `${prefix}${strings.REPORT}`;

  return (
    <PrintWindow onClose={onClose} ready={report !== undefined && !isLoading} title={title}>
      {report && (
        <ReportPrintContent
          funderReportView={funderReportView}
          indicators={indicators}
          isConsoleView={isConsoleView}
          nonPartner={nonPartner}
          projectId={report.projectId}
          projectName={projectName}
          report={report}
          selection={selection}
          showLifetimeProgress={!isLoading && !yearByYear}
        />
      )}
    </PrintWindow>
  );
};

export default ReportPrint;
