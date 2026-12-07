import { useCallback, useMemo, useState } from 'react';

import { AcceleratorReport, PublishedReport, isAcceleratorReport } from 'src/types/AcceleratorReport';

import {
  REPORT_EXPORT_SECTIONS,
  ReportExportSection,
  ReportExportSelection,
  reportExportIndicatorKey,
} from './reportExportSelection';
import { ProgressIndicator } from './utils';

const updateSet = <T>(values: ReadonlySet<T>, value: T, checked: boolean) => {
  const updated = new Set(values);
  if (checked) {
    updated.add(value);
  } else {
    updated.delete(value);
  }
  return updated;
};

const updateProgress = (sections: ReadonlySet<ReportExportSection>, keys: ReadonlySet<string>) => {
  const updated = updateSet(sections, 'progress', keys.size > 0);
  if (!keys.size) {
    updated.delete('projectHealth');
  }
  return { sections: updated, indicatorKeys: keys };
};

export const useReportExportSelection = (
  report: AcceleratorReport | PublishedReport | undefined,
  indicators: ProgressIndicator[],
  reportId: number | undefined,
  includeStatus: boolean
) => {
  const indicatorKeys = useMemo(() => indicators.map(reportExportIndicatorKey), [indicators]);
  const availableSections = useMemo(() => {
    const available: Record<ReportExportSection, boolean> = {
      status: includeStatus && isAcceleratorReport(report),
      projectHealth: indicatorKeys.length > 0,
      highlights: !!report?.highlights?.trim(),
      progress: indicatorKeys.length > 0,
      achievements: !!report?.achievements.length,
      challenges: !!report?.challenges.length,
      financialSummaries: !!report?.financialSummaries?.trim(),
      additionalComments: !!report?.additionalComments?.trim(),
    };
    return new Set(REPORT_EXPORT_SECTIONS.filter((section) => available[section]));
  }, [includeStatus, indicatorKeys.length, report]);
  const [selection, setSelection] = useState<ReportExportSelection>();
  const [previousReportId, setPreviousReportId] = useState(reportId);
  if (previousReportId !== reportId) {
    setPreviousReportId(reportId);
    setSelection(undefined);
  }

  const selectAll = useCallback(
    () => setSelection({ sections: availableSections, indicatorKeys: new Set(indicatorKeys) }),
    [availableSections, indicatorKeys]
  );
  const clearAll = useCallback(() => setSelection({ sections: new Set(), indicatorKeys: new Set() }), []);
  const cancelSelection = useCallback(() => setSelection(undefined), []);

  const exportContext = selection && {
    availableSections,
    selection,
    progressIsPartial: selection.indicatorKeys.size > 0 && selection.indicatorKeys.size < indicatorKeys.length,
    onSectionChange: (section: ReportExportSection, checked: boolean) =>
      setSelection(
        (current) =>
          current &&
          (section === 'progress'
            ? updateProgress(current.sections, new Set(checked ? indicatorKeys : []))
            : { ...current, sections: updateSet(current.sections, section, checked) })
      ),
    onIndicatorChange: (key: string, checked: boolean) =>
      setSelection(
        (current) => current && updateProgress(current.sections, updateSet(current.indicatorKeys, key, checked))
      ),
  };

  return { cancelSelection, clearAll, exportContext, selectAll, selection };
};
