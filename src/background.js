const SEEU = 'https://seeu.pje.jus.br';
const STORAGE = 'https://seeu-transfer.s3.sa-east-1.amazonaws.com';
export const MAX_FILE_BYTES = 32 * 1024 * 1024;

export function approvedUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === SEEU && ['/seeu/arquivo.do', '/seeu/processo/exportar.do'].includes(url.pathname) && url.searchParams.has('_tj') && !url.username && !url.password;
  } catch { return false; }
}

export async function downloadPdf(url, fetcher = fetch) {
  if (!approvedUrl(url)) throw new Error('Referência de documento não autorizada.');
  let response;
  try {
    response = await fetcher(url, { credentials: 'include', signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new Error('Não foi possível baixar um documento. Verifique a conexão e a sessão do SEEU.');
  }
  if (!response.ok) throw new Error(`O download de um documento falhou (HTTP ${response.status}).`);
  if (![SEEU, STORAGE].includes(new URL(response.url || url).origin)) throw new Error('O documento foi redirecionado para um destino não suportado.');
  if (Number(response.headers.get('content-length')) > MAX_FILE_BYTES) throw new Error('Um documento excede o limite de 32 MiB desta versão.');
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MAX_FILE_BYTES) throw new Error('Um documento excede o limite de 32 MiB desta versão.');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    if (/excede o limite/.test(error.message)) throw error;
    throw new Error('A leitura de um documento foi interrompida. Verifique a conexão e a sessão do SEEU.');
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') throw new Error('O SEEU não retornou um PDF. A sessão pode ter expirado.');
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32_768) binary += String.fromCharCode(...bytes.subarray(i, i + 32_768));
  return { base64: btoa(binary), bytes: length };
}

if (globalThis.chrome?.runtime?.onMessage) {
  const inject = tabId => chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['content.js'] });
  chrome.runtime.onInstalled.addListener(async () => {
    const tabs = await chrome.tabs.query({ url: `${SEEU}/*` });
    await Promise.allSettled(tabs.map(tab => inject(tab.id)));
  });
  chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
    if (change.status === 'complete' && tab.url?.startsWith(`${SEEU}/`)) void inject(tabId).catch(() => {});
  });
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'exporta-seeu:pdf') return false;
    if (sender.id !== chrome.runtime.id || !sender.tab || new URL(sender.url).origin !== SEEU) {
      respond({ error: 'Origem da solicitação não autorizada.' });
      return false;
    }
    downloadPdf(message.url).then(result => respond({ result }), error => respond({ error: error.message }));
    return true;
  });
}
