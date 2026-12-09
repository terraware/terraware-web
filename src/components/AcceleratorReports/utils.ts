import { isEqual } from 'lodash';

import { markdownLinks, markdownToSlate, slateToMarkdown } from 'src/components/common/RichTextEditor/markdown';
import { RichTextBlock } from 'src/components/common/RichTextEditor/types';
import {
  AcceleratorReportPayload,
  ReportCommonIndicatorPayload,
  ReportReviewPayload,
  ReviewAcceleratorReportIndicatorsRequestPayload,
  UpdateAcceleratorReportValuesRequestPayload,
} from 'src/queries/generated/acceleratorReports';
import { ExistingCommonIndicatorPayload } from 'src/queries/generated/indicators';
import { PublishedReportPayload } from 'src/queries/generated/publishedReports';
import { ILocalizedStrings } from 'src/strings';
import { AcceleratorReportStatus, IndicatorType, ReportIndicatorStatus } from 'src/types/AcceleratorReport';

export const getReportName = (report: AcceleratorReportPayload | PublishedReportPayload) => {
  const year = report.startDate?.split('-')[0];
  return report.quarter ? `${year}-${report.quarter}` : year;
};

export const reportExportPrefix = (inConsole: boolean, funderFacing: boolean): string =>
  inConsole ? (funderFacing ? 'EXTERNAL_' : 'INTERNAL_') : '';

export type IndicatorClass = ReportCommonIndicatorPayload['classId'];
export type IndicatorCategory = ReportCommonIndicatorPayload['category'];
export type IndicatorLevel = ReportCommonIndicatorPayload['level'];
export type IndicatorFrequency = NonNullable<ExistingCommonIndicatorPayload['frequency']>;

export type ProgressIndicator = {
  baseline?: number;
  category?: IndicatorCategory;
  isPublishable?: boolean;
  id?: number;
  level?: IndicatorLevel;
  overrideValue?: number;
  systemValue?: number;
  type?: IndicatorType;
  classId: IndicatorClass;
  endOfProjectTarget?: number;
  description?: string;
  currentYearProgress?: { quarter: string; value: number }[];
  name: string;
  precision?: number;
  previousYearCumulativeTotal?: number;
  progressNotes?: string;
  publishedPosition?: number;
  projectsComments?: string;
  refId?: string;
  status?: ReportIndicatorStatus;
  supportingDocumentUrl?: string;
  target?: number;
  unit?: string;
  value?: number;
};

// Reference ids read like 11.2.3, so compare them segment by segment as numbers rather than as text,
// which would order 11.10 before 11.2. Missing ids sort last.
export const compareRefIds = (a: string | undefined, b: string | undefined) => {
  if (a === undefined && b === undefined) {
    return 0;
  }
  if (a === undefined) {
    return 1;
  }
  if (b === undefined) {
    return -1;
  }
  const aSegments = a.split('.');
  const bSegments = b.split('.');

  for (let index = 0; index < Math.max(aSegments.length, bSegments.length); index++) {
    const difference = (Number(aSegments[index]) || 0) - (Number(bSegments[index]) || 0);

    if (difference !== 0) {
      return difference;
    }
  }

  return 0;
};

// the v2 views read indicators in reference id order, so every list of them arrives that way
const sortedByRefId = (indicators: ProgressIndicator[]): ProgressIndicator[] =>
  [...indicators].sort((a, b) => compareRefIds(a.refId, b.refId));

/**
 * The report's achievements as one block of text. A report written before they were one field
 * holds an item per achievement, which becomes a bullet each so that none of them is lost; one
 * already written as a block is left exactly as it is, so opening and saving changes nothing.
 */
/**
 * One achievement as one bullet. A report written when each achievement was its own box can hold
 * several paragraphs in one of them; they stay inside the bullet, separated by a line break, so
 * the achievement reads as the one thing it was rather than breaking the list in half.
 */
const asBullet = (achievement: string): string => {
  const [first, ...rest] = achievement
    .trim()
    .replace(/\n{2,}/g, '  \n')
    .split('\n');

  return [`- ${first}`, ...rest.map((line) => `  ${line}`)].join('\n');
};

/**
 * Whether an achievement is prose, which is all a bullet can hold. One carrying a heading, a quote
 * or a list of its own would take the list it was put in with it: Markdown reads such a thing
 * inside a bullet as something the editor has no block for, and the whole list stops being one.
 */
