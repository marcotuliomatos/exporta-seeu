import { validatePdf } from './pdf.js';

const SEEU = 'https://seeu.pje.jus.br';
export const MAX_TOTAL_BYTES = 512 * 1024 * 1024;

export function coverReference(document) {
  const source = document.getElementById('exportarCapaButton')?.getAttribute('onclick') ?? '';
  const reference = source.match(/window\.open\(['"]([^'"]+)['"]/)?.[1];
  if (!reference) throw new Error('Não foi possível identificar a exportação nativa da capa.');
  const url = new URL(reference, `${SEEU}/seeu/visualizacaoProcesso.do`);
  if (url.origin !== SEEU || url.pathname !== '/seeu/processo/exportar.do' || !url.searchParams.has('_tj')) throw new Error('A referência da capa não foi reconhecida.');
  return { kind: 'cover', url: url.href };
}

export function formParameters(form) {
  const params = new URLSearchParams();
  for (const input of form.querySelectorAll('input,select,textarea')) {
    if (!input.name || input.disabled || /^(submit|button|reset|image|file)$/i.test(input.type)) continue;
    if (/^(checkbox|radio)$/i.test(input.type) && !input.checked) continue;
    if (input.tagName === 'SELECT' && input.multiple) {
      for (const option of input.querySelectorAll('option:checked')) params.append(input.name, option.value);
    } else params.append(input.name, input.value ?? '');
  }
  return params;
}

export async function fetchHtml(url, body, fetcher = fetch) {
  let response;
  try {
    response = await fetcher(url, { method: 'POST', credentials: 'same-origin', body, signal: AbortSignal.timeout(30_000) });
  } catch { throw new Error('Falha de conexão ao listar documentos. Verifique a sessão do SEEU.'); }
  if (!response.ok) throw new Error(`Não foi possível listar os documentos (HTTP ${response.status}).`);
  const charset = response.headers.get('content-type')?.match(/charset=([\w-]+)/i)?.[1] ?? 'utf-8';
  try { return new TextDecoder(charset).decode(await response.arrayBuffer()); }
  catch { throw new Error('Não foi possível ler a lista de documentos.'); }
}

export async function enumerateDocuments(document, { getHtml = fetchHtml, parse = text => new DOMParser().parseFromString(text, 'text/html'), progress = () => {} } = {}) {
  const form = document.querySelector('form[name="processoForm"]');
  if (!form) throw new Error('Abra a tela do processo antes de exportar.');
  const cover = coverReference(document);
  const action = new URL(form.getAttribute('action'), `${SEEU}/seeu/visualizacaoProcesso.do`);
  if (action.origin !== SEEU || action.pathname !== '/seeu/visualizacaoProcesso.do') throw new Error('A tela do processo não é compatível com esta versão.');
  const params = formParameters(form);
  const pageSize = Number(params.get('movimentacoesPageSize'));
  if (![250, 500, 1000].includes(pageSize)) throw new Error('Tamanho de página de movimentações não reconhecido.');
  params.set('movimentacoesSortColumn', 'mov.codDocumento');
  params.set('movimentacoesSortOrder', 'asc');
  const sequences = new Set();
  const references = new Set();
  const documents = [];
  let previous = -Infinity;
  for (let page = 1; page <= 1000; page++) {
    params.set('movimentacoesPageNumber', String(page));
    const html = await getHtml(action.href, new URLSearchParams(params));
    const parsed = parse(html);
    const table = parsed.querySelector('table.resultTable');
    if (!table || Number(parsed.querySelector('[name=movimentacoesPageNumber]')?.value) !== page) {
      throw new Error('O SEEU não retornou a página solicitada. A sessão pode ter expirado.');
    }
    if (parsed.querySelector('[name=movimentacoesSortOrder]')?.value.toLowerCase() !== 'asc') {
      throw new Error('Não foi possível confirmar a ordem dos autos.');
    }
    const rows = [...table.querySelectorAll('tr[id^="rowmovimentacoes"]')];
    const next = parsed.querySelector('[class*="arrowNext"]');
    const count = parsed.body.textContent.match(/Total de registros nesta p[^:]*:\s*(\d+)/i)?.[1];
    if (!next || count === undefined || Number(count) !== rows.length || rows.length > pageSize) {
      throw new Error('Não foi possível confirmar que a lista de movimentações está completa.');
    }
    for (const row of rows) {
      const movement = row.previousElementSibling;
      const sequence = Number(movement?.cells?.[1]?.textContent.trim() ?? movement?.querySelectorAll('td')[1]?.textContent.trim());
      if (!Number.isInteger(sequence) || sequences.has(sequence) || sequence <= previous) {
        throw new Error('A lista contém movimentações repetidas ou fora da ordem dos autos.');
      }
      previous = sequence;
      sequences.add(sequence);
      const link = movement.querySelector('a[class^="linkArquivosmovimentacoes"]');
      if (!link) continue;
      const script = link.parentElement.querySelector('script')?.textContent ?? '';
      const reference = script.match(/["']([^"'\n]*\/processo\/movimentacaoArquivoDocumento\.do[^"'\n]*)["']/)?.[1];
      if (!reference) throw new Error('Uma movimentação não forneceu sua lista de documentos.');
      const listUrl = new URL(reference, action);
      if (listUrl.origin !== SEEU || listUrl.pathname !== '/seeu/processo/movimentacaoArquivoDocumento.do') throw new Error('Referência de anexos não reconhecida.');
      const fragment = parse(await getHtml(listUrl.href, new URLSearchParams({ tipoLayout: '1' })));
      const files = [...fragment.querySelectorAll('a[href]')].filter(a => new URL(a.getAttribute('href'), action).pathname === '/seeu/arquivo.do');
      if (!files.length) throw new Error('Uma lista de anexos retornou vazia. A exportação não pode ser considerada completa.');
      for (const file of files) {
        if (!/\.pdf$/i.test(file.textContent.trim())) throw new Error('Há um documento em formato diferente de PDF. A exportação foi interrompida para não omiti-lo.');
        const url = new URL(file.getAttribute('href'), action);
        if (url.origin !== SEEU || !url.searchParams.has('_tj')) throw new Error('Referência de PDF não reconhecida.');
        if (references.has(url.href)) continue;
        references.add(url.href);
        documents.push({ kind: 'document', url: url.href, sequence, index: documents.length + 1 });
      }
    }
    progress(page, documents.length);
    if (/arrowNextOff/.test(next.className)) {
      if (!documents.length) throw new Error('Não há documentos PDF acessíveis para exportar neste processo.');
      return [cover, ...documents];
    }
    if (!rows.length) throw new Error('A paginação não avançou.');
  }
  throw new Error('A lista ultrapassou o limite de paginação desta versão.');
}

export async function downloadDocuments(documents, download, progress = () => {}) {
  const buffers = [];
  let totalBytes = 0;
  let pages = 0;
  let coverPages = 0;
  for (let index = 0; index < documents.length; index++) {
    const bytes = await download(documents[index].url);
    totalBytes += bytes.length;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error('Os documentos ultrapassam o limite total de 512 MiB desta versão.');
    const pdf = await validatePdf(bytes);
    pages += pdf.getPageCount();
    if (documents[index].kind === 'cover') coverPages += pdf.getPageCount();
    buffers.push(bytes);
    progress(index + 1, documents.length);
  }
  return { buffers, pages, coverPages, totalBytes };
}
