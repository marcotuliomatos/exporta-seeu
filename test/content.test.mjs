import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

test('botão integrado, sem duplicação e cancelamento antes de qualquer processamento', async () => {
  const { document, MutationObserver, Event } = parseHTML('<html><body><div><table><tbody><tr><td><input id="exportarCapaButton" class="button" value="Capa"></td></tr><tr><td><input id="exportarProcessoButton" class="button" type="button" value="Processo" onclick="throw new Error()"></td></tr></tbody></table></div></body></html>');
  let choices = 0;
  const context = vm.createContext({ document, MutationObserver, setTimeout, TextEncoder, TextDecoder, Uint8Array, atob, AbortController,
    window: document.defaultView,
    showSaveFilePicker: async () => { choices++; throw Object.assign(new Error(), { name: 'AbortError' }); },
  });
  const source = await readFile('extension/content.js', 'utf8');
  vm.runInContext(source, context);
  vm.runInContext(source, context);
  const button = document.getElementById('exporta-seeu-button');
  assert.equal(document.querySelectorAll('#exporta-seeu-button').length, 1);
  assert.equal(button.value, 'Processo de outra vara');
  assert.equal(button.closest('tr').previousElementSibling.querySelector('input').id, 'exportarProcessoButton');
  assert.equal(button.getAttribute('onclick'), null);
  let nativeExports = 0;
  button.onclick = () => { nativeExports++; };
  button.parentElement.addEventListener('click', () => { nativeExports++; });
  button.dispatchEvent(new Event('click', { bubbles: true }));
  button.dispatchEvent(new Event('click', { bubbles: true }));
  await new Promise(accept => setTimeout(accept, 0));
  assert.equal(choices, 1);
  assert.equal(nativeExports, 0);
  assert.equal(document.getElementById('exporta-seeu-status').dataset.state, 'cancelled');
  assert.equal(button.disabled, false);
  context.__exportaSeeuDispose();
});
