// PDFs ASCII mínimos, sem dados reais, com texto e contagens distinguíveis.
export function syntheticPdf(label, pageCount = 1, paddingBytes = 0) {
  const objects = [null, '<< /Type /Catalog /Pages 2 0 R >>', null];
  const pages = [];
  for (let index = 0; index < pageCount; index++) {
    const page = objects.length;
    const stream = `BT /F1 12 Tf 30 700 Td (${label} - ${index + 1}) Tj ET\n%${'x'.repeat(paddingBytes)}`;
    pages.push(`${page} 0 R`);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> /Contents ${page + 1} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }
  objects[2] = `<< /Type /Pages /Kids [${pages.join(' ')}] /Count ${pageCount} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 1; index < objects.length; index++) {
    offsets.push(pdf.length);
    pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

export const expiredSession = '<!doctype html><title>Sessão expirada</title><form>Entrar novamente</form>';
