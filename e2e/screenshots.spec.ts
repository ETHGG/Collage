// Erzeugt die Bildschirmfotos für die README:  SHOTS=1 npx playwright test screenshots
import { create, makePhotos, start, TALL, test, WIDE } from './helpers.ts';

test.skip(!process.env.SHOTS, 'nur auf Wunsch');

for (const scheme of ['light', 'dark'] as const) {
  test(`Bildschirmfotos ${scheme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: scheme });
    const shot = async (name: string) => {
      await page.waitForTimeout(450);
      await page.screenshot({ path: `docs/screenshots/${name}-${scheme}.png`, scale: 'css' });
    };
    await start(page, { skipIntro: false });
    await shot('01-einfuehrung');
    await page.getByTestId('tutorial-next').click();
    await shot('02-einfuehrung');
    await page.getByTestId('skip').click();
    await shot('03-start-leer');
    await page.getByTestId('new').click();
    await shot('04-neu');
    await page.keyboard.press('Escape');
    const files = await makePhotos(page, [TALL, WIDE, TALL, WIDE, WIDE, TALL, TALL]);
    await create(page, 'random', files);
    await shot('05-hinweis');
    for (let i = 0; i < 3; i++) await page.getByTestId('coach').click();
    await shot('06-editor');
    await page.getByTestId('tool-layout').click();
    await shot('07-layout');
    await page.getByTestId('tool-format').click();
    await page.waitForTimeout(800);
    await shot('08-format');
    await page.getByTestId('tool-frame').click();
    await page.getByRole('slider', { name: 'Ecken' }).fill('30');
    await shot('09-rahmen');
    await page.getByTestId('tool-filter').click();
    await shot('10-filter');
    await page.getByTestId('tool-text').click();
    await page.getByRole('button', { name: 'Text hinzufügen' }).click();
    await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Sommer am See');
    await page.getByRole('textbox', { name: 'Text', exact: true }).blur();
    await shot('11-text');
    await page.getByTestId('tool-text').click();
    const cell = (await page.getByTestId('cell').first().boundingBox())!;
    await page.mouse.click(cell.x + 30, cell.y + 30);
    await shot('12-foto');
    await page.getByTestId('export').click();
    await shot('13-sichern');
    await page.getByTestId('render').click();
    await page.getByTestId('export-result').waitFor();
    await shot('14-fertig');
    await page.getByRole('button', { name: 'Schließen' }).click();
    await page.getByTestId('back').click();
    await create(page, 'manual', await makePhotos(page, [WIDE, TALL, TALL, WIDE]));
    await shot('15-vorlagen');
    await page.getByTestId('back').click();
    await shot('16-start');
    await page.getByTestId('settings').click();
    await shot('17-einstellungen');
  });
}
