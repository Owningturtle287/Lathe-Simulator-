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
  test.setTimeout(150000);
  await page.setViewportSize({ width: 920, height: 580 });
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
  const wheels = page.getByRole('group', { name: 'Handwheel joysticks' });
  await expect(wheels).toBeVisible();
  await expect(page.locator('#dock-sheet')).toBeHidden();
  await page.getByRole('button', { name: 'Top view' }).click();
  await expect(page.locator('#viewport')).toHaveAttribute('data-view', 'top');
  await expect(page.getByRole('button', { name: 'Top view' })).toHaveAttribute('aria-pressed', 'true');
  await expect(wheels.getByRole('slider')).toHaveCount(3);
  const readout = page.getByRole('button', { name: 'Readout', exact: true });
  await expect(readout).toBeVisible({ timeout: 10000 });
  await expect(readout).toHaveAttribute('aria-expanded', 'false');
  await readout.click();
  await expect(page.locator('#remote-dro-body output[data-dro="x"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#remote-dro-body')).toBeHidden();
  await page.getByRole('button', { name: 'Handwheel settings' }).click();
  await page.getByLabel('Hold speed').selectOption('65');
  await page.getByRole('button', { name: 'Move handwheel to', exact: true }).click();
  await page.getByLabel('Position (mm)').fill('87');
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.locator('[data-axis-value=z]')).toHaveText('87.00', { timeout: 24000 });
  await page.getByRole('combobox', { name: 'Axis', exact: true }).selectOption('x');
  await page.getByLabel('Position (mm)').fill('18');
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await page.getByRole('button', { name: 'Manual travel', exact: true }).click();
  await expect(page.locator('[data-axis-value=z]')).toHaveText('87.00');
  await expect(page.locator('[data-axis-value=x]')).toHaveText('18.00', { timeout: 18000 });
  await page.getByRole('button', { name: 'Machine', exact: true }).last().click();
  await page.getByLabel('Geared speed').selectOption('1,0');
  await page.getByRole('button', { name: 'Forward', exact: true }).click();
  await expect(page.locator('#spindle-status')).toHaveText('FORWARD', { timeout: 10000 });
  await page.getByRole('button', { name: 'Handwheels', exact: true }).click();
  const cross = wheels.getByRole('slider', { name: 'Cross-slide handwheel' });
  const pad = await cross.boundingBox();
  const center = { x: pad.x + pad.width / 2, y: pad.y + pad.height / 2 };
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + pad.width * .30, center.y);
  await expect(cross).toHaveAttribute('aria-valuenow', '0');
  await page.mouse.up();
  await expect(page.locator('[data-axis-value=x]')).toHaveText('18.00');
  await cross.click({ position: { x: pad.width / 2, y: pad.height * .23 } });
  await expect(cross).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('[data-axis-value=x]')).toHaveText('17.99492');
  await page.getByRole('button', { name: 'Machine', exact: true }).last().click();
  await page.getByRole('button', { name: 'Cutting load', exact: true }).click();
  await expect(page.locator('#instant-measure')).toHaveText('Ø 35.98984 mm');
  await readout.click();
  await expect(page.locator('#remote-dro-body output[data-dro="x"]')).toHaveText('1.4170');
  await page.getByRole('button', { name: 'E-Stop' }).click();
  await expect(page.locator('#actual-rpm')).toHaveText('000', { timeout: 12000 });
  await page.getByRole('button', { name: 'Reset stop' }).click();
  await stations.getByRole('button', { name: 'Parts table' }).click();
  await page.getByRole('button', { name: 'Workpiece', exact: true }).click();
  await page.getByLabel('Part name').fill('Brass sample');
  await page.getByRole('button', { name: 'Unload to parts table' }).click();
  await expect(page.getByText('Brass sample', { exact: true })).toBeVisible();
  await expect(page.getByText(/Min\. exposed Ø 35\.98984 mm/)).toBeVisible();
  await page.evaluate(() => {
    const createURL = URL.createObjectURL.bind(URL);
    URL.createObjectURL = blob => {
      if (blob.type === 'model/stl') window.exportedStl = blob;
      return createURL(blob);
    };
  });
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Export Brass sample as STL' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('Brass-sample.stl');
  const stl = Buffer.from(await page.evaluate(async () => [...new Uint8Array(await window.exportedStl.arrayBuffer())]));
  let cutSide = false;
  for (let offset = 84; offset < stl.length; offset += 50) {
    for (let vertex = offset + 12; vertex < offset + 48; vertex += 12) {
      const x = stl.readFloatLE(vertex);
      const radius = Math.hypot(stl.readFloatLE(vertex + 4), stl.readFloatLE(vertex + 8));
      cutSide ||= Math.abs(x - 87) < 1 && Math.abs(radius - 17.99492) < .00001;
    }
  }
  expect(cutSide).toBe(true);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('m300-workshop-v1')).parts[0]);
  expect(saved.name).toBe('Brass sample');
  expect(saved.minimumExposedDiameter).toBeCloseTo(35.98984, 5);
  expect(errors).toEqual([]);
});

