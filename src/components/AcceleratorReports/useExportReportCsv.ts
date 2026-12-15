import { useCallback, useMemo } from 'react';

import { markdownToPlainText } from '@terraware/web-components';
import { ColumnHeader } from 'export-to-csv';

import { useAutoCalculatedIndicatorDefinition } from 'src/components/AcceleratorReports/autoCalculatedIndicatorDefinitions';
import {
  ReportExportSelection,
  getExportProgressIndicators,
  includesReportExportSection,
} from 'src/components/AcceleratorReports/reportExportSelection';
import {
  IndicatorCategory,
  IndicatorClass,
  IndicatorLevel,
  ProgressIndicator,
  acceleratorReportStatusLabel,
  achievementsAsText,
  getIndicatorCumulativeValue,
  getProgressIndicators,
  getPublishedProgressIndicators,
  getReportName,
  indicatorCategoryLabel,
  indicatorClassLabel,
  indicatorLevelLabel,
  reportExportPrefix,
  reportIndicatorStatusLabel,
  unpublishedPropertyList,
} from 'src/components/AcceleratorReports/utils';
import { useFeatureEnabled } from 'src/features';
import useAcceleratorConsole from 'src/hooks/useAcceleratorConsole';
import { useLocalization } from 'src/providers';
import {
  AcceleratorReportPayload,
  useLazyGetOneAcceleratorReportQuery,
} from 'src/queries/generated/acceleratorReports';
import { PublishedReportPayload, useLazyListPublishedReportsQuery } from 'src/queries/generated/publishedReports';
import {
  AcceleratorReportStatus,
  IndicatorType,
  ReportIndicatorStatus,
  isAcceleratorReport,
} from 'src/types/AcceleratorReport';
import { CsvData, escapeCsvFormula, makeCsv } from 'src/utils/csv';
import { getMediumDate } from 'src/utils/dateFormatter';
import downloadZipFile from 'src/utils/downloadZipFile';
import { roundToDecimal } from 'src/utils/numbers';
import useSnackbar from 'src/utils/useSnackbar';

/**
 * Who the export is for, which is what decides the columns. Views do not pass this: it follows from
 * which `useExportReportCsv` callback they use, and for a working report from the route they sit on.
 */
export type ReportCsvAudience = 'funder' | 'participant' | 'console';

export type ReportCsvParams = {
  audience: ReportCsvAudience;
  /** exactly the indicators the view is showing, so the export cannot include more than the reader sees */
  indicators: ProgressIndicator[];
  nonPartner?: boolean;
  projectName?: string;
  report: AcceleratorReportPayload | PublishedReportPayload;
  selection?: ReportExportSelection;
};

/**
 * A cell that cannot be written until the reader's language is known. Row building stays free of the
 * string table by naming what a cell holds and leaving the hook to render it.
 */
export type LocalizedCsvValue =
  | { kind: 'boolean'; value?: boolean }
  | { kind: 'date'; value: string }
  | { kind: 'indicatorCategory'; value?: IndicatorCategory }
  | { kind: 'indicatorClass'; value?: IndicatorClass }
  | { kind: 'indicatorLevel'; value?: IndicatorLevel }
  | { kind: 'indicatorType'; value?: IndicatorType }
  | { kind: 'reportIndicatorStatus'; value?: ReportIndicatorStatus }
  | { kind: 'reportSections'; value: string[] }
  | { kind: 'reportStatus'; isConsoleView: boolean; nonPartner?: boolean; value?: AcceleratorReportStatus };

export type ReportCsvValue = string | number | undefined | LocalizedCsvValue;

export const isLocalizedCsvValue = (value: ReportCsvValue): value is LocalizedCsvValue =>
  typeof value === 'object' && value !== null && 'kind' in value;

export type ReportCsvField =
  | 'additionalComments'
  | 'endDate'
  | 'feedback'
  | 'financialSummaries'
  | 'highlights'
  | 'project'
  | 'report'
  | 'startDate'
  | 'status'
  | 'unpublishedChanges';

export type ReportCsvRow = { field: ReportCsvField; value: ReportCsvValue };

