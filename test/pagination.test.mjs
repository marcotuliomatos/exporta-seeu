import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, degrees } from 'pdf-lib';
import { numberPages } from '../src/pagination.js';

test('reproduz fonte, coordenadas e texto nativos, incluindo capa e números de dois dígitos', async () => {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 14; i++) pdf.addPage([595, 842]);
  await numberPages(pdf);
  for (const [index, x] of [[0, 548.42], [1, 548.42], [13, 543.98]]) {
    const page = pdf.getPages()[index];
    const content = Buffer.from(page.getContentStream().getUnencodedContents()).toString();
    assert.ok(content.includes(`${x} 830 Tm`));
    assert.ok(content.includes(`${x} 12 Tm`));
    assert.ok(content.includes(' 8 Tf'));
    assert.ok(content.includes('545 828 cm'));
    assert.deepEqual(page.getSize(), { width: 595, height: 842 });
  }
});

test('numeração mantém orientação e CropBox, com coordenadas no espaço visível', async () => {
  for (const [angle, first, second] of [
    [0, '548.42 830 Tm', '548.42 12 Tm'],
    [90, '12 795.42 Tm', '583 795.42 Tm'],
    [180, '46.58000000000004 12 Tm', '46.58000000000004 830 Tm'],
    [270, '583 46.58000000000004 Tm', '12 46.58000000000004 Tm'],
  ]) {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595, 842]);
    page.setRotation(degrees(angle));
    await numberPages(pdf);
    const content = Buffer.from(page.getContentStream().getUnencodedContents()).toString();
    assert.ok(content.includes(first), `${angle}: header`);
    assert.ok(content.includes(second), `${angle}: footer`);
    assert.equal(page.getRotation().angle, angle);
    assert.deepEqual(page.getCropBox(), { x: 0, y: 0, width: 595, height: 842 });
  }
});
