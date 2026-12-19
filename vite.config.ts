import { type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Schreibt nach dem Build den Service Worker mit der Liste aller ausgelieferten Dateien. */
function serviceWorker(): Plugin {
  return {
    name: 'collage-sw',
    apply: 'build',
    closeBundle() {
      const walk = (d: string): string[] =>
        readdirSync(d).flatMap((f) => {
          const p = join(d, f);
          return statSync(p).isDirectory() ? walk(p) : [p];
        });
      const files = walk('dist').filter((f) => !/(sw\.js|\.nojekyll|404\.html|\.woff)$|splash\//.test(f)).sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(f));
      const list = files.map((f) => relative('dist', f).replace(/\\/g, '/')).map((f) => (f === 'index.html' ? '' : f));
      const src = readFileSync('src/pwa/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(list));
      writeFileSync('dist/sw.js', src);
    },
  };
}

export default defineConfig({
  base: '/Collage/',
  test: { include: ['tests/**/*.test.ts'] },
  plugins: [preact(), serviceWorker()],
});
