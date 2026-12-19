// Erzeugt die iOS-Startbilder und die <link>-Zeilen in index.html.  Aufruf: node scripts/splash.mjs
import { webkit } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const icon = `data:image/png;base64,${readFileSync('public/icons/icon-512.png').toString('base64')}`;
const devices = [[390, 844, 3], [393, 852, 3], [430, 932, 3], [428, 926, 3], [375, 812, 3], [414, 896, 2], [375, 667, 2], [402, 874, 3], [440, 956, 3]];
const browser = await webkit.launch();
const links = [];
for (const [w, h, r] of devices) {
  for (const [scheme, bg] of [['light', '#fbfbfa'], ['dark', '#000000']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: r });
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${bg}"><img src="${icon}" style="width:112px;height:112px;border-radius:26px"></body>`);
    const name = `splash/${w * r}x${h * r}-${scheme}.png`;
    await page.screenshot({ path: `public/${name}` });
    await page.close();
    links.push(`<link rel="apple-touch-startup-image" href="/Collage/${name}" media="screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait) and (prefers-color-scheme: ${scheme})">`);
  }
}
await browser.close();
const html = readFileSync('index.html', 'utf8').replace(/<!-- splash -->[\s\S]*<!-- \/splash -->/, `<!-- splash -->\n${links.join('\n')}\n<!-- /splash -->`);
writeFileSync('index.html', html);
