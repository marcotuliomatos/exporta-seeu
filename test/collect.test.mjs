import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from 'linkedom';
import { enumerateDocuments, downloadDocuments, fetchHtml } from '../src/collect.js';
import { downloadPdf, approvedUrl, MAX_FILE_BYTES } from '../src/background.js';
import { validatePdf } from '../src/pdf.js';
import { syntheticPdf, expiredSession } from './fixtures/documents.mjs';
import { processPage, attachmentList } from './fixtures/seeu.mjs';

const parse = html => new DOMParser().parseFromString(html, 'text/html');
const initial = () => parse(processPage(1, [{ sequence: 1 }]));

test('enumera todas as páginas e anexos, preservando nomes iguais e eliminando somente referências repetidas', async () => {
  const calls = [];
  const documents = await enumerateDocuments(initial(), { parse, getHtml: async (url, params) => {
    calls.push(new URL(url).pathname);
    if (url.includes('visualizacaoProcesso')) {
      assert.equal(params.get('movimentacoesSortOrder'), 'asc');
      return params.get('movimentacoesPageNumber') === '1'
        ? processPage(1, [{ sequence: 1 }, { sequence: 2, files: false }], true)
        : processPage(2, [{ sequence: 3 }]);
    }
    return url.endsWith('synthetic-1') ? attachmentList(['a', 'b', 'a']) : attachmentList(['c']);
  } });
  assert.equal(documents[0].kind, 'cover');
  assert.equal(new URL(documents[0].url).pathname, '/seeu/processo/exportar.do');
  assert.deepEqual(documents.slice(1).map(d => d.sequence), [1, 1, 3]);
  assert.equal(new Set(documents.map(d => d.url)).size, 4);
  assert.equal(calls.filter(path => path.endsWith('visualizacaoProcesso.do')).length, 2);
});

test('recusa lista vazia, resposta de login, página repetida, sequência fora de ordem e formato não PDF', async () => {
  for (const [page, fragment, expected] of [
    [expiredSession, '', /sessão pode ter expirado/],
    [processPage(2, [{ sequence: 1 }]), '', /página solicitada/],
    [processPage(1, []), '', /Não há documentos/],
    [processPage(1, [{ sequence: 2, files: false }, { sequence: 1 }]), '', /fora da ordem/],
    [processPage(1, [{ sequence: 1 }]), attachmentList(['a'], 'docx'), /formato diferente/],
    [processPage(1, [{ sequence: 1 }]), attachmentList([]), /anexos retornou vazia/],
  ]) {
    await assert.rejects(enumerateDocuments(initial(), { parse, getHtml: async url => url.includes('visualizacao') ? page : fragment }), expected);
  }
});

test('download é sequencial, valida cada PDF e interrompe ao encontrar conteúdo inválido', async () => {
  const docs = [{ url: 'a' }, { url: 'b' }];
  let active = 0;
  const result = await downloadDocuments(docs, async url => {
    assert.equal(active++, 0);
    await new Promise(accept => setTimeout(accept, 1));
    active--;
    return syntheticPdf(url, url === 'a' ? 1 : 2);
  });
  assert.equal(result.pages, 3);
  let requests = 0;
  await assert.rejects(downloadDocuments(docs, async () => { requests++; return new TextEncoder().encode(expiredSession); }), /não é PDF/);
  assert.equal(requests, 1);
});

test('worker restringe rota/origem, autentica, limita tamanho e rejeita HTTP/HTML', async () => {
  const url = 'https://seeu.pje.jus.br/seeu/arquivo.do?_tj=synthetic';
  assert.equal(approvedUrl('https://example.com/seeu/arquivo.do?_tj=a'), false);
  assert.equal(approvedUrl('https://seeu.pje.jus.br/seeu/usuario/logon.do?_tj=a'), false);
  let calls = 0;
  const result = await downloadPdf(url, async (_, options) => {
    calls++;
    assert.equal(options.credentials, 'include');
    assert.ok(options.signal instanceof AbortSignal);
    return new Response(syntheticPdf('A'));
  });
  assert.equal(atob(result.base64).slice(0, 5), '%PDF-');
  assert.equal(calls, 1);
  await assert.rejects(downloadPdf(url, async () => new Response('', { status: 403 })), /HTTP 403/);
  await assert.rejects(downloadPdf(url, async () => new Response(expiredSession)), /não retornou um PDF/);
  await assert.rejects(downloadPdf(url, async () => new Response('', { headers: { 'content-length': String(MAX_FILE_BYTES + 1) } })), /32 MiB/);
  await assert.rejects(downloadPdf(url, async () => { throw new DOMException('timeout', 'TimeoutError'); }), /Não foi possível baixar/);
});

test('falha de rede e de HTTP na enumeração são finitas e não repetem requisição', async () => {
  let calls = 0;
  await assert.rejects(fetchHtml('https://seeu.pje.jus.br', new URLSearchParams(), async () => { calls++; throw new Error('network'); }), /Falha de conexão/);
  assert.equal(calls, 1);
  await assert.rejects(fetchHtml('https://seeu.pje.jus.br', new URLSearchParams(), async () => new Response('', { status: 500 })), /HTTP 500/);
});

test('PDF protegido/corrompido e fluxo de bytes interrompido falham sem omitir documentos', async () => {
  const protectedPdf = new TextEncoder().encode(new TextDecoder().decode(syntheticPdf('A')).replace('/Root 1 0 R', '/Root 1 0 R /Encrypt 1 0 R'));
  await assert.rejects(validatePdf(protectedPdf), /protegido/);
  await assert.rejects(validatePdf(new TextEncoder().encode('%PDF-1.7\ninvalid')), /corrompido/);
  await assert.rejects(downloadPdf('https://seeu.pje.jus.br/seeu/arquivo.do?_tj=synthetic', async () => new Response(new ReadableStream({ start(controller) { controller.error(new Error('interrupted')); } }))), /leitura de um documento foi interrompida/);
});
