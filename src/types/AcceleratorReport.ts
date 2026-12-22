import {
  AcceleratorReportPayload,
  NewAcceleratorReportConfigPayload,
  ReportChallengePayload,
  ReportCommonIndicatorPayload,
  ReportPhotoPayload,
} from 'src/queries/generated/acceleratorReports';
import { PublishedReportPayload } from 'src/queries/generated/publishedReports';

export type NewAcceleratorReportConfig = NewAcceleratorReportConfigPayload;

export type ReportTargetPlanningMethod = NewAcceleratorReportConfig['targetPlanningMethod'];

export type AcceleratorReport = AcceleratorReportPayload;

export type AcceleratorReportStatus = AcceleratorReportPayload['status'];
export const AcceleratorReportStatuses: AcceleratorReportStatus[] = [
  'Not Submitted',
  'Submitted',
  'Approved',
  'Needs Update',
  'Not Needed',
];

export type IndicatorType = 'autoCalculated' | 'common' | 'project';

export type ChallengeMitigation = ReportChallengePayload;

export type ReportIndicatorStatus = NonNullable<ReportCommonIndicatorPayload['status']>;

export type PublishedReport = PublishedReportPayload;

export const isAcceleratorReport = (report: any): report is AcceleratorReport => {
  return report && 'id' in report && 'status' in report;
};

export type AcceleratorReportPhoto = ReportPhotoPayload;

export type NewAcceleratorReportPhoto = {
  file: File;
  caption?: string;
};

export const getReportPrefix = (report: AcceleratorReport | PublishedReport): string => {
  const year = report.startDate.split('-')[0];
  return report.quarter ? `${year} ${report.quarter}` : year;
};
