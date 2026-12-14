import { build } from 'esbuild';
import { mkdir, copyFile, readFile } from 'node:fs/promises';

const manifest = JSON.parse(await readFile('extension/manifest.json', 'utf8'));

await mkdir('extension/vendor', { recursive: true });
for (const [source, destination] of [
  ['pdf-lib/LICENSE.md', 'pdf-lib.LICENSE.md'],
  ['@pdf-lib/standard-fonts/LICENSE.md', 'standard-fonts.LICENSE.md'],
  ['@pdf-lib/upng/LICENSE', 'upng.LICENSE.txt'],
  ['pako/LICENSE', 'pako.LICENSE.txt'],
  ['tslib/LICENSE.txt', 'tslib.LICENSE.txt'],
  ['tslib/CopyrightNotice.txt', 'tslib.CopyrightNotice.txt'],
]) await copyFile(`node_modules/${source}`, `extension/vendor/${destination}`);
for (const name of ['content', 'background']) {
  await build({
    entryPoints: [`src/${name}.js`], outfile: `extension/${name}.js`, bundle: true,
    format: name === 'background' ? 'esm' : 'iife', target: 'chrome120', legalComments: 'eof',
    define: { __EXPORTA_SEEU_VERSION__: JSON.stringify(manifest.version) },
  });
}
