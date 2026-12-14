import { enumerateDocuments, fetchHtml } from './collect.js';
import { exportProcess } from './export.js';

(() => {
  document.getElementById('exporta-seeu-probe')?.remove();
  const original = document.getElementById('exportarProcessoButton');
  if (!original) return;
  if (globalThis.__exportaSeeuVersion === __EXPORTA_SEEU_VERSION__ && document.getElementById('exporta-seeu-button')) return;
  globalThis.__exportaSeeuDispose?.();
  document.getElementById('exporta-seeu-row')?.remove();
  globalThis.__exportaSeeuVersion = __EXPORTA_SEEU_VERSION__;
  let active = false;
  let disposed = false;
  let controller;
  let peakHeapBytes = 0;
  const status = document.createElement('div');
  status.id = 'exporta-seeu-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.title = 'Clique para fechar';
  status.style.cssText = 'display:none;position:fixed;bottom:16px;right:16px;z-index:2147483647;max-width:440px;padding:12px 16px;background:white;color:#163654;border:1px solid #398fe2;border-radius:8px;font:14px sans-serif;box-shadow:0 2px 12px #0002';
  status.style.cursor = 'pointer';
  status.addEventListener('click', event => {
    event.stopPropagation();
    status.style.display = 'none';
  });
  document.getElementById(status.id)?.remove();
  document.body.append(status);
  const report = (state, text) => {
    status.dataset.state = state;
    status.textContent = text;
    status.style.display = 'block';
    peakHeapBytes = Math.max(peakHeapBytes, globalThis.performance?.memory?.usedJSHeapSize ?? 0);
    status.dataset.peakHeapBytes = String(peakHeapBytes);
  };
  const run = async event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (active) return;
    active = true;
    const started = Date.now();
    const button = document.getElementById('exporta-seeu-button');
    button.disabled = true;
    controller = new AbortController();
    try {
      const result = await exportProcess({
        choose: () => showSaveFilePicker({
        suggestedName: 'processo-seeu.pdf',
        types: [{ description: 'Documento PDF', accept: { 'application/pdf': ['.pdf'] } }],
        excludeAcceptAllOption: true,
        }),
        enumerate: progress => enumerateDocuments(document, { progress, getHtml: (url, body) => fetchHtml(url, body,
          (input, options) => fetch(input, { ...options, signal: AbortSignal.any([options.signal, controller.signal]) })),
        }),
        download: async url => {
          let response;
          try { response = await chrome.runtime.sendMessage({ type: 'exporta-seeu:pdf', url }); }
          catch { throw new Error('A conexão com a extensão foi interrompida. Abra novamente a tela do processo e tente outra exportação.'); }
          if (response?.error) throw new Error(response.error);
          if (!response?.result?.base64) throw new Error('O download não retornou o conteúdo esperado.');
          const binary = atob(response.result.base64);
          const bytes = new Uint8Array(binary.length);
          for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
          return bytes;
        },
        report, isInterrupted: () => disposed || controller.signal.aborted,
      });
      for (const [key, value] of Object.entries(result)) if (key !== 'error') status.dataset[key] = String(value);
      status.dataset.durationMs = String(Date.now() - started);
    } catch (error) {
      report('failed', 'Não foi possível concluir a exportação.');
    } finally {
      active = false;
      button.disabled = false;
    }
  };
  const mount = () => {
    if (document.getElementById('exporta-seeu-button')) return;
    const source = document.getElementById('exportarProcessoButton');
    if (!source) return;
    const row = document.createElement('tr');
    row.id = 'exporta-seeu-row';
    const cell = document.createElement('td');
    const button = document.createElement('input');
    button.className = source.className;
    button.style.cssText = source.style.cssText;
    button.id = 'exporta-seeu-button';
    button.type = 'button';
    button.value = 'Processo de outra vara';
    button.style.width = 'auto';
    button.style.minWidth = '134px';
    button.style.paddingInline = '16px';
    button.disabled = active;
    button.addEventListener('click', run, true);
    cell.append(button);
    row.append(cell);
    source.closest('tr').after(row);
  };
  const observer = new MutationObserver(mount);
  observer.observe(original.closest('table').parentElement, { childList: true, subtree: true });
  mount();
  const pageHide = () => {
    controller?.abort();
    if (active) report('failed', 'A exportação foi interrompida pela saída da tela. Inicie novamente se necessário.');
  };
  globalThis.__exportaSeeuDispose = () => {
    disposed = true;
    observer.disconnect();
    document.getElementById('exporta-seeu-row')?.remove();
    status.remove();
    controller?.abort();
    window.removeEventListener('pagehide', pageHide);
  };
  window.addEventListener('pagehide', pageHide);
})();
