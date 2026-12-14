// src/background.js
var SEEU = "https://seeu.pje.jus.br";
var STORAGE = "https://seeu-transfer.s3.sa-east-1.amazonaws.com";
var MAX_FILE_BYTES = 32 * 1024 * 1024;
function approvedUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === SEEU && ["/seeu/arquivo.do", "/seeu/processo/exportar.do"].includes(url.pathname) && url.searchParams.has("_tj") && !url.username && !url.password;
  } catch {
    return false;
  }
}
async function downloadPdf(url, fetcher = fetch) {
  if (!approvedUrl(url)) throw new Error("Refer\xEAncia de documento n\xE3o autorizada.");
  let response;
  try {
    response = await fetcher(url, { credentials: "include", signal: AbortSignal.timeout(3e4) });
  } catch {
    throw new Error("N\xE3o foi poss\xEDvel baixar um documento. Verifique a conex\xE3o e a sess\xE3o do SEEU.");
  }
  if (!response.ok) throw new Error(`O download de um documento falhou (HTTP ${response.status}).`);
  if (![SEEU, STORAGE].includes(new URL(response.url || url).origin)) throw new Error("O documento foi redirecionado para um destino n\xE3o suportado.");
  if (Number(response.headers.get("content-length")) > MAX_FILE_BYTES) throw new Error("Um documento excede o limite de 32 MiB desta vers\xE3o.");
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MAX_FILE_BYTES) throw new Error("Um documento excede o limite de 32 MiB desta vers\xE3o.");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {
    });
    if (/excede o limite/.test(error.message)) throw error;
    throw new Error("A leitura de um documento foi interrompida. Verifique a conex\xE3o e a sess\xE3o do SEEU.");
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") throw new Error("O SEEU n\xE3o retornou um PDF. A sess\xE3o pode ter expirado.");
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { base64: btoa(binary), bytes: length };
}
if (globalThis.chrome?.runtime?.onMessage) {
  const inject = (tabId) => chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ["content.js"] });
  chrome.runtime.onInstalled.addListener(async () => {
    const tabs = await chrome.tabs.query({ url: `${SEEU}/*` });
    await Promise.allSettled(tabs.map((tab) => inject(tab.id)));
  });
  chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
    if (change.status === "complete" && tab.url?.startsWith(`${SEEU}/`)) void inject(tabId).catch(() => {
    });
  });
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== "exporta-seeu:pdf") return false;
    if (sender.id !== chrome.runtime.id || !sender.tab || new URL(sender.url).origin !== SEEU) {
      respond({ error: "Origem da solicita\xE7\xE3o n\xE3o autorizada." });
      return false;
    }
    downloadPdf(message.url).then((result) => respond({ result }), (error) => respond({ error: error.message }));
    return true;
  });
}
export {
  MAX_FILE_BYTES,
  approvedUrl,
  downloadPdf
};
