import { downloadDocuments } from './collect.js';
import { mergePdfs, validatePdf } from './pdf.js';

export async function exportProcess({ choose, enumerate, download, merge = mergePdfs, report = () => {}, isInterrupted = () => false }) {
  let state = 'choosing';
  let writable;
  let buffers;
  const check = () => {
    if (isInterrupted()) throw new Error('A exportação foi interrompida pela saída da tela ou atualização da extensão.');
  };
  const update = (next, text) => { state = next; report(next, text); };
  try {
    update('choosing', 'Escolha onde salvar o PDF do processo.');
    // Não inserir await ou download antes desta chamada: depende do clique do usuário.
    const handle = await choose();
    check();
    update('downloading', 'Identificando todos os documentos do processo…');
    const documents = await enumerate((page, count) => {
      check();
      update('downloading', `Listando documentos: página ${page}, ${count} PDFs encontrados…`);
    });
    check();
    const collection = await downloadDocuments(documents, async url => {
      check();
      const bytes = await download(url);
      check();
      return bytes;
    }, (current, total) => update('downloading', `Baixando documentos: ${current} de ${total}…`));
    buffers = collection.buffers;
    check();
    update('merging', 'Unindo os documentos PDF…');
    const bytes = await merge(buffers, (current, total) => {
      check();
      update('merging', `Unindo documentos: ${current} de ${total}…`);
    });
    if ((await validatePdf(bytes)).getPageCount() !== collection.pages) throw new Error('A verificação do PDF consolidado falhou. O arquivo não foi salvo.');
    check();
    update('writing', 'Gravando o PDF no local escolhido…');
    writable = await handle.createWritable();
    await writable.write(bytes);
    check();
    await writable.close();
    writable = null;
    const result = { state: 'completed', documents: documents.filter(doc => doc.kind !== 'cover').length, pages: collection.pages, coverPages: collection.coverPages, inputBytes: collection.totalBytes, outputBytes: bytes.length };
    update('completed', `PDF salvo: ${handle.name}. ${collection.coverPages ? 'Capa e ' : ''}${result.documents} documentos, ${result.pages} páginas.`);
    return result;
  } catch (error) {
    await writable?.abort().catch(() => {});
    if (state === 'choosing' && error.name === 'AbortError') {
      update('cancelled', 'Exportação cancelada. Nenhum documento foi baixado.');
      return { state: 'cancelled' };
    }
    const message = state === 'writing'
      ? 'Não foi possível gravar o PDF. Verifique a permissão de escrita e o espaço disponível no destino.'
      : state === 'choosing' ? 'O navegador não permitiu escolher o arquivo de destino.'
        : error.message || 'Não foi possível concluir a exportação.';
    update('failed', `${message} A exportação não foi concluída.`);
    return { state: 'failed', error: message };
  } finally {
    if (buffers) buffers.length = 0;
  }
}
