import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';

async function fixture(active = 'Vara A', process = 'Vara B') {
  const { document, MutationObserver, Event } = parseHTML(`<html><body>
    <a id="areaatuacao">${active}</a>
    <table id="informacoesProcessuais"><tr><td><label>Juízo:</label></td><td>${process}</td></tr></table>
    <div><table><tbody><tr><td><input id="exportarCapaButton" class="button" value="Capa"></td></tr><tr><td><input id="exportarProcessoButton" class="button" type="button" value="Processo" onclick="nativeFlow()"></td></tr>
    <tr id="exporta-seeu-row"><td><input id="exporta-seeu-button" value="Processo de outra vara"></td></tr>
    </tbody></table></div></body></html>`);
  let choices = 0;
  const context = vm.createContext({ document, MutationObserver, setTimeout, TextEncoder, TextDecoder, Uint8Array, atob, AbortController,
    window: document.defaultView,
    showSaveFilePicker: async () => { choices++; throw Object.assign(new Error(), { name: 'AbortError' }); },
  });
  const source = await readFile('extension/content.js', 'utf8');
  const original = document.getElementById('exportarProcessoButton');
  vm.runInContext(source, context);
  vm.runInContext(source, context);
  return { document, Event, context, source, original, get choices() { return choices; } };
}

test('vara diferente usa o botão original, remove opção antiga e bloqueia fluxo nativo e clique duplo', async () => {
  const f = await fixture();
  const { document, Event, context, original: button } = f;
  assert.equal(document.querySelectorAll('#exporta-seeu-button').length, 0);
  assert.equal(document.querySelectorAll('#exportarProcessoButton').length, 1);
  assert.equal(button.value, 'Processo');
  assert.equal(button, document.getElementById('exportarProcessoButton'));
  assert.equal(button.getAttribute('onclick'), 'nativeFlow()');
  let nativeExports = 0;
  button.onclick = () => { nativeExports++; };
  button.parentElement.addEventListener('click', () => { nativeExports++; });
  button.dispatchEvent(new Event('click', { bubbles: true }));
  button.dispatchEvent(new Event('click', { bubbles: true }));
  await new Promise(accept => setTimeout(accept, 0));
  assert.equal(f.choices, 1);
  assert.equal(nativeExports, 0);
  assert.equal(document.getElementById('exporta-seeu-status').dataset.state, 'cancelled');
  assert.equal(button.disabled, false);
  context.__exportaSeeuDispose();
});

test('mesma vara mantém a ação nativa sem abrir seletor nem impedir o clique', async () => {
  const f = await fixture('Vara A', 'Vara A');
  let nativeExports = 0;
  f.original.onclick = () => { nativeExports++; };
  const event = new f.Event('click', { bubbles: true, cancelable: true });
  f.original.dispatchEvent(event);
  assert.equal(nativeExports, 1);
  assert.equal(f.choices, 0);
  assert.equal(event.defaultPrevented, false);
  assert.equal(f.original.getAttribute('onclick'), 'nativeFlow()');
  f.context.__exportaSeeuDispose();
});

test('campos inconclusivos mantêm ação nativa; a decisão é recalculada em cada clique', async () => {
  const f = await fixture('', 'Vara A');
  let nativeExports = 0;
  f.original.onclick = () => { nativeExports++; };
  const click = () => f.original.dispatchEvent(new f.Event('click', { bubbles: true, cancelable: true }));
  click();
  assert.equal(nativeExports, 1);
  assert.equal(f.choices, 0);
  f.document.getElementById('areaatuacao').textContent = 'Vara B';
  click();
  await new Promise(accept => setTimeout(accept, 0));
  assert.equal(nativeExports, 1);
  assert.equal(f.choices, 1);
  f.document.getElementById('areaatuacao').textContent = 'Vara A';
  click();
  assert.equal(nativeExports, 2);
  assert.equal(f.choices, 1);
  f.context.__exportaSeeuDispose();
  f.document.getElementById('areaatuacao').textContent = 'Vara B';
  click();
  assert.equal(nativeExports, 3);
});

test('substituição do botão é acompanhada sem duplicar handlers na reinjeção', async () => {
  const f = await fixture();
  const replacement = f.original.cloneNode(false);
  f.original.replaceWith(replacement);
  await new Promise(accept => setTimeout(accept, 0));
  vm.runInContext(f.source, f.context);
  replacement.dispatchEvent(new f.Event('click', { bubbles: true }));
  await new Promise(accept => setTimeout(accept, 0));
  assert.equal(f.choices, 1);
  assert.equal(f.document.querySelectorAll('#exportarProcessoButton').length, 1);
  f.context.__exportaSeeuDispose();
});
