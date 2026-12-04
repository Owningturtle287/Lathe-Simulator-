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
  await expect(page.getByText('Manual travel', { exact: true })).toBeVisible();
  await expect(page.locator('#float-dro')).toBeVisible({ timeout: 10000 });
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

test('phone layout frames the machine and displays the remote readout in the rear view', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'], defaultBrowserType: undefined });
  const page = await context.newPage();
 const errors = await ready(page);
  const view = page.getByRole('button', { name: 'Rear', exact: true });
  await view.tap();
  await expect(page.locator('#float-dro')).toBeVisible({ timeout: 12000 });
  await expect(page.getByRole('button', { name: 'Workshop guide' })).toBeInViewport();
  await page.getByRole('button', { name: 'Controls', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Controls', exact: true })).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15000 }).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#scene-loading')).toBeHidden({ timeout: 18000 });
  await expect(page.getByRole('application', { name: 'Interactive 3D lathe workshop' })).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});