const isProse = (achievement: string): boolean =>
  markdownToSlate(achievement).every((block) => block.type === 'paragraph' && !block.raw);

const joined = (achievements: string[]): string => {
  const written = achievements.map((achievement) => {
    const bulleted = isProse(achievement);

    return { bulleted, text: bulleted ? asBullet(achievement) : achievement.trim() };
  });

  return written
    .map(({ bulleted, text }, index) => {
      const previous = written[index - 1];
      // anything that isn't a bullet stands apart, or it would be read as part of the bullet above
      const separator = index === 0 ? '' : bulleted && previous.bulleted ? '\n' : '\n\n';

      return `${separator}${text}`;
    })
    .join('');
};

/** An achievement with the address of each of its links written where the link is used. */
const withLinksInPlace = (achievement: string): string => slateToMarkdown(markdownToSlate(achievement));

export const achievementsAsText = (achievements: string[]): string => {
  if (achievements.length <= 1) {
    return achievements[0] ?? '';
  }

  // where the links of each achievement led when it stood on its own, which the field must not change
  const addresses = achievements.flatMap(markdownLinks);
  const leadsTheSameWay = (rows: string[]): boolean => isEqual(markdownLinks(joined(rows)), addresses);

  if (leadsTheSameWay(achievements)) {
    return joined(achievements);
  }

  /*
   * Several achievements in one field are one Markdown document, in which a link written by name is
   * answered by any achievement's definition of that name rather than only its own. Writing an
   * achievement's links out where they are used settles them, at the cost of anything in it the
   * editor has no block for — a list within a list, or a procedure counting on from five. So it is
   * done to the one achievement that answers for the difference, and to the others only if no
   * single one of them does.
   */
  const settled = achievements
    .map((_, index) => achievements.map((stored, other) => (other === index ? withLinksInPlace(stored) : stored)))
    .find(leadsTheSameWay);

  return joined(settled ?? achievements.map(withLinksInPlace));
};

const blockText = (nodes: RichTextBlock['children']): string =>
  nodes
    .map((node) => {
      if ('text' in node) {
        return node.text;
      }

      return blockText(node.children);
    })
    .join('');

/**
 * The text as the report stores it, or nothing at all. An emptied list still has its markers, and
 * a report whose achievements are a bullet and no words has no achievements.
 */
export const textAsAchievements = (text: string): string[] =>
  markdownToSlate(text)
    .map((block) => blockText(block.children))
    .join('')
    .trim() === ''
    ? []
    : [text];

export const getProgressIndicators = (report?: AcceleratorReportPayload): ProgressIndicator[] =>
  sortedByRefId([
    ...(report?.commonIndicators ?? []).map((indicator) => ({ ...indicator, type: 'common' as const })),
    ...(report?.projectIndicators ?? []).map((indicator) => ({ ...indicator, type: 'project' as const })),
    ...(report?.autoCalculatedIndicators ?? []).map((indicator) => ({
      ...indicator,
      name: indicator.indicator,
      type: 'autoCalculated' as const,
      value: indicator.overrideValue ?? indicator.systemValue,
    })),
  ]);

export const getFunderVisibleIndicators = (report?: AcceleratorReportPayload): ProgressIndicator[] =>
  getProgressIndicators(report).filter((indicator) => indicator.isPublishable);

export const getPublishedProgressIndicators = (report?: PublishedReportPayload): ProgressIndicator[] =>
  sortedByRefId([
    ...(report?.autoCalculatedIndicators ?? []).map((indicator, publishedPosition) => ({
      ...indicator,
      publishedPosition,
      type: 'autoCalculated' as const,
    })),
    ...(report?.commonIndicators ?? []).map((indicator, publishedPosition) => ({
      ...indicator,
      publishedPosition,
      type: 'common' as const,
    })),
    ...(report?.projectIndicators ?? []).map((indicator, publishedPosition) => ({
      ...indicator,
      publishedPosition,
      type: 'project' as const,
    })),
  ]);

/**
 * The headline number for an indicator: for a cumulative class, the quarters of the year on top of
 * whatever the indicator started the year at; otherwise the quarter's own value.
 *
 * `currentYearProgress` can be passed separately so an editor can substitute the value being typed
 * for the quarter being reported on.
 */