/**
 * Report text as a spreadsheet cell. Dropping the markup can leave text a spreadsheet would run as
 * a formula at the start of the cell, so the text is escaped after it is converted, not before.
 */
const asPlainText = (markdown?: string): string | undefined =>
  markdown === undefined ? undefined : String(escapeCsvFormula(markdownToPlainText(markdown)));

/**
 * The report as a single-record sheet, so its long-form narrative fields stay readable in a
 * spreadsheet. Fields the audience cannot see on screen are left out entirely.
 */
export const makeReportCsvRows = ({
  audience,
  nonPartner,
  projectName,
  report,
  selection,
}: ReportCsvParams): ReportCsvRow[] => {
  const acceleratorReport = isAcceleratorReport(report) ? report : undefined;
  // the funder-facing views never show the working report's review state, even when rendering one
  const reviewFields = audience !== 'funder' ? acceleratorReport : undefined;

  return [
    ...(projectName ? [{ field: 'project' as const, value: projectName }] : []),
    { field: 'report' as const, value: getReportName(report) },
    { field: 'startDate' as const, value: { kind: 'date' as const, value: report.startDate } },
    { field: 'endDate' as const, value: { kind: 'date' as const, value: report.endDate } },
    ...(reviewFields && includesReportExportSection(selection, 'status')
      ? [
          {
            field: 'status' as const,
            value: {
              kind: 'reportStatus' as const,
              isConsoleView: audience === 'console',
              nonPartner: audience === 'participant' ? nonPartner : undefined,
              value: reviewFields.status,
            },
          },
        ]
      : []),
    ...(['highlights', 'financialSummaries', 'additionalComments'] as const)
      .filter((section) => includesReportExportSection(selection, section))
      .map((section) => ({ field: section, value: asPlainText(report[section]) })),
    ...(!selection && reviewFields ? [{ field: 'feedback' as const, value: reviewFields.feedback }] : []),
    ...(!selection && audience === 'console' && acceleratorReport
      ? [
          {
            field: 'unpublishedChanges' as const,
            value: { kind: 'reportSections' as const, value: acceleratorReport.unpublishedProperties },
          },
        ]
      : []),
  ];
};

export type AchievementCsvRow = { achievement: string };

export const makeAchievementCsvRows = ({ report }: ReportCsvParams): AchievementCsvRow[] => {
  const achievements = markdownToPlainText(achievementsAsText(report.achievements));

  return achievements === '' ? [] : [{ achievement: String(escapeCsvFormula(achievements)) }];
};

export type ChallengeCsvRow = { challenge: string; mitigationPlan: string };

export const makeChallengeCsvRows = ({ report }: ReportCsvParams): ChallengeCsvRow[] =>
  report.challenges.map(({ challenge, mitigationPlan }) => ({ challenge, mitigationPlan }));

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const;

export type IndicatorCsvColumn =
  | 'refId'
  | 'name'
  | 'type'
  | 'category'
  | 'level'
  | 'classId'
  | 'description'
  | 'unit'
  | 'status'
  | 'baseline'
  | 'previousYearCumulativeTotal'
  | (typeof QUARTERS)[number]
  | 'value'
  | 'cumulativeValue'
  | 'target'
  | 'endOfProjectTarget'
  | 'projectsComments'
  | 'progressNotes'
  | 'supportingDocumentUrl'
  | 'systemValue'
  | 'overrideValue'
  | 'isPublishable';

/** The columns this audience sees, in the order they appear in the sheet. */
export const getIndicatorCsvColumns = (
  audience: ReportCsvAudience,
  hidePartnerFields = false
): IndicatorCsvColumn[] => [
  'refId',
  'name',
  'type',
  ...(audience === 'funder' || hidePartnerFields ? [] : (['category', 'level'] as const)),
  'classId',
  'description',
  'unit',
  'status',
  'baseline',
  'previousYearCumulativeTotal',
  ...QUARTERS,
  'value',
  'cumulativeValue',
  'target',
  'endOfProjectTarget',
  // the project's own comments and reference material are for internal readers
  ...(audience === 'funder' ? [] : (['projectsComments'] as IndicatorCsvColumn[])),
  ...(hidePartnerFields ? [] : (['progressNotes'] as const)),
  ...(audience === 'funder' ? [] : (['supportingDocumentUrl'] as IndicatorCsvColumn[])),
  // the published payload has no Terraware-calculated values to report on
  ...(audience === 'funder' ? [] : (['systemValue', 'overrideValue'] as IndicatorCsvColumn[])),
  // only the console shows which indicators reach funders
  ...(audience === 'console' ? (['isPublishable'] as IndicatorCsvColumn[]) : []),
];

