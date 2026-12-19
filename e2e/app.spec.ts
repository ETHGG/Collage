import { cells, create, expect, makePhotos, reload, signature, start, TALL, test, WIDE } from './helpers.ts';

test('Einführung erscheint einmal und lässt sich erneut aufrufen', async ({ page }) => {
  await start(page, { skipIntro: false });
  for (let i = 0; i < 3; i++) await page.getByTestId('tutorial-next').click();
  await expect(page.getByRole('heading', { name: 'Sichern' })).toBeInViewport();
  await page.getByTestId('tutorial-next').click();
  await expect(page.getByRole('dialog', { name: 'Einführung' })).toHaveCount(0);
  await expect(page.getByTestId('install-hint')).toHaveCount(test.info().project.name === 'iphone' ? 1 : 0);
  await reload(page);
  await expect(page.getByRole('dialog', { name: 'Einführung' })).toHaveCount(0);
  await page.getByTestId('settings').click();
  await page.getByTestId('show-tutorial').click();
  await page.getByTestId('skip').click();
  await expect(page.getByTestId('new')).toBeVisible();
});

test('Hinweisblasen erscheinen beim ersten Mal und verschwinden dauerhaft', async ({ page }) => {
  await start(page, { skipIntro: false });
  await page.getByTestId('skip').click();
  await create(page, 'random', await makePhotos(page, [TALL, WIDE, TALL]));
  for (let i = 0; i < 3; i++) await page.getByTestId('coach').click();
  await expect(page.getByTestId('coach')).toHaveCount(0);
  await page.getByTestId('back').click();
  await page.getByTestId('project').click();
  await expect(page.getByTestId('board')).toBeVisible();
  await expect(page.getByTestId('coach')).toHaveCount(0);
});

for (const [name, size] of [['Hochformat', TALL], ['Querformat', WIDE]] as const) {
  test(`Zufallscollage: ${name}-Fotos bekommen passende Zellen, auch nach Mischen und Formatwechsel`, async ({ page }) => {
    await start(page);
    await create(page, 'random', await makePhotos(page, Array(6).fill(size)));
    const check = async () => {
      const list = await cells(page);
      expect(list).toHaveLength(6);
      for (const c of list) expect(size === TALL ? c.h / c.w : c.w / c.h, JSON.stringify(c)).toBeGreaterThan(0.98);
    };
    await check();
    const seen = new Set([await signature(page)]);
    for (let i = 0; i < 4; i++) {
      await page.getByTestId('shuffle').click();
      await check();
      seen.add(await signature(page));
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
    await page.getByTestId('tool-format').click();
    for (const [key, ratio] of [['1:1', 1], ['9:16', 9 / 16], ['16:9', 16 / 9]] as const) {
      await page.getByTestId(`format-${key}`).click();
      await expect.poll(async () => {
        const b = (await page.getByTestId('board').boundingBox())!;
        return Math.abs(b.width / b.height - ratio) < 0.02;
      }).toBe(true);
      await check();
    }
  });
}

test('Anpinnen hält ein Foto beim Mischen fest, Rückgängig stellt den Stand wieder her', async ({ page }) => {
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, WIDE, TALL, WIDE, TALL, WIDE, TALL]));
  const first = (await cells(page))[0]!;
  await page.mouse.click(first.x + first.w / 2, first.y + first.h / 2);
  await page.getByRole('button', { name: 'Anpinnen' }).click();
  const at = async () => (await cells(page)).find((c) => c.photo === first.photo)!;
  // Die Arbeitsfläche ändert ihre Größe mit der Leiste: relativ zur Fläche vergleichen
  await page.mouse.click((await at()).x + 5 + (await at()).w / 2, (await at()).y + (await at()).h / 2);
  await expect(page.getByTestId('shuffle')).toBeVisible();
  const rel = async () => {
    const b = (await page.getByTestId('board').boundingBox())!;
    const c = await at();
    return [(c.x - b.x) / b.width, (c.y - b.y) / b.height, c.w / b.width, c.h / b.height];
  };
  const before = await rel();
  const sig = await signature(page);
  await page.getByTestId('shuffle').click();
  await expect.poll(() => signature(page)).not.toBe(sig);
  (await rel()).forEach((v, i) => expect(v).toBeCloseTo(before[i]!, 1));
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(() => signature(page)).toBe(sig);
});