export const getIndicatorCumulativeValue = (
  indicator: ProgressIndicator,
  currentYearProgress: { quarter: string; value: number }[] = indicator.currentYearProgress ?? []
): number | undefined => {
  // both cumulative classes accumulate the year's quarters; only the lifetime one reaches back past
  // the start of the year
  const isLifetime = indicator.classId === 'Lifetime Cumulative';
  const isYearly = indicator.classId === 'Yearly Cumulative';

  if (!isLifetime && !isYearly) {
    return indicator.value;
  }

  // with no quarterly breakdown a yearly indicator has nothing to accumulate, and its zero starting
  // total would otherwise report no progress at all
  if (isYearly && currentYearProgress.length === 0) {
    return indicator.value;
  }

  // a yearly indicator restarts at zero each year, so it carries neither the baseline nor a prior total
  const startingTotal = isLifetime ? (indicator.previousYearCumulativeTotal ?? indicator.baseline ?? 0) : 0;

  return currentYearProgress.reduce((total, progress) => total + progress.value, startingTotal);
};

/** The report sections named by `unpublishedProperties`, as a readable list. */
export const unpublishedPropertyList = (unpublishedProperties: string[], strings: ILocalizedStrings): string => {
  const propertyLabels: Record<string, string> = {
    achievements: strings.ACHIEVEMENTS,
    additionalComments: strings.ADDITIONAL_COMMENTS,
    autoCalculatedIndicators: strings.AUTO_CALCULATED_INDICATORS,
    challenges: strings.CHALLENGES,
    commonIndicators: strings.COMMON_INDICATORS,
    financialSummaries: strings.FINANCIAL_SUMMARIES,
    highlights: strings.HIGHLIGHTS,
    photos: strings.PHOTOS,
    projectIndicators: strings.PROJECT_INDICATORS,
  };

  return unpublishedProperties.map((property) => propertyLabels[property] ?? property).join(', ');
};

export const acceleratorReportStatusLabel = (
  status: AcceleratorReportStatus | undefined,
  strings: ILocalizedStrings,
  isConsoleView?: boolean,
  nonPartner?: boolean
): string => {
  switch (status) {
    case 'Approved':
      return strings.APPROVED;
    case 'Needs Update':
      return nonPartner ? strings.NOT_COMPLETE : isConsoleView ? strings.UPDATE_REQUESTED : strings.UPDATE_NEEDED;
    case 'Not Needed':
      return strings.NOT_NEEDED;
    case 'Not Submitted':
      return nonPartner ? strings.NOT_COMPLETE : strings.NOT_SUBMITTED;
    case 'Submitted':
      return nonPartner ? strings.COMPLETE : strings.SUBMITTED;
    default:
      return '';
  }
};

export const reportIndicatorStatusLabel = (
  status: ReportIndicatorStatus | undefined,
  strings: ILocalizedStrings
): string => {
  switch (status) {
    case 'Achieved':
      return strings.ACHIEVED;
    case 'Off-Track':
      return strings.OFF_TRACK;
    case 'On-Track':
      return strings.ON_TRACK;
    case 'At Risk':
      return strings.AT_RISK;
    default:
      return '';
  }
};

export type ReportIndicatorSeverity = 'success' | 'warning' | 'danger' | 'none';

// the one place that decides how bad a status is; each site maps the severity to its own color tokens
export const reportIndicatorSeverity = (status: ReportIndicatorStatus | undefined): ReportIndicatorSeverity => {
  switch (status) {
    case 'Achieved':
    case 'On-Track':
      return 'success';
    case 'At Risk':
      return 'warning';
    case 'Off-Track':
      return 'danger';
    default:
      return 'none';
  }
};

export const indicatorCategoryLabel = (category: IndicatorCategory | undefined, strings: ILocalizedStrings): string => {
  switch (category) {
    case 'Biodiversity':
      return strings.BIODIVERSITY;
    case 'Climate':
      return strings.CLIMATE;
    case 'Community':
      return strings.COMMUNITY;
    case 'Project Objectives':
      return strings.PROJECT_OBJECTIVES;
    default:
      return '';
  }
};

