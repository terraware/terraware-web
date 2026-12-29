import { expect, test } from '@playwright/test';

import { selectActivityLogProject } from '../../utils/activityUtils';
import { makeReportSubmittable } from '../../utils/reportUtils';
import { changeToSuperAdmin } from '../../utils/userUtils';
import { exactOptions, waitFor } from '../../utils/utils';

// Phase 1 Project (projectId=3) belongs to Terraformation (staging) org (id=1)
// and has a cohort/phase set, making it a valid accelerator project for reports.
const PROJECT_ID = 3;
const ORGANIZATION_QUERY = 'organizationId=1';

test.describe('ReportSubmitTests', () => {
  test.describe.configure({ mode: 'serial' });

  let reportId: number;
  // what the report said before this run submitted it, which a rerun starts from instead
  let statusBadge: string;

  test.beforeEach(async ({ page, context, baseURL }) => {
    await changeToSuperAdmin(context, baseURL);
    await page.goto(`/?${ORGANIZATION_QUERY}`);
    await waitFor(page, '#home');
  });

  test('Set up report config and verify a report is generated', async ({ page, baseURL }) => {
    // Create a report config for Phase 1 Project via the API.
    // The backend will generate quarterly reports based on the reporting window.
    // We use a past reporting window so a quarterly report already exists.
    const configResponse = await page.request.put(
      `${baseURL}/api/v1/accelerator/projects/${PROJECT_ID}/reports/configs`,
      {
        data: {
          config: {
            reportingStartDate: '2025-01-01',
            reportingEndDate: '2025-12-31',
            targetPlanningMethod: 'End Date',
          },
        },
      }
    );
    expect(configResponse.ok()).toBeTruthy();

    // List reports for the project and capture a report ID for use in subsequent tests.
    const listResponse = await page.request.get(
      `${baseURL}/api/v1/accelerator/projects/${PROJECT_ID}/reports?year=2025`
    );
    expect(listResponse.ok()).toBeTruthy();

    const listBody = await listResponse.json();
    const reports: { id: number; status: string }[] = listBody.reports ?? [];
    expect(reports.length).toBeGreaterThan(0);

    // Reports are listed latest first, and the reports pages open the latest report by default.
    // The run before this one left the report approved, and an approved report cannot go back to
    // "Not Submitted", so it is asked for an update instead and this run submits it again.
    const status = await makeReportSubmittable(page.request, PROJECT_ID, reports[0]);

    statusBadge = status === 'Not Submitted' ? 'Not Submitted' : 'Update Needed';
    reportId = reports[0].id;
  });

  test('Navigate to Reports and view a report waiting to be submitted', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Reports', ...exactOptions })).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Reports', ...exactOptions }).click();

    await selectActivityLogProject(page, 'Phase 1 Project');
    await expect(page).toHaveURL((url) => url.pathname === `/reports/${reportId}`, { timeout: 10000 });

    await expect(page.getByRole('button', { name: 'Submit for Approval' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(statusBadge)).toBeVisible();
  });

  test('Edit a report — fill in highlights — and save', async ({ page }) => {
    // Navigate directly to the edit page to avoid state dependency on previous test.
    await page.goto(`/reports/${reportId}/edit?${ORGANIZATION_QUERY}`);
    const highlights = page.locator('[data-scroll-anchor="highlights"]').getByRole('textbox');
    await expect(highlights).toBeVisible({ timeout: 10000 });

    // Fill in the Highlights field.
    await highlights.fill('Test highlights for e2e report submission.');

    // Save the report.
    await page.locator('#saveEditAcceleratorReport').click();

    // After saving, we are redirected back to the report view page.
    await expect(page.getByRole('button', { name: 'Submit for Approval' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Test highlights for e2e report submission.')).toBeVisible();
  });

  test('Submit report for approval and verify status changes to Submitted', async ({ page }) => {
    // Navigate directly to the report view page.
    await page.goto(`/reports/${reportId}?${ORGANIZATION_QUERY}`);
    await expect(page.getByRole('button', { name: 'Submit for Approval' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(statusBadge)).toBeVisible();

    // Click "Submit for Approval".
    await page.getByRole('button', { name: 'Submit for Approval' }).click();

    // A confirmation dialog should appear.
    await expect(page.getByText('Are you sure you want to submit this report for approval?')).toBeVisible();

    // Confirm the submission.
    await page.locator('#confirmSubmit').click();

    // The status badge should now show "Submitted".
    await expect(page.getByText('Submitted', exactOptions)).toBeVisible({ timeout: 10000 });

    // Submit for Approval button should now be disabled (report is already submitted).
    await expect(page.getByRole('button', { name: 'Submit for Approval' })).toBeDisabled();
  });

  test('Approve report from Accelerator Console and verify Approved status', async ({ page }) => {
    // Navigate to the Accelerator Console report view for this project and report.
    await waitFor(page, '#acceleratorConsoleButton');
    await page.getByRole('link', { name: 'Accelerator Console' }).click();

    // Navigate to the project's reports page via the Projects list.
    await page.getByRole('link', { name: 'Phase 1 Project Deal' }).waitFor({ state: 'visible' });
    await page.getByRole('link', { name: 'Phase 1 Project Deal' }).click();

    // On the project profile page, click "View Reports".
    await expect(page.getByRole('button', { name: 'View Reports' })).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'View Reports' }).click();

    // The project page's Reports tab opens the latest report.
    await page.waitForURL(new RegExp(`tab=reports`), { timeout: 10000 });
    await page.waitForURL(new RegExp(`reportId=${reportId}`), { timeout: 10000 });
    await expect(page.getByText('Submitted', exactOptions)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible();

    // Click Approve.
    await page.getByRole('button', { name: 'Approve' }).click();

    // The approval confirmation dialog should appear.
    await expect(page.getByText('You are about to approve this Report.')).toBeVisible();
    await page.locator('#confirmApprove').click();

    // After approval, the status badge should show "Approved".
    await expect(page.getByText('Approved', exactOptions)).toBeVisible({ timeout: 10000 });
  });

  test('Verify Approved report shows approval message on participant side', async ({ page }) => {
    // Navigate to the participant-side report view.
    await page.goto(`/reports/${reportId}?${ORGANIZATION_QUERY}`);

    // The status should be Approved and the approval banner should be visible.
    await expect(page.getByText('Approved', exactOptions)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Report Approved')).toBeVisible();
    await expect(page.getByText('This report has been approved.')).toBeVisible();

    // The Submit for Approval button should be disabled.
    await expect(page.getByRole('button', { name: 'Submit for Approval' })).toBeDisabled();
  });
});
