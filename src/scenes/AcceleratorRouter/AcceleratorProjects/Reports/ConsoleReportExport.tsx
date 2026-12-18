import { ReactNode, createContext, useCallback, useContext, useMemo } from 'react';

import { ReportExportContext } from 'src/components/AcceleratorReports/ReportExportCheckbox';
import ReportPrint from 'src/components/AcceleratorReports/ReportPrint';
import { ReportExportSelection } from 'src/components/AcceleratorReports/reportExportSelection';
import useExportReportCsv from 'src/components/AcceleratorReports/useExportReportCsv';
import { useReportExport } from 'src/components/AcceleratorReports/useReportExport';
import { getReportPartnerStatus } from 'src/components/AcceleratorReports/useReportExportAnalytics';
import { getProgressIndicators } from 'src/components/AcceleratorReports/utils';
import useOneAcceleratorReport from 'src/hooks/useOneAcceleratorReport';
import { isReportingPartner } from 'src/scenes/Reports/useReportingProjects';

import { useAcceleratorProjectData } from '../AcceleratorProjectContext';

const ConsoleReportExportContext = createContext<ReturnType<typeof useReportExport> | undefined>(undefined);
ConsoleReportExportContext.displayName = 'ConsoleReportExportContext';

export const useConsoleReportExport = () => useContext(ConsoleReportExportContext);

export const ConsoleReportExportProvider = ({ children, reportId }: { children: ReactNode; reportId?: number }) => {
  const { report } = useOneAcceleratorReport(reportId);
  const { acceleratorProject, project } = useAcceleratorProjectData();
  const projectName = acceleratorProject?.dealName || project?.name;
  const indicators = useMemo(() => getProgressIndicators(report), [report]);
  const { exportAcceleratorReport } = useExportReportCsv();
  const reportProject = project?.id === report?.projectId ? project : undefined;
  const reportAcceleratorProject = acceleratorProject?.projectId === report?.projectId ? acceleratorProject : undefined;
  const projectWithPhase = reportProject ?? reportAcceleratorProject;
  const nonPartner = !!projectWithPhase && !isReportingPartner(projectWithPhase.phase);
  const onCsv = useCallback(
    async (selection?: ReportExportSelection) => {
      if (reportId !== undefined) {
        return exportAcceleratorReport({ nonPartner, projectName, reportId, selection });
      }
      return false;
    },
    [exportAcceleratorReport, nonPartner, projectName, reportId]
  );
  const state = useReportExport(
    'console',
    report,
    indicators,
    reportId,
    reportProject?.organizationId,
    onCsv,
    getReportPartnerStatus(projectWithPhase),
    { includeStatus: true }
  );

  return (
    <ConsoleReportExportContext.Provider value={state}>
      {state.printing && (
        <ReportPrint
          key={state.printing.id}
          indicators={state.printing.indicators}
          isConsoleView
          onClose={state.stopPrinting}
          projectName={projectName}
          report={state.printing.report}
          selection={state.printing.selection}
        />
      )}
      <ReportExportContext.Provider value={state.exportContext}>{children}</ReportExportContext.Provider>
    </ConsoleReportExportContext.Provider>
  );
};
