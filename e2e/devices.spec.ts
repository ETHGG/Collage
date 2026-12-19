import { cells, create, expect, makePhotos, start, TALL, test, WIDE } from './helpers.ts';

const project = () => test.info().project.name;

test('Zurück schließt erst Ebenen und führt dann zur Übersicht', async ({ page }) => {
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, WIDE, TALL]));
  await page.getByTestId('tool-frame').click();
  await page.getByTestId('export').click();
  await page.waitForTimeout(100);
  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Sichern' })).toHaveCount(0);
  await expect(page.getByRole('slider', { name: 'Abstand' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('slider', { name: 'Abstand' })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByTestId('project')).toHaveCount(1);
  expect(page.url()).toContain('/Collage/');
  // Danach stimmt der Verlauf noch: ein Fenster öffnen, schließen, erneut mit Zurück schließen
  await page.getByTestId('new').click();
  await page.getByRole('button', { name: 'Schließen' }).click();
  await page.waitForTimeout(100);
  await page.getByTestId('settings').click();
  await page.waitForTimeout(100);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('new')).toBeVisible();
});

test('Installationsangebot passt zum Gerät', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('collage.tutorial', '1'));
  await page.goto('./');
  await expect(page.getByTestId('new')).toBeVisible();
  if (project() !== 'android') {
    await expect(page.getByTestId('install-hint')).toContainText('Zum Home-Bildschirm');
    return;
  }
  await expect(page.getByTestId('install-hint')).toHaveCount(0);
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt') as any;
    e.prompt = async () => ((window as any).prompted = true);
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    dispatchEvent(e);
  });
  await page.getByTestId('install').click();
  expect(await page.evaluate(() => (window as any).prompted)).toBe(true);
});

test('Tablet zeigt alle Formate auf einen Blick, auch im Querformat', async ({ page }) => {
  test.skip(project() !== 'ipad');
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, WIDE, TALL, WIDE]));
  await page.getByTestId('tool-format').click();
  for (const viewport of [{ width: 810, height: 1080 }, { width: 1080, height: 810 }]) {
    await page.setViewportSize(viewport);
    await expect(page.getByTestId('format-a4l')).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('format-1:1')).toBeInViewport({ ratio: 1 });
    await expect.poll(async () => (await page.getByTestId('board').boundingBox())!.height).toBeGreaterThan(300);
    for (const tool of ['layout', 'text']) await expect(page.getByTestId(`tool-${tool}`)).toBeInViewport({ ratio: 1 });
    expect(await cells(page)).toHaveLength(4);
  }
});