test('Selbst bauen: Vorlagen, Tauschen, Trennlinie, Zoomen, Drehen, Entfernen', async ({ page }) => {
  await start(page);
  await create(page, 'manual', await makePhotos(page, [TALL, TALL, WIDE, WIDE]));
  expect(await page.getByTestId('template').count()).toBeGreaterThanOrEqual(6);
  await page.getByTestId('template').first().click();
  await page.getByTestId('tool-layout').click();
  let list = await cells(page);
  expect(list).toHaveLength(4);

  // Tauschen durch Ziehen
  const [a, b] = [list[0]!, list[3]!];
  await page.mouse.move(a.x + a.w / 2, a.y + a.h / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.w / 2, b.y + b.h / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await cells(page))[0]!.photo).toBe(b.photo);
  expect((await cells(page))[3]!.photo).toBe(a.photo);

  // Trennlinie ziehen: die Grenze rechts von oder unter der ersten Zelle
  list = await cells(page);
  const c = list[0]!;
  const board = (await page.getByTestId('board').boundingBox())!;
  const right = c.x + c.w < board.x + board.width - 20;
  const from = right ? { x: c.x + c.w + 2, y: c.y + c.h / 2 } : { x: c.x + c.w / 2, y: c.y + c.h + 2 };
  const sig = await signature(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + (right ? 40 : 0), from.y + (right ? 0 : 40), { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => signature(page)).not.toBe(sig);

  list = await cells(page);
  await page.mouse.click(list[1]!.x + list[1]!.w / 2, list[1]!.y + list[1]!.h / 2);
  const snap = () => page.getByTestId('board').evaluate((e: HTMLCanvasElement) => e.toDataURL());
  await page.waitForTimeout(100);
  const before = await snap();
  await page.getByRole('slider', { name: 'Zoom' }).fill('220');
  await expect.poll(snap).not.toBe(before);
  await page.getByRole('button', { name: 'Drehen' }).click();
  await page.getByRole('button', { name: 'Spiegeln' }).click();
  await page.getByRole('button', { name: 'Zurücksetzen' }).click();
  await page.getByRole('button', { name: 'Entfernen' }).click();
  await expect(page.getByTestId('cell')).toHaveCount(3);
});

test('Zwei-Finger-Geste zoomt das Foto', async ({ page }) => {
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, TALL]));
  const c = (await cells(page))[0]!;
  await page.getByTestId('board').evaluate((el, c) => {
    const fire = (type: string, id: number, x: number, y: number) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
    const x = c.x + c.w / 2, y = c.y + c.h / 2;
    fire('pointerdown', 1, x - 20, y);
    fire('pointerdown', 2, x + 20, y);
    fire('pointermove', 1, x - 50, y);
    fire('pointermove', 2, x + 50, y);
    fire('pointerup', 1, x - 50, y);
    fire('pointerup', 2, x + 50, y);
  }, c);
  await expect(page.getByRole('slider', { name: 'Zoom' })).toHaveValue('250');
});

test('Rahmen, Filter und Text wirken auf das Bild', async ({ page }) => {
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, WIDE, TALL, WIDE]));
  const snap = () => page.getByTestId('board').evaluate((e: HTMLCanvasElement) => e.toDataURL());
  const changes = async (action: () => Promise<unknown>) => {
    await page.waitForTimeout(150);
    const before = await snap();
    await action();
    await expect.poll(snap).not.toBe(before);
  };
  await page.getByTestId('tool-frame').click();
  await changes(() => page.getByRole('slider', { name: 'Abstand' }).fill('80'));
  await changes(() => page.getByRole('slider', { name: 'Ecken' }).fill('70'));
  await page.getByRole('radio', { name: 'Farbe' }).click();
  await changes(() => page.getByRole('button', { name: 'Farbe #1d5a49' }).click());
  await page.getByRole('radio', { name: 'Foto' }).click();
  await changes(() => page.getByRole('button', { name: 'Foto 1 weichgezeichnet' }).click());
  await page.getByRole('radio', { name: 'Struktur' }).click();
  await changes(() => page.getByRole('button', { name: 'Leinen' }).click());

  await page.getByTestId('tool-filter').click();
  await changes(() => page.getByRole('radio', { name: 'Schwarzweiß' }).click());
  await page.getByRole('radio', { name: 'Anpassen' }).click();
  await changes(() => page.getByRole('slider', { name: 'Helligkeit' }).fill('50'));

  await page.getByTestId('tool-text').click();
  await changes(() => page.getByRole('button', { name: 'Text hinzufügen' }).click());
  await changes(() => page.getByRole('textbox', { name: 'Text', exact: true }).fill('Sommer in Lübeck'));
  await changes(() => page.getByRole('button', { name: 'Handschrift' }).click());
});

