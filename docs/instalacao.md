# Exporta SEEU 1.2.0

Extensão para Chromium desktop que reúne a capa nativa e os PDFs acessíveis de um processo SEEU em um arquivo local, com numeração contínua no cabeçalho e rodapé.

## Instalar

1. Extraia o ZIP para uma pasta permanente na sua máquina.
2. Abra `chrome://extensions` e ative **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione a pasta `exporta-seeu-1.2.0` que contém `manifest.json`.
4. Na tela do processo SEEU já aberta, o botão **Exportar → Processo** passa a escolher o fluxo automaticamente. A instalação tenta atualizar os controles nos frames atuais sem recarregar a página; não há opção adicional no submenu.

Não é necessário instalar Python, Node.js ou MCP, habilitar depuração remota ou fornecer sua senha à extensão. O login continua sendo feito normalmente pelo próprio SEEU.

## Exportar

1. Entre no SEEU e abra o processo ao qual você tem acesso.
2. Clique em **Exportar → Processo**.
3. Se o **Juízo** do processo for igual à vara ativa exibida no topo, o SEEU executa sua exportação nativa normalmente.
4. Se os valores forem diferentes, a extensão abre **Salvar como**. Escolha nome e pasta para o PDF e confirme. Se cancelar aqui, nenhum documento é baixado.
5. Na exportação pela extensão, aguarde a listagem, o download, a união e a gravação. Mantenha a tela do processo aberta até a mensagem **PDF salvo**.

A comparação é refeita a cada clique, usando os valores completos e ignorando diferenças de caixa e espaços. Se não for possível identificar os dois campos com segurança, o botão mantém sua ação nativa.

Na exportação pela extensão, a capa é a primeira página. Os documentos seguem a ordem crescente das movimentações e a ordem de seus anexos. Todas as páginas recebem `Página N` no alto e no rodapé, começando em 1 na capa, no padrão medido da exportação nativa.

Clique no aviso para fechá-lo. Qualquer nova mensagem reabre o aviso, inclusive uma atualização de progresso ou informação durante a mesma exportação; não é necessário iniciar outra exportação.

O conteúdo é processado localmente. A extensão usa somente os documentos disponíveis à sessão autenticada e não envia os autos a serviços de processamento externos.

## Atualizar ou remover

Para atualizar, substitua os arquivos na mesma pasta e clique em **Atualizar** no cartão da extensão em `chrome://extensions`. Faça isso quando não houver exportação em andamento. A extensão tenta reinserir seus controles nas telas SEEU abertas, sem recarregar a página inteira ou deslogar o usuário. Não use o botão de recarga da aba SEEU para atualizar a extensão.

Para remover, clique em **Remover** no cartão da extensão. Os PDFs já salvos permanecem no destino escolhido.

## Compatibilidade e limites

- Validada em Chromium 159.0.8154.58 no Arch Linux, em processo de outra vara: capa + 152 documentos, 372 páginas e aproximadamente 35 MB. Outros ambientes ainda não foram verificados.
- Ensaios locais sintéticos cobriram 304 documentos + capa, 305 páginas e aproximadamente 153 MiB de entrada. Isso não é uma garantia de desempenho para todo PDF: o uso de memória depende do conteúdo.
- Limites preventivos: 32 MiB por PDF, 512 MiB somando os arquivos de entrada, 1.000 páginas de listagem e timeout de 30 segundos por requisição. Uma violação interrompe a exportação com mensagem; não há descarte silencioso nem resultado parcial apresentado como íntegra.
- PDFs protegidos, corrompidos e documentos em outros formatos interrompem a operação. Não há conversão, OCR, compressão, retomada automática ou nova tentativa em loop.
- Fechar ou navegar a tela durante a execução interrompe o trabalho. Se houver falha de gravação, verifique permissão de escrita e espaço no disco antes de tentar novamente.
- O PDF consolidado é uma nova composição das páginas; não preserva a validação criptográfica das assinaturas dos arquivos originais. Os carimbos visuais existentes permanecem no conteúdo.

## Permissões

- `scripting`: associar o fluxo automático ao botão Processo e atualizar os controles nas telas já abertas sem recarregar o SEEU.
- Acesso a `https://seeu.pje.jus.br/*`: listar e obter os documentos autorizados e a capa nativa.
- Acesso a `https://seeu-transfer.s3.sa-east-1.amazonaws.com/*`: receber PDFs redirecionados pelo próprio SEEU ao armazenamento observado durante o desenvolvimento.

As licenças das bibliotecas distribuídas estão em `vendor/` e listadas em `LICENCAS.md`.
