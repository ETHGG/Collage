import { expect, test as base, type Page } from '@playwright/test';

/** Jeder Test schlägt bei Konsolenfehlern fehl und darf keine fremden Server ansprechen. */
export const test = base.extend<{ guard: void }>({
  guard: [async ({ page, baseURL }, use) => {
    const errors: string[] = [];
    const foreign: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.protocol.startsWith('http') && u.origin !== new URL(baseURL!).origin) foreign.push(r.url());
    });
    await use();
    expect(errors, 'Konsolenfehler').toEqual([]);
    expect(foreign, 'fremde Anfragen').toEqual([]);
  }, { auto: true }],
});
export { expect };

const SCENES = [['#e8b27d', '#3f6f8f', '#2f4a3c'], ['#a9cfe0', '#f2c14e', '#5b8a5a'], ['#f0d5c0', '#b5523b', '#4a3f55'], ['#cfe3d4', '#2f7d77', '#1f3a44'], ['#f7e3a1', '#d9714e', '#7a4a32'], ['#dfe6ee', '#6c7f99', '#33404f']];

/** Testfotos (einfache Landschaften), im Browser erzeugt. */
export async function makePhotos(page: Page, sizes: [number, number][]) {
  const data: string[] = await page.evaluate(([sizes, scenes]) => sizes!.map((size, i) => {
    const [w, h] = size as [number, number];
    const [sky, mid, front] = (scenes as string[][])[i % scenes!.length]!;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, mid!);
    g.addColorStop(0.62, sky!);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff4d6';
    x.beginPath();
    x.arc(w * (0.25 + (i % 4) * 0.17), h * 0.28, Math.min(w, h) * 0.09, 0, 7);
    x.fill();
    for (const [color, base, amp] of [[mid, 0.62, 0.13], [front, 0.76, 0.09]] as const) {
      x.fillStyle = color!;
      x.beginPath();
      x.moveTo(0, h);
      for (let k = 0; k <= 20; k++) x.lineTo((w * k) / 20, h * (base + amp * Math.sin(k / 3.1 + i * 1.7 + base * 9)));
      x.lineTo(w, h);
      x.fill();
    }
    return c.toDataURL('image/jpeg', 0.85).split(',')[1]!;
  }), [sizes, SCENES] as const);
  return data.map((b, i) => ({ name: `foto${i + 1}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(b, 'base64') }));
}

/** Lädt neu, nachdem die App ihren Verlauf für die Zurück-Taste aufgeräumt hat. */
export async function reload(page: Page) {
  await page.waitForFunction(() => !history.state?.depth);
  await page.reload();
}

export const TALL: [number, number] = [900, 1200];
export const WIDE: [number, number] = [1200, 900];

export async function start(page: Page, { skipIntro = true } = {}) {
  if (skipIntro) await page.addInitScript(() => {
    localStorage.setItem('collage.tutorial', '1');
    localStorage.setItem('collage.coach', '1');
    localStorage.setItem('collage.installHint', '1');
  });
  await page.goto('./');
}

export async function create(page: Page, mode: 'random' | 'manual', files: Awaited<ReturnType<typeof makePhotos>>) {
  await page.getByTestId('new').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId(`mode-${mode}`).click();
  await (await chooser).setFiles(files);
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 });
}

export const cells = (page: Page) =>
  page.getByTestId('cell').evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { photo: e.getAttribute('data-photo')!, x: r.x, y: r.y, w: r.width, h: r.height };
  }));

export const signature = async (page: Page) => (await cells(page)).map((c) => `${c.photo}:${Math.round(c.x)},${Math.round(c.y)},${Math.round(c.w)},${Math.round(c.h)}`).sort().join('|');
