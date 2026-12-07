import { useCallback, useRef, useState } from 'react';

import { ReportExportEventContext } from 'src/mixpanelEvents';
import { AcceleratorReport, PublishedReport } from 'src/types/AcceleratorReport';

import { ReportExportSelection } from './reportExportSelection';
import { useReportExportAnalytics } from './useReportExportAnalytics';
import { useReportExportSelection } from './useReportExportSelection';
import { ProgressIndicator } from './utils';

export const useReportExport = (
  location: ReportExportEventContext['location'],
  report: AcceleratorReport | PublishedReport | undefined,
  indicators: ProgressIndicator[],
  reportId: number | undefined,
  organizationId?: number,
  onCsv?: (selection?: ReportExportSelection) => Promise<boolean>,
  partnerStatus?: ReportExportEventContext['partner_status']
) => {
  const mode = useReportExportSelection(report, indicators, reportId);
  const { cancelSelection, selectAll, selection } = mode;
  const { trackExport, trackSelectionStarted } = useReportExportAnalytics(
    location,
    report,
    indicators.length,
    organizationId,
    partnerStatus
  );
  const nextPrintRequest = useRef(0);
  const [printing, setPrinting] = useState<{
    id: number;
    indicators: ProgressIndicator[];
    report: AcceleratorReport | PublishedReport;
    selection?: ReportExportSelection;
  }>();

  const beginSelection = useCallback(() => {
    trackSelectionStarted();
    selectAll();
  }, [selectAll, trackSelectionStarted]);
  const exportCsv = useCallback(() => {
    if (onCsv) {
      void onCsv(selection).then((success) => {
        if (success) {
          trackExport('csv', selection);
        }
      });
      cancelSelection();
    }
  }, [cancelSelection, onCsv, selection, trackExport]);
  const startPrinting = useCallback(() => {
    if (report) {
      setPrinting({ id: ++nextPrintRequest.current, indicators, report, selection });
      trackExport('pdf', selection);
      cancelSelection();
    }
  }, [cancelSelection, indicators, report, selection, trackExport]);
  const stopPrinting = useCallback(
    () => setPrinting((request) => (request?.id === printing?.id ? undefined : request)),
    [printing?.id]
  );

  return { ...mode, beginSelection, exportCsv, printing, startPrinting, stopPrinting };
};
