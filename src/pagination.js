import { StandardFonts, degrees, rgb } from 'pdf-lib';

// Medidas em pontos PDF, extraídas da exportação nativa; ver docs/paginacao.md.
const FONT_SIZE = 8;
const RIGHT_MARGIN = 15;
const BASELINE_MARGIN = 12;

function pagePoint(x, y, box, rotation) {
  switch (rotation) {
    case 0: return { x: box.x + x, y: box.y + y };
    case 90: return { x: box.x + box.width - y, y: box.y + x };
    case 180: return { x: box.x + box.width - x, y: box.y + box.height - y };
    case 270: return { x: box.x + y, y: box.y + box.height - x };
    default: throw new Error('Uma página tem rotação não suportada para a numeração.');
  }
}

export async function numberPages(pdf) {
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();
  for (let index = 0; index < pages.length; index++) {
    const page = pages[index];
    const box = page.getCropBox();
    const rotation = ((page.getRotation().angle % 360) + 360) % 360;
    const landscapeRotation = rotation === 90 || rotation === 270;
    const width = landscapeRotation ? box.height : box.width;
    const height = landscapeRotation ? box.width : box.height;
    const text = `Página ${index + 1}`;
    // Tj não aplica kerning; o iText nativo soma as larguras individuais dos glifos.
    const textWidth = [...text].reduce((sum, character) => sum + font.widthOfTextAtSize(character, FONT_SIZE), 0);
    const x = Number((width - RIGHT_MARGIN - textWidth).toFixed(2));
    // O SEEU limpa somente este canto superior antes de imprimir a numeração.
    page.drawRectangle({
      ...pagePoint(width - 50, height - 14, box, rotation), width: 50, height: 14,
      rotate: degrees(rotation), color: rgb(1, 1, 1), borderColor: rgb(1, 1, 1), borderWidth: 1,
    });
    for (const y of [height - BASELINE_MARGIN, BASELINE_MARGIN]) {
      page.drawText(text, { ...pagePoint(x, y, box, rotation), font, size: FONT_SIZE, color: rgb(0, 0, 0), rotate: degrees(rotation) });
    }
  }
}
