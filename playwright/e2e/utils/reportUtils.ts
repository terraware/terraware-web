import { APIRequestContext, expect } from '@playwright/test';

import type {
  AcceleratorReportPayload,
  ListAcceleratorReportsResponsePayload,
  ReportReviewPayload,
} from 'src/queries/generated/acceleratorReports';

export type ReportQuarter = NonNullable<AcceleratorReportPayload['quarter']>;

export type ReportContent = Required<
  Pick<ReportReviewPayload, 'achievements' | 'additionalComments' | 'challenges' | 'financialSummaries' | 'highlights'>
>;

type Report = Pick<AcceleratorReportPayload, 'id' | 'quarter' | 'status'>;

const expectOk = async (response: Awaited<ReturnType<APIRequestContext['get']>>, description: string) => {
  expect(response.ok(), `${description} failed with ${response.status()}: ${await response.text()}`).toBeTruthy();
};

const reportsUrl = (projectId: number) => `/api/v1/accelerator/projects/${projectId}/reports`;

export const getQuarterlyReport = async (
  request: APIRequestContext,
  projectId: number,
  year: number,
  quarter: ReportQuarter
): Promise<Report> => {
  const listResponse = await request.get(`${reportsUrl(projectId)}?year=${year}`);
  await expectOk(listResponse, 'Listing reports');
  const { reports } = (await listResponse.json()) as ListAcceleratorReportsResponsePayload;

  const report = reports.find((candidate) => candidate.quarter === quarter);
  expect(report, `No ${year}-${quarter} report for project ${projectId}`).toBeDefined();
  return report as Report;
};

/**
 * Overwrites the report's content as a reviewer and approves it, submitting it first if needed. Works
 * on reports that are already approved, so tests can reset content left behind by earlier runs.
 */
export const approveReportWithContent = async (
  request: APIRequestContext,
  projectId: number,
  report: Report,
  content: ReportContent
) => {
  if (report.status === 'Not Submitted' || report.status === 'Needs Update') {
    const submitResponse = await request.post(`${reportsUrl(projectId)}/${report.id}/submit`);
    await expectOk(submitResponse, `Submitting report ${report.id}`);
  }

  const reviewResponse = await request.post(`${reportsUrl(projectId)}/${report.id}/review`, {
    data: { review: { ...content, status: 'Approved' } satisfies ReportReviewPayload },
  });
  await expectOk(reviewResponse, `Approving report ${report.id}`);
};

export const publishReport = async (request: APIRequestContext, projectId: number, reportId: number) => {
  const publishResponse = await request.post(`${reportsUrl(projectId)}/${reportId}/publish`);
  await expectOk(publishResponse, `Publishing report ${reportId}`);
};
