import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const precache = {
  name: 'm300-precache',
  apply: 'build',
  writeBundle(output, bundle) {
    const files = [...new Set([...Object.keys(bundle), 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'])].sort();
    const worker = readFileSync('public/sw.js', 'utf8');
    const hash = createHash('sha256').update(worker);
    for (const file of files) hash.update(readFileSync(resolve(output.dir, file)));
    const revision = hash.digest('hex').slice(0, 12);
    writeFileSync(resolve(output.dir, 'precache.json'), JSON.stringify({ revision, files }));
    writeFileSync(resolve(output.dir, 'sw.js'), '// ' + revision + '\n' + worker);
  },
};

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 710 },
  plugins: [precache],
});
