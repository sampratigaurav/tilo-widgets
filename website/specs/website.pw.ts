import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('homepage, all editorial types and real 404 resolve', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Your screen\.\s*Your personality\./);
  for (const route of [
    'explore/',
    'explore/calendar/',
    'widgets/clock/signature/',
    'collections/',
    'collections/cute/',
    'studio/',
    'install/',
    'install/battery/',
    'docs/',
    'faq/',
    'troubleshooting/',
    'changelog/',
    'privacy/',
    'licenses/',
  ]) {
    expect((await request.get('/' + route)).status(), route).toBe(200);
  }
  expect((await request.get('/widgets/clock/nonexistent/')).status()).toBe(404);
});
test('gallery intersects filters, preserves route identities and restores history', async ({ page }) => {
  await page.goto('/explore/');
  await expect(page.locator('#match-count')).toHaveText('159 matching layouts');
  await expect(page.locator('a[data-result]:visible')).toHaveCount(24);
  await page.getByRole('button', { name: 'Load more layouts' }).click();
  await expect(page.locator('a[data-result]:visible')).toHaveCount(48);
  await page.getByLabel('Category').selectOption('life');
  await page.getByLabel('Size').selectOption('medium');
  await expect(page.locator('#match-count')).toHaveText('12 matching layouts');
  await page.getByLabel('Search layouts').fill('xyzabc');
  await expect(page.getByRole('heading', { name: 'No matching layouts' })).toBeVisible();
  await page.goBack();
  await expect(page.locator('#match-count')).toHaveText('30 matching layouts');
  await page.getByLabel('Sort').selectOption('name');
  await expect(page).toHaveURL(/sort=name/);
  await expect(page.locator('a[data-result]:visible').first()).toHaveAttribute('data-name', 'Age');
});
test('Studio uses real previews for ten categories, keeps website palette separate and validates import', async ({
  page,
}) => {
  const errors: string[] = [];
  const unapproved: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.url().startsWith('http') && !request.url().startsWith('http://127.0.0.1:4329'))
      unapproved.push(request.url());
  });
  await page.goto('/studio/?category=clock&layout=orbit&family=medium&theme=original');
  const canvas = page.locator('#studio-canvas'),
    get = page.locator('#studio-export');
  await expect(canvas).toBeVisible();
  await expect(page.locator('#studio-layout')).toHaveValue('orbit');
  const fingerprint = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await page.evaluate(() => {
    const select = document.querySelector<HTMLSelectElement>('[data-appearance]')!;
    select.value = 'neutral-light';
    select.dispatchEvent(new Event('change'));
  });
  await expect(page.locator('html')).toHaveAttribute('data-ui-theme', 'neutral-light');
  expect(await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())).toBe(fingerprint);
  for (const category of [
    'weather',
    'year',
    'battery',
    'github',
    'calendar',
    'day',
    'moon',
    'countdown',
    'life',
    'clock',
  ]) {
    await page.locator('#studio-category').selectOption(category);
    await expect(get).toBeEnabled();
    await expect(canvas).toBeVisible();
  }
  await page.locator('#studio-import').click();
  await page.locator('#import-payload').fill('{"__proto__":{},"layout":"stack"}');
  await page.getByRole('button', { name: 'Validate and import' }).click();
  await expect(page.locator('#import-error')).toContainText('preserved');
  await page.locator('#import-payload').fill('{"layout":"stack","format":"24h","glow":0.6}');
  await page.getByRole('button', { name: 'Validate and import' }).click();
  await expect(page.locator('#studio-layout')).toHaveValue('stack');
  await expect(get).toBeEnabled();
  await get.click();
  await expect(page.locator('#export-script')).toHaveAttribute('href', /Tilo-Clock\.js$/);
  await expect(page.locator('#export-json')).toHaveValue(/"format": "24h"/);
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(Error('deny')) },
    }),
  );
  await page.getByRole('button', { name: 'Copy settings', exact: true }).click();
  await expect(page.locator('#export-result')).toContainText('selected text');
  expect(errors).toEqual([]);
  expect(unapproved).toEqual([]);
});
test('collection palettes, mobile reflow, keyboard skip link and static content', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await page.keyboard.press(test.info().project.name === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  await menu.click();
  await expect(page.getByRole('dialog', { name: 'Site menu' })).toBeVisible();
  await page.getByRole('button', { name: 'Close menu' }).click();
  await expect(menu).toBeFocused();
  for (const palette of ['original', 'cute', 'retro', 'terminal', 'minimal']) {
    await page.goto('/collections/' + palette + '/');
    await expect(page.locator('html')).toHaveAttribute('data-ui-theme', palette);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  }
  const disabled = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await disabled.newPage();
  await staticPage.goto('/explore/');
  await expect(staticPage.locator('a[data-result]')).toHaveCount(159);
  await disabled.close();
});

test('catalog handoff preserves the chosen layout and installation download', async ({
  page,
  request,
}) => {
  await page.goto('/widgets/clock/orbit/');
  await page.getByRole('link', { name: 'Install default' }).click();
  await expect(page.locator('#install-layout')).toHaveValue('orbit');
  await expect(page.locator('#install-settings')).toHaveValue(/"layout": "orbit"/);
  await expect(page.locator('#install-size')).toHaveText('medium');
  const script = await page.getByRole('link', { name: 'Get Tilo-Clock.js' }).getAttribute('href');
  expect(script).toMatch(/Tilo-Clock\.js$/);
  expect((await request.get(script!)).ok()).toBe(true);
  await page.getByRole('link', { name: 'Customize first' }).click();
  await expect(page.locator('#studio-layout')).toHaveValue('orbit');
  await expect(page.locator('#studio-export')).toBeEnabled();
});

test('Studio recovers from invalid seeds and works without browser storage', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('Blocked storage');
    };
  });
  await page.goto('/studio/?category=clock&layout=unknown&family=medium&theme=cute');
  await expect(page.locator('#studio-layout')).toHaveValue('signature');
  await expect(page.locator('#studio-status')).toContainText('supported Original layout');
  await page.locator('#studio-layout').selectOption('orbit');
  await expect(page.locator('#studio-export')).toBeEnabled();
  await expect(page.locator('#studio-status')).toContainText('storage is unavailable');
});

test('Studio Clock preview produces the same pixels as its catalog thumbnail', async ({ page }) => {
  test.skip(
    test.info().project.name !== 'chromium',
    'The catalog reference PNG is generated with Chromium.',
  );
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { value: 2 }));
  await page.goto('/studio/?category=clock&layout=signature&family=medium&theme=original');
  await expect(page.locator('#studio-canvas')).toBeVisible();
  expect(
    await page.locator('#studio-canvas').evaluate(async (el) => {
      const selected = el as HTMLCanvasElement;
      const thumbnail = document.querySelector<HTMLImageElement>('#preview-fallback img')!;
      await thumbnail.decode();
      const canvas = document.createElement('canvas');
      canvas.width = selected.width;
      canvas.height = selected.height;
      canvas.getContext('2d')!.drawImage(thumbnail, 0, 0);
      return selected.toDataURL() === canvas.toDataURL();
    }),
  ).toBe(true);
});
