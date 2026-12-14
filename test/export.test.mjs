import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { inflateSync } from 'node:zlib';
import { PDFDocument, PDFName } from 'pdf-lib';
import { exportProcess } from '../src/export.js';
import { syntheticPdf } from './fixtures/documents.mjs';

function decodedContents(pdf, page) {
  const contents = page.node.Contents();
  const references = contents.asArray ? contents.asArray() : [contents];
  return references.map(reference => {
    const stream = pdf.context.lookup(reference);
    return stream.dict.get(PDFName.of('Filter'))?.toString() === '/FlateDecode' ? inflateSync(stream.contents).toString() : Buffer.from(stream.contents).toString();
  }).join('');
}

function setup(overrides = {}) {
  const events = [];
  const options = {
    choose: () => { events.push('choose'); return { name: 'teste.pdf', createWritable: async () => {
      events.push('writer');
      return { write: async () => events.push('write'), close: async () => events.push('close'), abort: async () => events.push('abort') };
    } }; },
    enumerate: async () => { events.push('enumerate'); return [{ url: 'a' }, { url: 'b' }]; },
    download: async url => { events.push(`download-${url}`); return syntheticPdf(url, url === 'a' ? 1 : 2); },
    report: (state, text) => events.push({ state, text }),
    ...overrides,
  };
  return { options, events };
}

test('fluxo completo escolhe antes de baixar, une A/B/B e confirma somente após fechar a escrita real', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'seeu-output-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const path = join(directory, 'resultado.pdf');
  const { options, events } = setup();
  options.choose = () => { events.push('choose'); return { name: 'resultado.pdf', createWritable: async () => {
    events.push('writer');
    return { write: async bytes => { events.push('write'); await writeFile(path, bytes); }, close: async () => events.push('close') };
  } }; };
  const result = await exportProcess(options);
  assert.equal(result.state, 'completed');
  assert.equal(result.documents, 2);
  assert.equal(result.pages, 3);
  const actions = events.filter(e => typeof e === 'string');
  assert.deepEqual(actions, ['choose', 'enumerate', 'download-a', 'download-b', 'writer', 'write', 'close']);
  assert.ok(events.findIndex(e => e.state === 'completed') > events.indexOf('close'));
  const pdf = await PDFDocument.load(await readFile(path));
  assert.equal(pdf.getPageCount(), 3);
  const texts = pdf.getPages().map(page => decodedContents(pdf, page));
  assert.ok(texts[0].includes('(a - 1)'));
  assert.ok(texts[1].includes('(b - 1)'));
  assert.ok(texts[2].includes('(b - 2)'));
});

test('cancelamento inicial não enumera, baixa, une nem abre escrita', async () => {
  const { options, events } = setup({ choose: async () => { throw Object.assign(new Error(), { name: 'AbortError' }); } });
  const result = await exportProcess(options);
  assert.equal(result.state, 'cancelled');
  assert.equal(events.filter(e => typeof e === 'string').length, 0);
});

test('capa nativa ocupa as primeiras páginas e sua falha impede exportar documentos sem capa', async () => {
  let saved;
  const { options } = setup({
    choose: async () => ({ name: 'com-capa.pdf', createWritable: async () => ({ write: async bytes => { saved = bytes; }, close: async () => {} }) }),
    enumerate: async () => [{ kind: 'cover', url: 'capa' }, { kind: 'document', url: 'autos' }],
    download: async url => syntheticPdf(url, url === 'capa' ? 2 : 1),
  });
  const result = await exportProcess(options);
  assert.equal(result.state, 'completed');
  assert.equal(result.documents, 1);
  assert.equal(result.coverPages, 2);
  const pdf = await PDFDocument.load(saved);
  assert.equal(pdf.getPageCount(), 3);
  assert.ok(decodedContents(pdf, pdf.getPages()[0]).includes('(capa - 1)'));
  assert.ok(decodedContents(pdf, pdf.getPages()[1]).includes('(capa - 2)'));
  let downloads = 0;
  options.download = async () => { downloads++; throw new Error('Falha ao obter capa.'); };
  assert.equal((await exportProcess(options)).state, 'failed');
  assert.equal(downloads, 1);
});

test('falhas de criação, escrita e fechamento nunca reportam sucesso; escrita incompleta é abortada', async () => {
  for (const failure of ['create', 'write', 'close']) {
    const { options, events } = setup();
    options.choose = async () => ({ name: 'falha.pdf', createWritable: async () => {
      if (failure === 'create') throw new Error('permission');
      return {
        write: async () => { if (failure === 'write') throw new Error('disk'); },
        close: async () => { if (failure === 'close') throw new Error('disk'); },
        abort: async () => events.push('abort'),
      };
    } });
    assert.equal((await exportProcess(options)).state, 'failed');
    assert.equal(events.some(e => e.state === 'completed'), false);
    assert.equal(events.includes('abort'), failure !== 'create');
  }
});

test('saída da tela ou erro de download impede união e gravação', async () => {
  let interrupted = false;
  const { options, events } = setup({ isInterrupted: () => interrupted });
  options.download = async () => { interrupted = true; return syntheticPdf('a'); };
  assert.equal((await exportProcess(options)).state, 'failed');
  assert.equal(events.includes('writer'), false);
  const other = setup({ download: async () => { throw new Error('Sem sessão.'); } });
  assert.equal((await exportProcess(other.options)).state, 'failed');
  assert.equal(other.events.includes('writer'), false);
});
