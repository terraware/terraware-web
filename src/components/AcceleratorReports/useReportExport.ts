import { useCallback, useRef, useState } from 'react';

import { AcceleratorReport, PublishedReport } from 'src/types/AcceleratorReport';

import { ReportExportSelection } from './reportExportSelection';
import { useReportExportSelection } from './useReportExportSelection';
import { ProgressIndicator } from './utils';

export const useReportExport = (
  report: AcceleratorReport | PublishedReport | undefined,
  indicators: ProgressIndicator[],
  reportId: number | undefined,
  onCsv?: (selection?: ReportExportSelection) => Promise<boolean>
) => {
  const mode = useReportExportSelection(report, indicators, reportId);
  const { cancelSelection, selectAll, selection } = mode;
  const nextPrintRequest = useRef(0);
  const [printing, setPrinting] = useState<{
    id: number;
    indicators: ProgressIndicator[];
    report: AcceleratorReport | PublishedReport;
    selection?: ReportExportSelection;
  }>();

  const exportCsv = useCallback(() => {
    if (onCsv) {
      void onCsv(selection);
      cancelSelection();
    }
  }, [cancelSelection, onCsv, selection]);
  const startPrinting = useCallback(() => {
    if (report) {
      setPrinting({ id: ++nextPrintRequest.current, indicators, report, selection });
      cancelSelection();
    }
  }, [cancelSelection, indicators, report, selection]);
  const stopPrinting = useCallback(
    () => setPrinting((request) => (request?.id === printing?.id ? undefined : request)),
    [printing?.id]
  );

  return { ...mode, beginSelection: selectAll, exportCsv, printing, startPrinting, stopPrinting };
};
