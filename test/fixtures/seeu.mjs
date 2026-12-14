export function processPage(page, movements, hasNext = false) {
  return `<html><body><form name="processoForm" action="/seeu/visualizacaoProcesso.do?_tj=synthetic">
    <input type="button" id="exportarCapaButton" onclick="window.open('/seeu/processo/exportar.do?_tj=synthetic-cover','_parent')">
    <input name="movimentacoesPageSize" value="250"><input name="movimentacoesPageNumber" value="${page}">
    <input name="movimentacoesSortOrder" value="asc"><input name="movimentacoesSortColumn" value="mov.codDocumento">
    <table class="resultTable">${movements.map(({ sequence, files = true }) => `<tr><td>${files ? `<a class="linkArquivosmovimentacoes${sequence}" href="javascript://nop/">+</a><script>new AjaxJspTag.HtmlContent("/seeu/processo/movimentacaoArquivoDocumento.do?_tj=synthetic-${sequence}",{});</script>` : ''}</td><td>${sequence}</td></tr><tr id="rowmovimentacoes${sequence}"><td colspan="2"></td></tr>`).join('')}</table>
    <span class="arrowNext${hasNext ? '' : 'Off'}">Próxima Página</span>
    <span>Total de registros nesta página: ${movements.length}</span>
    </form></body></html>`;
}

export function attachmentList(ids, extension = 'pdf') {
  return `<html><body>${ids.map(id => `<a class="link" href="/seeu/arquivo.do?_tj=synthetic-file-${id}">nome-repetido.${extension}</a>`).join('')}</body></html>`;
}
