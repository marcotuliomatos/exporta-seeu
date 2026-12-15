import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { courtRelation } from '../src/court.js';

function fixture(active, process) {
  return parseHTML(`<html><body><a id="areaatuacao">${active}</a><table id="informacoesProcessuais"><tr><td><label>Juízo:</label></td><td>${process}</td></tr></table></body></html>`).document;
}

test('compara juízos completos, normalizando somente Unicode, caixa e espaços', () => {
  assert.equal(courtRelation(fixture('  Vara de Execuções\u00a0Penais A ', 'VARA DE EXECUÇÕES PENAIS A')), 'same');
  assert.equal(courtRelation(fixture('Vara 1', 'Vara 10')), 'different');
  assert.equal(courtRelation(fixture('Vara A', 'Vara B')), 'different');
});

test('dados ausentes, vazios ou ambíguos nunca confirmam vara diferente', () => {
  assert.equal(courtRelation(fixture('', 'Vara A')), 'unknown');
  assert.equal(courtRelation(fixture('Vara A', '')), 'unknown');
  const missing = fixture('Vara A', 'Vara B');
  missing.getElementById('areaatuacao').remove();
  assert.equal(courtRelation(missing), 'unknown');
  const ambiguous = fixture('Vara A', 'Vara B');
  ambiguous.body.append(ambiguous.getElementById('areaatuacao').cloneNode(true));
  assert.equal(courtRelation(ambiguous), 'unknown');
});