test('portrait phone can collapse the dock and read live coordinates offline', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'], defaultBrowserType: undefined });
  const page = await context.newPage();
  const errors = await ready(page);
  await page.getByRole('button', { name: 'Camera views', exact: true }).tap();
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
  await page.getByRole('button', { name: 'Handwheels', exact: true }).tap();
  await expect(page.getByRole('group', { name: 'Handwheel joysticks' })).toBeVisible();
  await page.getByRole('button', { name: 'Handwheel settings', exact: true }).tap();
  await expect(page.getByRole('heading', { name: 'Manual travel', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Collapse controls', exact: true }).tap();
  await expect(page.getByRole('group', { name: 'Handwheel joysticks' })).toBeVisible();
  await page.getByRole('button', { name: 'Handwheels', exact: true }).tap();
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
  const viewport = page.locator('#viewport');
  const before = await viewport.boundingBox();
  await expect(page.locator('#dock-sheet')).toBeHidden();
  await page.getByRole('button', { name: 'Expand controls', exact: true }).tap();
  await expect(page.getByRole('heading', { name: 'Spindle', exact: true })).toBeVisible();
  expect(await viewport.boundingBox()).toEqual(before);
  const layout = await page.evaluate(() => {
    const scene = document.querySelector('#viewport').getBoundingClientRect();
    const dock = document.querySelector('#dock').getBoundingClientRect();
    const controls = document.querySelector('#dock-scroll');
    return {
      fullWidth: scene.left === 0 && scene.width === innerWidth && dock.width === innerWidth,
      openHeight: scene.height,
      bottomDock: dock.top === scene.bottom,
      scroll: controls.scrollHeight - controls.clientHeight,
      theme: getComputedStyle(document.documentElement).colorScheme,
    };
  });
  expect(layout).toMatchObject({ fullWidth: true, bottomDock: true, theme: 'light' });
  expect(layout.openHeight).toBeGreaterThanOrEqual(300);
  expect(layout.scroll).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: 'Handwheels' }).tap();
  await page.getByRole('button', { name: 'Top view' }).tap();
  await expect(page.locator('#viewport')).toHaveAttribute('data-view', 'top');
  await expect(page.locator('#dock-sheet')).toBeHidden();
  expect(await viewport.boundingBox()).toEqual(before);
  const compound = page.getByRole('slider', { name: 'Compound handwheel' });
  await expect(compound).toBeInViewport();
  await compound.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-axis-value=c]')).toHaveText('0.00508');
  for (const view of ['Gearbox', 'Apron', 'Tailstock']) {
    await page.getByRole('button', { name: 'Camera views', exact: true }).tap();
    await page.getByRole('button', { name: view, exact: true }).tap();
    await expect(page.locator('#viewport')).toHaveAttribute('data-view', view.toLowerCase());
  }
  expect(errors).toEqual([]);
  await context.close();
});
