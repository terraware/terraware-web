import { expect, test } from '@playwright/test';

import { findObservablePlantingSite, scheduleObservation } from '../../utils/observationUtils';
import { changeToSuperAdmin } from '../../utils/userUtils';
import { fillDateField, openNavItem, selectOrg, waitFor } from '../../utils/utils';

test.describe('ObservationsTests', () => {
  test.beforeEach(async ({ page, context, baseURL }, testInfo) => {
    await changeToSuperAdmin(context, baseURL);
    await page.goto('/');
    await waitFor(page, '#home');
    await selectOrg(page, 'Terraformation (staging)');
  });

  test('Schedule Observation', async ({ page }, testInfo) => {
    await openNavItem(page, 'Plantings', 'Observations');

    await page.getByRole('button', { name: 'Schedule Observation' }).click();
    await expect(page.getByText('Schedule Observation')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();

    // select planting site
    await page.locator('#site').click();
    await page.locator('li.select-value').first().click();
    await expect(page.getByLabel('Select All')).toBeChecked();

    // enter observation start date (today)
    await fillDateField(
      page.getByRole('group', { name: 'Observation Start Date', exact: true }),
      new Date().toISOString().split('T')[0]
    );

    // enter observation end date (today + 30 days)
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);
    const futureDateFormatted = futureDate.toISOString().split('T')[0];
    await fillDateField(page.getByRole('group', { name: 'Observation End Date', exact: true }), futureDateFormatted);

    // save
    await page.getByRole('button', { name: 'Save' }).click();

    // wait for success toast message
    await waitFor(page, '#snackbar p:has-text("Observation scheduled!")');
  });

  test('Reschedule Observation', async ({ page }, testInfo) => {
    const { plantingSiteId, substratumIds } = await findObservablePlantingSite(page.request);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 7);
    const observationId = await scheduleObservation(page.request, { plantingSiteId, substratumIds, startDate });
    await openNavItem(page, 'Plantings', 'Observations');

    await page.locator('#scheduled-observations').click();
    await page
      .locator(`#scheduled-observation-${observationId}`)
      .getByRole('button', { name: 'Reschedule', exact: true })
      .click();

    await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();

    // Move the observation one week later.
    startDate.setDate(startDate.getDate() + 7);
    await fillDateField(
      page.getByRole('group', { name: 'Start Date', exact: true }),
      startDate.toISOString().split('T')[0]
    );

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 30);
    await fillDateField(
      page.getByRole('group', { name: 'End Date', exact: true }),
      endDate.toISOString().split('T')[0]
    );

    // save
    await page.getByRole('button', { name: 'Save' }).click();

    // wait for success toast message
    await waitFor(page, '#snackbar p:has-text("Observation rescheduled!")');
  });

  test('End Observation', async ({ page }, testInfo) => {
    await openNavItem(page, 'Plantings', 'Observations');

    await page.locator('#scheduled-observations').click();
    await page.getByRole('button', { name: /^Overdue/ }).click();
    const overdue = page.locator('#scheduled-observations-overdue');
    const endObservation = overdue.getByRole('button', { name: 'End Observation', exact: true }).first();
    await expect(endObservation).toBeVisible();
    await expect(overdue.getByRole('button', { name: 'Reschedule', exact: true }).first()).toBeVisible();
    await endObservation.click();

    const dialog = page.getByRole('dialog', { name: 'End Observation', exact: true });
    await dialog.getByRole('button', { name: 'End Observation', exact: true }).click();

    await expect(page.locator('#snackbar')).toContainText(/observation has been (ended|deleted)/);
  });
});