test('Export liefert JPG und PNG in voller Größe', async ({ page, isMobile, userAgent }) => {
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, WIDE, TALL, WIDE, TALL]));
  await page.getByTestId('export').click();
  const measure = () => page.getByTestId('export-result').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 20;
    const x = c.getContext('2d')!;
    x.drawImage(img, 0, 0, 20, 20);
    return { w: img.naturalWidth, h: img.naturalHeight, colors: new Set(x.getImageData(0, 0, 20, 20).data).size };
  });
  await page.getByRole('radio', { name: 'Standard' }).click();
  await page.getByTestId('render').click();
  let m = await measure();
  expect([m.w, m.h]).toEqual([1080, 1350]);
  expect(m.colors).toBeGreaterThan(30);
  if (userAgent!.includes('iPhone')) {
    // iPhone: kein Ablegen in „Dateien“, sondern das Bild zum Gedrückthalten
    await expect(page.getByTestId('download')).toHaveCount(0);
    await page.getByTestId('save').click();
    await expect(page.getByTestId('save-image')).toBeInViewport();
    const box = (await page.getByRole('dialog', { name: 'In Fotos sichern' }).boundingBox())!;
    expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 390, 664]);
    await page.getByRole('button', { name: 'Fertig', exact: true }).click();
    await expect(page.getByTestId('save-image')).toHaveCount(0);
  } else {
    // Android: ein Tipp speichert die Datei
    expect(isMobile).toBe(true);
    await expect(page.getByTestId('download')).toHaveText('In Fotos sichern');
    const download = page.waitForEvent('download');
    await page.getByTestId('download').click();
    expect((await download).suggestedFilename()).toMatch(/\.jpg$/);
  }
  await page.getByRole('button', { name: 'Andere Einstellungen' }).click();
  await page.getByRole('radio', { name: 'PNG' }).click();
  await page.getByRole('radio', { name: 'Maximal' }).click();
  await page.getByTestId('render').click();
  m = await measure();
  expect(m.w * m.h).toBeLessThan(16_777_216);
  expect(m.w * m.h).toBeGreaterThan(15_000_000);
});

test('EXIF-Ausrichtung wird beachtet', async ({ page }) => {
  await start(page);
  // Quer gespeicherte Bilder mit dem Vermerk „um 90° drehen“ sind in Wahrheit hochkant
  const rotated = (await makePhotos(page, [WIDE, WIDE, WIDE, WIDE])).map((f) => {
    const exif = Buffer.from('ffe100224578696600004d4d002a00000008000101120003000000010006000000000000', 'hex');
    return { ...f, buffer: Buffer.concat([f.buffer.subarray(0, 2), exif, f.buffer.subarray(2)]) };
  });
  await create(page, 'random', rotated);
  for (const c of await cells(page)) expect(c.h).toBeGreaterThan(c.w);
});

test('Projekte werden gespeichert, umbenannt, dupliziert und gelöscht', async ({ page }) => {
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, WIDE, TALL]));
  await page.getByTestId('back').click();
  await reload(page);
  await expect(page.getByTestId('project')).toHaveCount(1);
  const menu = () => page.getByRole('button', { name: /^Optionen für/ }).first().click();
  await menu();
  await page.getByRole('button', { name: 'Umbenennen' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Urlaub');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Urlaub', { exact: true })).toBeVisible();
  await menu();
  await page.getByRole('button', { name: 'Duplizieren' }).click();
  await expect(page.getByTestId('project')).toHaveCount(2);
  await menu();
  await page.getByRole('button', { name: 'Löschen' }).click();
  await page.getByTestId('confirm-delete').click();
  await expect(page.getByTestId('project')).toHaveCount(1);
  await page.getByTestId('project').click();
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true');
});

