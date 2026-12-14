import { spawnSync } from 'node:child_process';
import { exportProcess } from '../src/export.js';
import { downloadPdf } from '../src/background.js';
import { syntheticPdf } from '../test/fixtures/documents.mjs';

const count = Number(process.argv[2]);
if (!count) {
  for (const files of [153, 305]) {
    const child = spawnSync(process.execPath, [process.argv[1], String(files)], { encoding: 'utf8', timeout: 120_000 });
    process.stdout.write(child.stdout ?? '');
    if (child.status !== 0) { process.stderr.write(child.stderr ?? 'Falha de volume'); process.exit(1); }
  }
} else {
  const started = performance.now();
  let written = 0;
  const result = await exportProcess({
    choose: async () => ({ name: 'volume-sintetico.pdf', createWritable: async () => ({ write: async bytes => { written = bytes.length; }, close: async () => {} }) }),
    enumerate: async () => Array.from({ length: count }, (_, index) => ({ kind: index ? 'document' : 'cover', url: `https://seeu.pje.jus.br/seeu/arquivo.do?_tj=synthetic-${index}` })),
    download: async url => {
      const data = syntheticPdf('VOLUME SINTETICO', 1, 512 * 1024);
      const result = await downloadPdf(url, async () => new Response(data));
      const binary = atob(result.base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      return bytes;
    },
  });
  if (result.state !== 'completed' || result.pages !== count || !written) throw new Error(`Ensaio falhou: ${JSON.stringify(result)}`);
  console.log(JSON.stringify({ documents: result.documents, coverPages: result.coverPages, pages: result.pages, inputBytes: result.inputBytes, outputBytes: written, durationMs: Math.round(performance.now() - started), peakRssKiB: process.resourceUsage().maxRSS }));
}
