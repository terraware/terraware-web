import { Locator, Page } from 'playwright-core';

export const fillDateField = async (field: Locator, value: string) => {
  const year = field.getByRole('spinbutton', { name: 'Year' });
  await year.click();
  await year.press('ControlOrMeta+a');
  await field.locator('[contenteditable="true"]:not([role="spinbutton"])').evaluate((editor, text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
  }, value);
};

export const waitFor = async (page: Page, selector: string, timeout = 3000) => {
  // Seems weird to await in here with nothing else going on, but I am doing that explicitly so I can
  // ditch the return and keep the signature Promise<void>
  await page.locator(selector).waitFor({ state: 'visible', timeout });
};

/** How long the map has to stay idle before it counts as settled. */
const MAP_SETTLE_MS = 1000;

/**
 * Wait for a Mapbox map to settle on the content it is going to show.
 *
 * `MapBox` sets `data-map-idle` on the container when the map goes idle and clears it when the
 * camera starts moving. A map reaches its first idle on the opening world view, before the page
 * has the data it needs to frame the camera, so taking that first idle screenshots a globe. Only
 * an idle that holds means the move to the data has already happened.
 */
export const waitForMapIdle = async (page: Page, timeout = 60000) => {
  const map = page.locator('.mapboxgl-map').first();
  const deadline = Date.now() + timeout;

  for (;;) {
    // never 0, which Playwright reads as "wait forever" rather than "already out of time"
    const remaining = Math.max(deadline - Date.now(), 1);
    await map.and(page.locator('[data-map-idle="true"]')).waitFor({ timeout: remaining });
    await page.waitForTimeout(MAP_SETTLE_MS);

    if ((await map.getAttribute('data-map-idle')) === 'true') {
      return;
    }

    if (Date.now() >= deadline) {
      throw new Error(`Map never stayed idle for ${MAP_SETTLE_MS}ms within ${timeout}ms`);
    }
  }
};

// Just a typing saver for various usages
export const exactOptions = { exact: true };

export const selectOrg = async (page: Page, orgName: string) => {
  if (!(await page.locator('#organizationsDropdown').getByText(orgName, exactOptions).isVisible())) {
    await page.locator('#organizationsDropdown').click();
    await page.getByRole('menuitem', { name: orgName }).click();
    await waitFor(page, '#home');
  }
};

export const openNavItem = async (page: Page, parentName: string, childName: string) => {
  const section = page
    .locator('.nav-item--has-children')
    .filter({ has: page.getByRole('button', { name: parentName, exact: true }) });
  const parent = section.getByRole('button', { name: parentName, exact: true });
  await parent.waitFor({ state: 'visible' });
  // Some children render only after their data loads, so a missing child doesn't mean the section is closed.
  if (!(await section.locator('.subnavbar').isVisible())) {
    await parent.click();
  }
  await section.getByRole('button', { name: childName, exact: true }).click();
};
