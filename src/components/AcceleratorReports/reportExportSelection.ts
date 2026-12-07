import { ProgressIndicator } from './utils';

export const REPORT_EXPORT_SECTIONS = [
  'status',
  'projectHealth',
  'highlights',
  'progress',
  'achievements',
  'challenges',
  'financialSummaries',
  'additionalComments',
] as const;

export type ReportExportSection = (typeof REPORT_EXPORT_SECTIONS)[number];

export type ReportExportSelection = {
  sections: ReadonlySet<ReportExportSection>;
  indicatorKeys: ReadonlySet<string>;
};

export const reportExportIndicatorKey = (indicator: ProgressIndicator): string =>
  indicator.publishedPosition === undefined
    ? `${indicator.type}:${indicator.id ?? indicator.name}`
    : `published:${indicator.type}:${indicator.publishedPosition}`;

export const includesReportExportSection = (
  selection: ReportExportSelection | undefined,
  section: ReportExportSection
) => selection?.sections.has(section) ?? true;

export const getExportProgressIndicators = (
  indicators: ProgressIndicator[],
  selection?: ReportExportSelection
): ProgressIndicator[] =>
  !selection
    ? indicators
    : selection.sections.has('progress')
      ? indicators.filter((indicator) => selection.indicatorKeys.has(reportExportIndicatorKey(indicator)))
      : [];