export const indicatorLevelLabel = (level: IndicatorLevel | undefined, strings: ILocalizedStrings): string => {
  switch (level) {
    case 'Goal':
      return strings.INDICATOR_TYPE_GOAL;
    case 'Outcome':
      return strings.INDICATOR_TYPE_OUTCOME;
    case 'Output':
      return strings.INDICATOR_TYPE_OUTPUT;
    case 'Process':
      return strings.INDICATOR_TYPE_PROCESS;
    default:
      return '';
  }
};

export const indicatorFrequencyLabel = (
  frequency: IndicatorFrequency | undefined,
  strings: ILocalizedStrings
): string => {
  switch (frequency) {
    case 'Annual':
      return strings.ANNUAL;
    case 'Bi-Annual':
      return strings.BI_ANNUAL;
    case 'MRV Cycle':
      return strings.MRV_CYCLE;
    case 'Quarterly':
      return strings.QUARTERLY;
    default:
      return '';
  }
};

export const indicatorClassLabel = (classId: IndicatorClass | undefined, strings: ILocalizedStrings): string => {
  switch (classId) {
    case 'Lifetime Cumulative':
      return strings.LIFETIME_CUMULATIVE;
    case 'Yearly Cumulative':
      return strings.YEARLY_CUMULATIVE;
    case 'Not Cumulative':
      return strings.NOT_CUMULATIVE;
    default:
      return '';
  }
};

const savedAchievements = (report: AcceleratorReportPayload) =>
  report.achievements.map((achievement) => achievement.trim()).filter((achievement) => achievement);

const savedChallenges = (report: AcceleratorReportPayload) =>
  report.challenges
    .map((challenge) => ({
      challenge: challenge.challenge.trim(),
      mitigationPlan: challenge.mitigationPlan.trim(),
    }))
    .filter((challenge) => challenge.challenge || challenge.mitigationPlan);

export const toIndicatorEntriesPayload = (
  report: AcceleratorReportPayload
): ReviewAcceleratorReportIndicatorsRequestPayload => {
  const entries = (indicator: {
    progressNotes?: string;
    projectsComments?: string;
    status?: ReportIndicatorStatus;
    supportingDocumentUrl?: string;
  }) => ({
    progressNotes: indicator.progressNotes,
    projectsComments: indicator.projectsComments,
    status: indicator.status,
    supportingDocumentUrl: indicator.supportingDocumentUrl,
  });

  return {
    autoCalculatedIndicators: report.autoCalculatedIndicators.map((indicator) => ({
      ...entries(indicator),
      indicator: indicator.indicator,
      overrideValue: indicator.overrideValue,
    })),
    commonIndicators: report.commonIndicators.map((indicator) => ({
      ...entries(indicator),
      id: indicator.id,
      value: indicator.value,
    })),
    projectIndicators: report.projectIndicators.map((indicator) => ({
      ...entries(indicator),
      id: indicator.id,
      value: indicator.value,
    })),
  };
};

export const toUpdateReportValuesPayload = (
  report: AcceleratorReportPayload
): UpdateAcceleratorReportValuesRequestPayload => ({
  achievements: savedAchievements(report),
  additionalComments: report.additionalComments,
  challenges: savedChallenges(report),
  financialSummaries: report.financialSummaries,
  highlights: report.highlights,
  ...toIndicatorEntriesPayload(report),
});

export const toReportReviewPayload = (report: AcceleratorReportPayload): ReportReviewPayload => ({
  achievements: savedAchievements(report),
  additionalComments: report.additionalComments,
  challenges: savedChallenges(report),
  feedback: report.feedback,
  financialSummaries: report.financialSummaries,
  highlights: report.highlights,
  internalComment: report.internalComment,
  status: report.status,
});

const differsAsSaved = <T>(
  report: AcceleratorReportPayload | undefined,
  record: AcceleratorReportPayload | undefined,
  toPayload: (report: AcceleratorReportPayload) => T
): boolean => report !== undefined && record !== undefined && !isEqual(toPayload(record), toPayload(report));

export const reportValuesDiffer = (
  report: AcceleratorReportPayload | undefined,
  record: AcceleratorReportPayload | undefined
): boolean => differsAsSaved(report, record, toUpdateReportValuesPayload);

export const reportReviewDiffers = (
  report: AcceleratorReportPayload | undefined,
  record: AcceleratorReportPayload | undefined
): boolean =>
  differsAsSaved(report, record, toReportReviewPayload) || differsAsSaved(report, record, toIndicatorEntriesPayload);