test('30 große Fotos lassen sich verarbeiten und exportieren', async ({ page }) => {
  test.setTimeout(240_000);
  await start(page);
  const files = await makePhotos(page, Array.from({ length: 30 }, (_, i) => (i % 2 ? [3024, 4032] : [4032, 3024]) as [number, number]));
  await create(page, 'random', files);
  await expect(page.getByTestId('cell')).toHaveCount(30);
  await page.getByTestId('shuffle').click();
  await page.getByTestId('tool-format').click();
  await page.getByTestId('format-9:16').click();
  await page.getByTestId('export').click();
  await page.getByTestId('render').click();
  await expect(page.getByTestId('export-result')).toBeVisible({ timeout: 120_000 });
});

test('Manifest, Symbole und Service Worker sind gültig; die App startet offline', async ({ page, context, request }) => {
  await start(page);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  expect(manifest.start_url).toBe('/Collage/');
  for (const icon of [...manifest.icons.map((i: { src: string }) => i.src), '/Collage/icons/apple-touch-icon.png']) {
    const res = await request.get(icon);
    expect(res.status(), icon).toBe(200);
    expect(res.headers()['content-type']).toContain('image/png');
  }
  for (const link of await page.locator('link[rel="apple-touch-startup-image"]').evaluateAll((l) => l.map((e) => e.getAttribute('href')!))) {
    expect((await request.get(link)).status(), link).toBe(200);
  }
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toContain('/Collage/');
  await page.reload();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  const cached = await page.evaluate(async () => (await fetch('./')).status);
  expect(cached).toBe(200);
  await context.setOffline(false);
});

test('Tipp am Zellrand wählt das Foto, schnelles Zurück speichert ein echtes Vorschaubild', async ({ page }) => {
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, WIDE, TALL, WIDE]));
  const c = (await cells(page))[0]!;
  await page.mouse.click(c.x + c.w - 2, c.y + c.h / 2);
  await expect(page.getByRole('slider', { name: 'Zoom' })).toBeVisible();
  await page.getByRole('button', { name: 'Spiegeln' }).click();
  await page.waitForTimeout(620);
  await page.getByTestId('back').click();
  const colors = () => page.locator('.thumb img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const k = document.createElement('canvas');
    k.width = k.height = 16;
    const x = k.getContext('2d')!;
    x.drawImage(img, 0, 0, 16, 16);
    return new Set(x.getImageData(0, 0, 16, 16).data).size;
  });
  expect(await colors()).toBeGreaterThan(30);
});

test('Beim ersten Start erscheint kein Update-Hinweis', async ({ page }) => {
  await start(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  await expect(page.getByText('Neue Version verfügbar')).toHaveCount(0);
});

test('„Teilen“ übergibt das Bild an das Teilen-Menü', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      (window as any).shared = data!.files!.map((f) => `${f.type} ${f.name}`);
    };
  });
  await start(page);
  await create(page, 'random', await makePhotos(page, [TALL, WIDE]));
  await page.getByTestId('export').click();
  await page.getByTestId('render').click();
  await page.getByTestId('share').click();
  expect(await page.evaluate(() => (window as any).shared)).toEqual([expect.stringMatching(/^image\/jpeg .+\.jpg$/)]);
});

test.describe('am Computer', () => {
  test.use({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15', hasTouch: false });

  test('lädt „Herunterladen“ die Datei', async ({ page }) => {
    test.skip(test.info().project.name !== 'iphone');
    await start(page);
    await create(page, 'random', await makePhotos(page, [TALL, WIDE]));
    await page.getByTestId('export').click();
    await page.getByTestId('render').click();
    const download = page.waitForEvent('download');
    await page.getByTestId('download').click();
    expect((await download).suggestedFilename()).toMatch(/\.jpg$/);
  });
});
