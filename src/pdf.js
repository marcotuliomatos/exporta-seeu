import { PDFDocument } from 'pdf-lib';
import { numberPages } from './pagination.js';

export async function validatePdf(bytes) {
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
    throw new Error('O SEEU retornou um conteúdo que não é PDF. Verifique se a sessão continua ativa.');
  }
  try {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    if (pdf.isEncrypted || pdf.getPageCount() === 0) throw new Error('invalid');
    return pdf;
  } catch {
    throw new Error('Um documento PDF está corrompido, protegido ou não é compatível. A exportação foi interrompida.');
  }
}

export async function mergePdfs(documents, progress = () => {}) {
  const output = await PDFDocument.create();
  for (let index = 0; index < documents.length; index++) {
    const pdf = await validatePdf(documents[index]);
    const pages = await output.copyPages(pdf, pdf.getPageIndices());
    for (const page of pages) output.addPage(page);
    progress(index + 1, documents.length);
    await new Promise(accept => setTimeout(accept, 0));
  }
  await numberPages(output);
  return output.save();
}
