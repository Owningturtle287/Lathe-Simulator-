import { devices, expect, test } from '@playwright/test';

async function ready(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('application', { name: 'Interactive 3D lathe workshop' })).toBeVisible({ timeout: 24000 });
  await expect(page.locator('#scene-loading')).toBeHidden({ timeout: 24000 });
  expect(errors).toEqual([]);
  return errors;
}

test('desktop operator can mount stock, use the spindle, and store an STL', async ({ page }) => {
  const errors = await ready(page);
  const stations = page.getByRole('navigation', { name: 'Workshop stations' });
  await stations.getByRole('button', { name: 'Tool drawer' }).click();
  await page.getByRole('button', { name: 'Fine turning tool' }).click();
  await expect(page.locator('#tool-status')).toHaveText('Fine turning tool');
  await stations.getByRole('button', { name: 'Parts table' }).click();
  await page.getByRole('combobox', { name: 'Material', exact: true }).selectOption('brass');
  await page.getByLabel('Length', { exact: true }).fill('110');
  await page.getByLabel('Diameter', { exact: true }).fill('36');
  await page.getByRole('button', { name: 'Mount stock' }).click();
  await expect(page.getByRole('heading', { name: 'Manual travel', exact: true })).toBeVisible();
  const readout = page.getByRole('button', { name: 'Readout', exact: true });
  await expect(readout).toBeVisible({ timeout: 10000 });
  await expect(readout).toHaveAttribute('aria-expanded', 'false');
  await readout.click();
  await expect(page.locator('#remote-dro-body output[data-dro="x"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#remote-dro-body')).toBeHidden();
  await page.getByRole('button', { name: 'Machine', exact: true }).last().click();
  await page.getByLabel('Geared speed').selectOption('1,0');
  await page.getByRole('button', { name: 'Forward', exact: true }).click();
  await expect(page.locator('#spindle-status')).toHaveText('FORWARD', { timeout: 10000 });
  await page.getByRole('button', { name: 'E-Stop' }).click();
  await expect(page.locator('#actual-rpm')).toHaveText('000', { timeout: 12000 });
  await page.getByRole('button', { name: 'Reset stop' }).click();
  await stations.getByRole('button', { name: 'Parts table' }).click();
  await page.getByLabel('Part name').fill('Brass sample');
  await page.getByRole('button', { name: 'Unload to parts table' }).click();
  await expect(page.getByText('Brass sample', { exact: true })).toBeVisible();
  await expect(page.getByText('Ø 36.00 × 110.00 mm', { exact: true })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export Brass sample as STL' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('Brass-sample.stl');
  await page.reload();
  await stations.getByRole('button', { name: 'Parts table' }).click();
  await expect(page.getByText('Brass sample', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('portrait phone can collapse the dock and read live coordinates offline', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'], defaultBrowserType: undefined });
  const page = await context.newPage();
  const errors = await ready(page);
  const view = page.getByRole('button', { name: 'Rear', exact: true });
  await view.tap();
  const readout = page.getByRole('button', { name: 'Readout', exact: true });
  await expect(readout).toBeVisible({ timeout: 12000 });
  await expect(page.locator('#remote-dro-body')).toBeHidden();
  await readout.tap();
  await expect(page.locator('#remote-dro-body output[data-dro="z"]')).toBeVisible();
  await page.getByRole('button', { name: 'Frame physical readout' }).tap();
  await expect(readout).toBeHidden({ timeout: 12000 });
  await expect(page.getByRole('button', { name: 'Workshop guide' })).toBeInViewport();
  await page.getByRole('button', { name: 'Collapse controls', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Expand controls', exact: true })).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15000 }).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#scene-loading')).toBeHidden({ timeout: 18000 });
  await expect(page.getByRole('application', { name: 'Interactive 3D lathe workshop' })).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

test('landscape phone gives the scene the full width above compact machine controls', async ({ browser }) => {
  const context = await browser.newContext({
    ...devices['Pixel 7'],
    viewport: { width: 844, height: 390 },
    defaultBrowserType: undefined,
  });
  const page = await context.newPage();
  const errors = await ready(page);
  const layout = await page.evaluate(() => {
    const scene = document.querySelector('#viewport').getBoundingClientRect();
    const dock = document.querySelector('#dock').getBoundingClientRect();
    const controls = document.querySelector('#dock-scroll');
    return {
      fullWidth: scene.left === 0 && scene.width === innerWidth && dock.width === innerWidth,
      bottomDock: dock.top === scene.bottom,
      scroll: controls.scrollHeight - controls.clientHeight,
      theme: getComputedStyle(document.documentElement).colorScheme,
    };
  });
  expect(layout).toMatchObject({ fullWidth: true, bottomDock: true, theme: 'light' });
  expect(layout.scroll).toBeLessThanOrEqual(2);
  for (const view of ['Gearbox', 'Apron']) {
    await page.getByRole('button', { name: view, exact: true }).tap();
    await expect(page.locator('#viewport')).toHaveAttribute('data-view', view.toLowerCase());
  }
  expect(errors).toEqual([]);
  await context.close();
});