export type IndicatorCsvRow = Partial<Record<IndicatorCsvColumn, ReportCsvValue>>;

/** Values stay numbers so a spreadsheet can still add them up, rounded the way the screen rounds. */
const indicatorNumber = (value: number | undefined, precision: number | undefined) => {
  if (value === undefined) {
    return undefined;
  }

  return precision === undefined ? value : roundToDecimal(value, precision);
};

/** One row per indicator, in the order the progress section renders them. */
export const makeIndicatorCsvRows = ({ indicators, selection }: ReportCsvParams): IndicatorCsvRow[] =>
  getExportProgressIndicators(indicators, selection).map((indicator) => {
    const asNumber = (value?: number) => indicatorNumber(value, indicator.precision);

    const quarterValues = Object.fromEntries(
      QUARTERS.map((quarter) => [
        quarter,
        asNumber(indicator.currentYearProgress?.find((progress) => progress.quarter === quarter)?.value),
      ])
    );

    return {
      ...quarterValues,
      baseline: asNumber(indicator.baseline),
      category: { kind: 'indicatorCategory' as const, value: indicator.category },
      classId: { kind: 'indicatorClass' as const, value: indicator.classId },
      cumulativeValue: asNumber(getIndicatorCumulativeValue(indicator)),
      description: indicator.description,
      endOfProjectTarget: asNumber(indicator.endOfProjectTarget),
      isPublishable: { kind: 'boolean' as const, value: indicator.isPublishable },
      level: { kind: 'indicatorLevel' as const, value: indicator.level },
      name: indicator.name,
      overrideValue: asNumber(indicator.overrideValue),
      previousYearCumulativeTotal: asNumber(indicator.previousYearCumulativeTotal),
      progressNotes: indicator.progressNotes,
      projectsComments: indicator.projectsComments,
      refId: indicator.refId,
      status: { kind: 'reportIndicatorStatus' as const, value: indicator.status },
      supportingDocumentUrl: indicator.supportingDocumentUrl,
      systemValue: asNumber(indicator.systemValue),
      target: asNumber(indicator.target),
      type: { kind: 'indicatorType' as const, value: indicator.type },
      unit: indicator.unit,
      value: asNumber(indicator.value),
    };
  });

export type ExportAcceleratorReportParams = {
  nonPartner?: boolean;
  /** the deal name in the console, the project name for a participant */
  projectName?: string;
  reportId: number;
  selection?: ReportExportSelection;
};

export type ExportFunderReportParams = {
  /** the published report endpoint is project scoped, so it takes the project as well as the report */
  projectId: number;
  reportId: number;
  selection?: ReportExportSelection;
};

/**
 * Exports a report as a zipfile of CSVs covering the fields its reader can see. Everything that has
 * to be rendered for a reader — headings, enum values, dates — happens in here, so the row builders
 * above stay locale-free and can be unit-tested on their own.
 *
 * There is one callback per source endpoint, because which fields reach the reader follows from where
 * the report came from rather than from who is asking: the published snapshot holds exactly what
 * funders are allowed to see, while the working report holds the review state and the indicators that
 * never leave the console. Within the working report, the route separates the console from the
 * participant whose report it is.
 */
