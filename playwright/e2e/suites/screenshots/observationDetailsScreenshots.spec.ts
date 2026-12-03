import { expect, test } from '@playwright/test';

import { changeToSuperAdmin } from '../../utils/userUtils';
import { openNavItem, selectOrg, waitFor, waitForMapIdle } from '../../utils/utils';

// For element-level screenshots (tables, map containers) where content is uniform
const SCREENSHOT_OPTIONS = {
  animations: 'disabled' as const,
  maxDiffPixelRatio: 0.02,
};

// For full-page screenshots: a slightly higher threshold accommodates minor
// font/antialiasing differences between rendering environments
const FULL_PAGE_SCREENSHOT_OPTIONS = {
  animations: 'disabled' as const,
  maxDiffPixelRatio: 0.06,
};

/** A hair under the monitoring plots table's own height, so the capture never depends on it. */
const MONITORING_PLOTS_TABLE_HEIGHT = 690;

const MAP_SCREENSHOT_OPTIONS = {
  animations: 'disabled' as const,
  // Higher threshold for map canvas: tile rendering can vary slightly between runs
  maxDiffPixelRatio: 0.05,
};

test.describe('ObservationDetailsScreenshots', () => {
  // These tests involve multiple page navigations and map tile loading, so they
  // need a longer timeout than the default (especially in Linux Docker).
  test.describe.configure({ timeout: 120000 });

  test.beforeEach(async ({ page, context, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== 'prod', 'Screenshot tests only run against the prod build');

    // Abort the app version check so the "Please refresh" banner never appears.
    // Locally the frontend and backend versions can differ, triggering the banner and
    // shifting all page content. CI does not show it, so snapshots must be generated
    // without it to match what CI renders.
    await page.route(/build-version\.txt/, (route) => route.abort());

    await changeToSuperAdmin(context, baseURL);
    await page.addInitScript(() => {
      localStorage.clear();
      sessionStorage.clear();
      window.__CHART_COLOR_SEED__ = 1;
    });
    await page.goto('/');
    await waitFor(page, '#home');
    await selectOrg(page, 'Terraformation (staging)');
    await openNavItem(page, 'Plantings', 'Observations');
    await waitFor(page, '#row1');
  });

  test('Observation list view', async ({ page }) => {
    await waitForMapIdle(page);
    await expect(page).toHaveScreenshot('observation-list.png', {
      ...SCREENSHOT_OPTIONS,
      mask: [page.locator('.map-container').first(), page.locator('.tw-message')],
    });
  });

  test.describe('list map', () => {
    // Tall enough that the map fits without scrolling, so the sticky header stays clear of it.
    test.use({ viewport: { width: 1280, height: 1200 } });

    test('Observation list map — monitoring plots and survival rate', async ({ page }) => {
      await page.locator('#planting-site-selector').click();
      await page.getByRole('list').getByText('PS2', { exact: true }).click();

      await waitForMapIdle(page);

      await expect(page.locator('.map-container').first()).toHaveScreenshot(
        'observation-list-map.png',
        MAP_SCREENSHOT_OPTIONS
      );
    });

    test('Observation list map — survival rate legend toggled on', async ({ page }) => {
      await page.locator('#planting-site-selector').click();
      await page.getByRole('list').getByText('PS2', { exact: true }).click();

      await waitForMapIdle(page);

      // Toggle the survival rate layer on via the map legend. Each legend section is a header row
      // holding its title and its own switch, so scope to the one the screenshot is about.
      await page
        .locator('.map-container')
        .getByRole('button', { name: /Survival Rate/ })
        .getByRole('switch')
        .click();
      await waitForMapIdle(page);

      await expect(page.locator('.map-container').first()).toHaveScreenshot(
        'observation-list-map-survival-rate.png',
        MAP_SCREENSHOT_OPTIONS
      );
    });
  });

  test('Observation level detail view — stats and charts', async ({ page }) => {
    await page.locator('a:has-text("May 2025")').click();
    await waitFor(page, '#home');

    // Wait for charts to render before screenshotting
    await expect(page.locator('#observationSpeciesTotalChart')).toBeVisible();
    await expect(page.locator('#observationSurvivalRateChart')).toBeVisible();

    await expect(page).toHaveScreenshot('observation-detail-level.png', FULL_PAGE_SCREENSHOT_OPTIONS);
  });

  test('Observation level detail view — strata table', async ({ page }) => {
    await page.locator('a:has-text("May 2025")').click();
    await waitFor(page, '#home');
    await waitFor(page, '#row1');

    await expect(page.locator('#row1')).toBeVisible();
    await expect(page.getByRole('table').first()).toHaveScreenshot('observation-strata-table.png', SCREENSHOT_OPTIONS);
  });

  test('Observation level detail view — map', async ({ page }) => {
    await page.locator('a:has-text("May 2025")').click();
    await waitFor(page, '#home');

    // The detail view defaults to list view; switch to map view
    await page.getByText('Map', { exact: true }).click();

    await waitForMapIdle(page);

    await expect(page.locator('.map-container').first()).toHaveScreenshot(
      'observation-detail-map.png',
      MAP_SCREENSHOT_OPTIONS
    );
  });

  test('Stratum level detail view — stats and charts', async ({ page }) => {
    await page.locator('a:has-text("May 2025")').click();
    await waitFor(page, '#home');
    await waitFor(page, '#row1');

    await page.locator('a:has-text("Stratum 01")').click();
    await waitFor(page, '#home');
    await waitFor(page, '#row1');

    await expect(page.locator('#observationSpeciesTotalChart')).toBeVisible();
    await expect(page.locator('#observationSurvivalRateChart')).toBeVisible();

    await expect(page).toHaveScreenshot('observation-stratum-detail.png', {
      ...FULL_PAGE_SCREENSHOT_OPTIONS,
      // Mask the monitoring plot table: it loads async and can shift layout
      // enough to cause large diffs.
      mask: [page.getByRole('table').first()],
    });
  });

  test('Stratum level detail view — monitoring plots table', async ({ page }) => {
    await page.locator('a:has-text("May 2025")').click();
    await waitFor(page, '#home');
    await waitFor(page, '#row1');

    await page.locator('a:has-text("Stratum 01")').click();
    await waitFor(page, '#home');
    await waitFor(page, '#row1');

    await expect(page.locator('#row1')).toBeVisible();

    // Capture a fixed-height slice of the table rather than the element itself. Its rows are a
    // fractional number of pixels tall, so the total rounds to 694 or 695 depending on where the
    // rows happen to land, and Playwright rejects a screenshot whose size differs from the
    // baseline before it ever applies maxDiffPixelRatio. The content itself stays well inside that
    // tolerance, so holding the height still is enough to make the comparison meaningful.
    const table = page.getByRole('table').first();

    // The rows stream in after the page itself has settled, so the table is still growing for a
    // moment. Measure it only once its height has stopped changing, or the clip is taken from a
    // half-built table.
    let lastHeight = -1;
    await expect
      .poll(
        async () => {
          const height = (await table.boundingBox())?.height ?? 0;
          const settled = height > 0 && height === lastHeight;
          lastHeight = height;
          return settled;
        },
        { intervals: [250], timeout: 30000 }
      )
      .toBe(true);

    const box = await table.boundingBox();
    if (box === null) {
      throw new Error('The monitoring plots table has no box to screenshot');
    }

    await expect(page).toHaveScreenshot('observation-monitoring-plots-table.png', {
      ...SCREENSHOT_OPTIONS,
      fullPage: true,
      clip: {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
        height: MONITORING_PLOTS_TABLE_HEIGHT,
      },
    });
  });

  test('Monitoring plot level detail view — general tab', async ({ page }) => {
    await page.locator('a:has-text("May 2025")').click();
    await waitFor(page, '#home');
    await waitFor(page, '#row1');

    await page.locator('a:has-text("Stratum 01")').click();
    await waitFor(page, '#home');
    await page.locator('#row1 a').waitFor({ state: 'visible' });

    await page.locator('#row1 a').click();
    await page.waitForURL(/\/plot\//);

    await expect(page.locator('#plotSpeciesTotalChart')).toBeVisible();
    await expect(page.locator('#plotSpeciesSurvivalRate')).toBeVisible();

    await expect(page).toHaveScreenshot('observation-plot-detail-general.png', FULL_PAGE_SCREENSHOT_OPTIONS);
  });

  test('Monitoring plot level detail view — photos and videos tab', async ({ page }) => {
    await page.locator('a:has-text("May 2025")').click();
    await waitFor(page, '#home');
    await waitFor(page, '#row1');

    await page.locator('a:has-text("Stratum 01")').click();
    await waitFor(page, '#home');
    await page.locator('#row1 a').waitFor({ state: 'visible' });

    await page.locator('#row1 a').click();
    await page.waitForURL(/\/plot\//);

    await page.getByRole('tab', { name: 'Photos & Videos' }).click();

    await expect(page).toHaveScreenshot('observation-plot-photos-tab.png', FULL_PAGE_SCREENSHOT_OPTIONS);
  });

  test('Survival rate settings view', async ({ page }) => {
    await page.locator('#planting-site-selector').click();
    await page.getByRole('list').getByText('PS2', { exact: true }).click();

    await page.locator('#more-options').click();
    await page.getByRole('menuitem', { name: 'Survival Rate Settings' }).click();
    await waitFor(page, '#home');

    await expect(page).toHaveScreenshot('survival-rate-settings.png', FULL_PAGE_SCREENSHOT_OPTIONS);
  });

  test('Edit survival rate settings view', async ({ page }) => {
    await page.locator('#planting-site-selector').click();
    await page.getByRole('list').getByText('PS2', { exact: true }).click();

    await page.locator('#more-options').click();
    await page.getByRole('menuitem', { name: 'Survival Rate Settings' }).click();
    await waitFor(page, '#home');

    await page.getByRole('button', { name: 'Edit Permanent Plots' }).click();
    await expect(page.getByLabel('Use Observation data').first()).toBeVisible();

    await expect(page).toHaveScreenshot('survival-rate-settings-edit.png', FULL_PAGE_SCREENSHOT_OPTIONS);
  });
});
