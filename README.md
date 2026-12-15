# Exporta SEEU

Extensão Chromium para exportar PDFs acessíveis de processos de outras varas do SEEU. Usa o botão **Processo** existente no submenu **Exportar**: mantém a exportação nativa quando o Juízo do processo coincide com a vara ativa e usa a extensão quando os valores diferem.

O usuário escolhe o destino antes dos downloads. A extensão reúne a capa nativa e os documentos na ordem dos autos, acrescenta a numeração no padrão nativo e grava um único PDF local.

## Uso

Veja [instalação, atualização, permissões e limites](docs/instalacao.md). A pasta `extension/` contém a versão sem compactação; o pacote de entrega é gerado em `dist/`.

## Desenvolvimento

Siga obrigatoriamente [AGENTS.md](AGENTS.md), `$karpathy-guidelines` e as etapas de [PLANO.md](PLANO.md). A execução e suas evidências estão em [docs/execucao.md](docs/execucao.md); o padrão de numeração está em [docs/paginacao.md](docs/paginacao.md).

Requisitos de desenvolvimento: Node.js 22.12 ou superior e Python 3 apenas para gerar o ZIP. O usuário da extensão não precisa dessas ferramentas.

```sh
npm ci
npm run build
npm test
npm run test:volume
npm run package
```

`npm test` gera os bundles e executa os testes sintéticos sem acessar o navegador ou o SEEU. O ensaio de volume também usa somente dados sintéticos. `npm run package` produz o ZIP e `dist/SHA256SUMS` com hash SHA-256; o ZIP contém também checksums dos arquivos distribuídos.

O [utilitário MCP persistente](docs/chromium-mcp.md) é exclusivo do desenvolvimento. Toda nova conexão ao Chromium exige pergunta nesta sessão e confirmação do usuário. Atualizações da extensão devem injetar scripts sem recarregar a aba SEEU.