const useExportReportCsv = () => {
  const { activeLocale, strings } = useLocalization();
  const snackbar = useSnackbar();
  const { isAcceleratorRoute } = useAcceleratorConsole();
  const nonPartnerReportsEnabled = useFeatureEnabled('Non-Partner Reports');
  const autoCalculatedDefinition = useAutoCalculatedIndicatorDefinition();

  const [getAcceleratorReport] = useLazyGetOneAcceleratorReportQuery();
  const [listPublishedReports] = useLazyListPublishedReportsQuery();

  const indicatorTypeLabel = useCallback(
    (type?: IndicatorType) => {
      switch (type) {
        case 'autoCalculated':
          return strings.AUTO_CALCULATED;
        case 'common':
          return strings.STANDARD;
        case 'project':
          return strings.PROJECT_SPECIFIC;
        default:
          return '';
      }
    },
    [strings]
  );

  const localizeValue = useCallback(
    (value: ReportCsvValue) => {
      if (!isLocalizedCsvValue(value)) {
        return value;
      }

      switch (value.kind) {
        case 'boolean':
          return value.value ? strings.YES : strings.NO;
        case 'date':
          return getMediumDate(value.value, activeLocale);
        case 'indicatorCategory':
          return indicatorCategoryLabel(value.value, strings);
        case 'indicatorClass':
          return indicatorClassLabel(value.value, strings);
        case 'indicatorLevel':
          return indicatorLevelLabel(value.value, strings);
        case 'indicatorType':
          return indicatorTypeLabel(value.value);
        case 'reportIndicatorStatus':
          return reportIndicatorStatusLabel(value.value, strings);
        case 'reportSections':
          return unpublishedPropertyList(value.value, strings);
        case 'reportStatus':
          return acceleratorReportStatusLabel(value.value, strings, value.isConsoleView, value.nonPartner);
      }
    },
    [activeLocale, indicatorTypeLabel, strings]
  );

  const reportFieldLabels = useMemo(
    (): Record<ReportCsvField, string> => ({
      additionalComments: strings.ADDITIONAL_COMMENTS,
      endDate: strings.END_DATE,
      feedback: strings.FEEDBACK,
      financialSummaries: strings.FINANCIAL_SUMMARIES,
      highlights: strings.HIGHLIGHTS,
      project: strings.PROJECT,
      report: strings.REPORT,
      startDate: strings.START_DATE,
      status: strings.STATUS,
      unpublishedChanges: strings.UNPUBLISHED_CHANGES,
    }),
    [strings]
  );

  const indicatorColumnLabels = useMemo(
    (): Record<IndicatorCsvColumn, string> => ({
      Q1: 'Q1',
      Q2: 'Q2',
      Q3: 'Q3',
      Q4: 'Q4',
      baseline: strings.BASELINE,
      category: strings.CATEGORY,
      classId: strings.INDICATOR_CLASS,
      cumulativeValue: strings.CUMULATIVE_PROGRESS,
      description: strings.DESCRIPTION,
      endOfProjectTarget: strings.END_OF_PROJECT_TARGET,
      isPublishable: strings.SHARED_WITH_FUNDER,
      level: strings.INDICATOR_LEVEL,
      name: strings.INDICATOR_NAME,
      overrideValue: strings.OVERWRITTEN_VALUE,
      previousYearCumulativeTotal: strings.PREVIOUS_YEAR_CUMULATIVE_TOTAL,
      progressNotes: strings.PROGRESS_NOTES,
      projectsComments: strings.PROJECTS_COMMENTS,
      refId: strings.REFERENCE_ID,
      status: strings.STATUS,
      supportingDocumentUrl: strings.LINK_TO_SUPPORTING_DOCUMENTS,
      systemValue: strings.TERRAWARE_VALUE,
      target: strings.TARGET,
      type: strings.INDICATOR_TYPE,
      unit: strings.UNIT,
      value: strings.PROGRESS_VALUE,
    }),
    [strings]
  );

  const makeIndicatorsCsv = useCallback(
    (params: ReportCsvParams) => {
      const columnKeys = getIndicatorCsvColumns(params.audience, nonPartnerReportsEnabled && params.nonPartner);
      const columns: ColumnHeader[] = columnKeys.map((key) => ({ key, displayLabel: indicatorColumnLabels[key] }));

      // The export carries the same definitions the report shows, rather than the server's wording.
      const indicators = params.indicators.map((indicator) =>
        indicator.type === 'autoCalculated'
          ? { ...indicator, description: autoCalculatedDefinition(indicator.name, indicator.description) }
          : indicator
      );

      const rows = makeIndicatorCsvRows({ ...params, indicators }).map((row) =>
        Object.fromEntries(columnKeys.map((key) => [key, localizeValue(row[key])]))
      );

      return makeCsv(columns, rows as CsvData[]);
    },
    [autoCalculatedDefinition, indicatorColumnLabels, localizeValue, nonPartnerReportsEnabled]
  );

  const downloadCsvZip = useCallback(
    async (params: ReportCsvParams) => {
      const reportRows = makeReportCsvRows(params).map(({ field, value }) => ({
        field: reportFieldLabels[field],
        value: localizeValue(value),
      }));

      const prefix = reportExportPrefix(isAcceleratorRoute, params.audience === 'funder');
      const name = [params.projectName, getReportName(params.report), strings.REPORT].filter(Boolean).join('-');

      // `.csv` goes in the file name rather than in `suffix` because the blobs already carry the
      // UTF-8 BOM that Excel wants, and downloadZipFile adds a second one to anything suffixed `.csv`
      await downloadZipFile({
        dirName: `${prefix}${name}`,
        files: [
          {
            fileName: `${strings.REPORT}.csv`,
            content: makeCsv(
              [
                { key: 'field', displayLabel: strings.FIELD },
                { key: 'value', displayLabel: strings.VALUE },
              ],
              reportRows as CsvData[]
            ),
          },
          ...(includesReportExportSection(params.selection, 'achievements')
            ? [
                {
                  fileName: `${strings.ACHIEVEMENTS}.csv`,
                  content: makeCsv(
                    [{ key: 'achievement', displayLabel: strings.ACHIEVEMENT }],
                    makeAchievementCsvRows(params)
                  ),
                },
              ]
            : []),
          ...(includesReportExportSection(params.selection, 'challenges')
            ? [
                {
                  fileName: `${strings.CHALLENGES_AND_MITIGATION_PLAN}.csv`,
                  content: makeCsv(
                    [
                      { key: 'challenge', displayLabel: strings.CHALLENGE },
                      { key: 'mitigationPlan', displayLabel: strings.MITIGATION_PLAN },
                    ],
                    makeChallengeCsvRows(params)
                  ),
                },
              ]
            : []),
          ...(includesReportExportSection(params.selection, 'progress')
            ? [{ fileName: `${strings.INDICATORS}.csv`, content: makeIndicatorsCsv(params) }]
            : []),
        ],
      });
    },
    [isAcceleratorRoute, localizeValue, makeIndicatorsCsv, reportFieldLabels, strings]
  );

  const exportAcceleratorReport = useCallback(
    async ({ nonPartner, projectName, reportId, selection }: ExportAcceleratorReportParams) => {
      try {
        const { report } = await getAcceleratorReport({ reportId, includeIndicators: true }, true).unwrap();

        await downloadCsvZip({
          audience: isAcceleratorRoute ? 'console' : 'participant',
          indicators: getProgressIndicators(report),
          nonPartner,
          projectName,
          report,
          selection,
        });
        return true;
      } catch {
        snackbar.toastError();
        return false;
      }
    },
    [downloadCsvZip, getAcceleratorReport, isAcceleratorRoute, snackbar]
  );

  const exportFunderReport = useCallback(
    async ({ projectId, reportId, selection }: ExportFunderReportParams) => {
      try {
        const { reports } = await listPublishedReports(projectId, true).unwrap();
        const report = reports.find((publishedReport) => publishedReport.reportId === reportId);

        if (report === undefined) {
          snackbar.toastError();
          return false;
        }

        await downloadCsvZip({
          audience: 'funder',
          indicators: getPublishedProgressIndicators(report),
          projectName: report.projectName,
          report,
          selection,
        });
        return true;
      } catch {
        snackbar.toastError();
        return false;
      }
    },
    [downloadCsvZip, listPublishedReports, snackbar]
  );

  return { exportAcceleratorReport, exportFunderReport };
};

export default useExportReportCsv;
