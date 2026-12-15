# Evidências de execução

## Etapa 0 — Base

- Ambiente: Chromium 159.0.8154.58, Arch Linux; Node.js 26.15.0.
- `npm test`: dois testes da infraestrutura MCP passaram em 14/12/2026.
- Sessão MCP existente consultada e reutilizada, sem nova conexão.
- Diretório temporário de ensaio: `/tmp/exporta-seeu-validation`.
- Fixtures sintéticas: `test/fixtures/documents.mjs`, com PDFs de contagens diferentes e HTML de sessão expirada.
- Perguntas abertas: seletor no content script; enumeração completa dos PDFs; obtenção autenticada; volume efetivamente suportado.

## Etapa 1 — Experimento 1

- Pergunta: um clique real em botão de content script no SEEU consegue escolher o destino antes do processamento e gravar depois?
- Hipótese: `showSaveFilePicker` chamado diretamente no handler do clique no contexto isolado preserva a ativação do usuário e retorna um handle utilizável posteriormente no mesmo contexto.
- Experimento: extensão mínima com botão temporário, PDF sintético e atraso entre seleção e escrita; repetir com cancelamento inicial.
- Esperado: arquivo legível no destino escolhido, um único seletor e nenhuma requisição de documentos ao cancelar.
- Resultado: clique real abriu o seletor nativo e a escrita posterior concluiu no destino escolhido pelo usuário. `pdfinfo` confirmou PDF A4 válido de uma página; `cmp` confirmou igualdade com a fixture sintética de 549 bytes. No ensaio de cancelamento, o usuário cancelou o seletor e o estado observado foi `cancelled`, com `AbortError` e zero downloads. Um único seletor foi usado em cada ensaio, sem confirmação adicional de permissão.
- Ajuste necessário demonstrado: o SEEU usa frameset; o content script deve executar nos frames HTML, não no elemento frameset. Nenhuma mudança de hipótese foi necessária.
- Incidente: recarregar o frameset para ativar o content script deslogou o usuário do SEEU, conforme confirmado por ele e pela tela de login observada. O procedimento foi abandonado e `AGENTS.md` passou a proibir essa recarga. Próximas atualizações devem injetar scripts sem navegar a aba.

## Etapa 2 — Experimento 1

- Pergunta: quais elementos identificam o submenu e a lista completa, e qual requisição entrega um PDF autorizado?
- Hipótese: a interface expõe links ou ações de documentos e navegação suficientes para enumerar os autos sem recorrer à exportação nativa.
- Experimento: inspecionar somente a estrutura da tela do processo e a ação de abertura de um PDF; registrar estruturas sanitizadas.
- Esperado: ponto de inserção, regra de ordenação/completude e retorno PDF comprovado.
- Resultado parcial: usuário restabeleceu a sessão e abriu o processo. Inspeção retomada sem navegar. Submenu identificado por `exportarProcessoButton`; tabela `.resultTable`, com 270 movimentações e 117 ações de anexos nesta amostra. As ações carregam HTML por POST em `movimentacaoArquivoDocumento.do`, com `tipoLayout=1`; documentos usam `arquivo.do`.
- Obtenção do PDF, hipótese 1: fetch no contexto da página. Resultado: redirecionamento ao armazenamento do próprio SEEU bloqueado por CORS; não funciona nesse contexto.
- Obtenção do PDF, hipótese 2: fetch no service worker da extensão com permissões limitadas às origens observadas. Aprovada: HTTP 200, MIME `application/pdf`, 431.148 bytes, assinatura `%PDF-` e marcador final `%%EOF`. Os bytes não foram gravados no repositório.
- Completude: 270 sequências distintas, de 1 a 270; todos os 117 carregadores de anexos consultados sequencialmente, revelando 152 PDFs e nenhuma ação sem resposta ou formato diferente. A página informa 270 registros e o controle seguinte está desabilitado.
- Paginação: POST da própria `processoForm` com tamanho 250, página 2 e ordem crescente retornou 20 movimentos, sequências 251–270. A página visível permaneceu inalterada. Isso demonstra a leitura paginada sem navegar o frame.
- Estado: etapa 2 concluída; o mapeamento foi encerrado após responder às perguntas previstas.

## Etapa 3 — Arquitetura mínima

- Content script em contexto isolado no frame do processo: botão, seletor chamado no clique, enumeração via fetch de páginas/fragmentos, união e escrita pelo mesmo contexto que conserva o handle.
- Service worker: apenas leitura autenticada dos PDFs que redirecionam ao armazenamento observado; mensagens aceitas somente da própria extensão em frame SEEU e para a rota `arquivo.do`.
- Atualizações: injeção via `chrome.scripting.executeScript` nos frames já abertos, sem recarregar ou navegar o SEEU.
- Bytes dos PDFs trafegam em base64 entre service worker e content script devido à serialização JSON das mensagens de extensão. Limite por arquivo deve ficar abaixo do limite de mensagem; volume total será medido na etapa 7.
- Uma biblioteca candidata: `pdf-lib`, empacotada localmente. Prova requerida: unir duas fixtures e verificar três páginas com ordem A, B, B.
- Prova aprovada: `pdfinfo` confirmou três páginas; `pdftotext` confirmou ordem A1, B1, B2. Comunicação real content script → runtime messaging → service worker retornou o PDF de 431.148 bytes e assinatura `%PDF-`. Não foi necessário trocar de biblioteca.
- Estado: etapa 3 concluída.

## Etapa 4 — Integração do submenu

- Reutilizar o seletor aprovado no handler do novo botão. Montagem nos frames já abertos via scripting, acionada pela atualização da extensão, sem navegar a aba.
- Verificações previstas: posição após Processo; estilo herdado; ausência de duplicação após injeção repetida; seletor e cancelamento no botão definitivo.
- DOM real confirmou botão único, rótulo correto, mesma classe visual e linha imediatamente após Processo. Teste automatizado de DOM confirmou injeção repetida sem duplicação e cancelamento antes de processamento; três testes totais passaram.
- O clique automatizado no submenu foi seguido de navegação à exportação nativa. A causa ainda não foi demonstrada; o teste foi interrompido e solicitada verificação manual pelo usuário, sem novos cliques ou navegações do agente.
- O usuário reproduziu manualmente o conflito: o seletor abre e fecha quando a ação nativa também é executada. Correção delimitada: criar input novo, copiar somente classe e estilo e interceptar o clique em captura com `stopImmediatePropagation`, sem clonar o controle nativo. Verificação de regressão em andamento.
- Diagnóstico adicional no DOM real: `getAttribute('onclick')` retornava null, mas a propriedade `onclick` ainda continha a função nativa. Após a substituição explícita por injeção do novo código, a propriedade passou a null e permaneceu um único botão. O teste automatizado passou também com handlers adicionais no botão e no pai, sem executar esses handlers.
- Aceitação do usuário após a correção: o seletor permaneceu aberto, ele salvou e o arquivo continha `DOCUMENTO A - 1`. O cancelamento já foi validado na etapa 1 e no teste automatizado da integração. Etapa 4 concluída sem pedir nova repetição ao usuário.

## Etapa 5 — Coleta e download

- Implementar a enumeração por POST da própria form, solicitando ordem crescente; checar página e controles retornados e impedir repetição de páginas ou sequências.
- Para cada movimento, ler seu fragmento de anexos, sem expandir/navegar a interface. Preservar anexos e nomes repetidos; deduplicar somente referências idênticas.
- Download sequencial pelo worker, com timeout, limite por arquivo e verificação de leitura do PDF. Limites e volume serão verificados na etapa 7.
- Verificação: oito testes passaram, incluindo paginação/anexos, referências repetidas versus nomes iguais, lista vazia, sessão expirada, resposta fora de ordem, formato não PDF, HTTP, timeout, tamanho e downloads sequenciais. Etapa 5 concluída.

## Etapa 6 — Fluxo completo

- Integrar o coletor ao botão já aprovado, removendo o PDF sintético da implementação distribuída. Manter o handle somente no content script e concluir a escrita antes de informar sucesso.
- Verificação prevista: sequência observável de eventos e conteúdo do arquivo reaberto, falha de escrita e cancelamento inicial sem requisições.
- Verificação inicial aprovada: doze testes, com ordem de eventos e reabertura do arquivo gerado em disco; três páginas A1/B1/B2; falhas de criação/escrita/fechamento e interrupção sem falso sucesso.

## Alteração de requisito — capa nativa

- Pedido do usuário: aproveitar a exportação nativa de capa, disponível para outra vara, e inseri-la antes de todos os documentos no PDF final.
- Reabertura delimitada da etapa 2: verificar por fetch a referência do botão `exportarCapaButton`, sem acionar sua navegação. Hipótese: a referência nativa retorna PDF ou uma etapa identificável da geração de capa.
- Etapas 3–6 serão complementadas com esse resultado, mantendo as provas já aprovadas. Não haverá repetição dos testes manuais do seletor por esse acréscimo.
- Mapeamento aprovado: fetch da referência nativa de Capa retornou HTTP 200, `application/pdf`, 9.667 bytes e assinatura `%PDF-`, sem navegação. Arquitetura mantida: a mesma leitura pelo worker admite agora também a rota nativa de capa, sem novas origens ou permissões.
- Complemento de coleta: a referência da capa vem exclusivamente de `exportarCapaButton` e ocupa a primeira posição da coleção. Ausência ou falha da capa interrompe a operação.
- Complemento aprovado: treze testes passaram. O teste de saída preservou capa de duas páginas seguida pelos autos e confirmou que uma falha na capa impede baixar os demais documentos. Etapa 6 concluída.

## Etapa 7 — Falhas e volume

- Matriz de falhas coberta pelos testes: cancelamento, vazio, paginação/anexos, nomes repetidos, sessão expirada, HTTP, timeout, formato não suportado, interrupção da tela e criação/escrita/fechamento do arquivo sem falso sucesso.
- Ensaios de volume previstos: 152 documentos mais capa, depois o dobro de documentos, usando PDFs sintéticos com aproximadamente 512 KiB por documento. A contagem deriva da amostra observada; nenhum dado real é replicado.
- Falta concluir: casos de PDF protegido/corrompido e leitura interrompida, prevenção de controles obsoletos após retorno de navegação e medições de volume.
- Concluído: PDF protegido/corrompido e stream interrompido têm testes; a injeção verifica versão, substitui controles antigos e preserva operação da mesma versão. Eventos de conclusão da aba SEEU permitem reinjetar sem navegar; saída da tela aborta a coleta e impede gravação posterior.
- `npm test`: quatorze testes passaram após as alterações de ciclo de vida.
- `npm run test:volume`, Node.js 26.15.0, dados sintéticos locais (não mede rede nem consumo total do Chromium):

| Documentos + capa | Entrada | Saída | Páginas | Tempo | Pico RSS do processo |
| --- | --- | --- | --- | --- | --- |
| 152 + 1 | 80.302.203 bytes | 80.236.680 bytes | 153 | 1.985 ms | 490.388 KiB |
| 304 + 1 | 160.079.555 bytes | 159.948.329 bytes | 305 | 3.858 ms | 749.948 KiB |

- Limites explícitos: 32 MiB por arquivo, 512 MiB somando os PDFs de entrada e 1.000 páginas de listagem. Esses limites interrompem a operação com erro, não representam garantia de desempenho até o máximo. O envelope medido foi aproximadamente 153 MiB de entrada; memória e tempo do Chromium serão observados na aceitação real.
- Não houve gargalo que exigisse outra arquitetura ou biblioteca. Etapa 7 concluída.

## Etapa 8 — Aceitação real

- Instalar a versão 1.0.0 e injetar explicitamente nos frames atuais, sem navegar ou recarregar SEEU. Verificar handler independente e contagem de controles antes de pedir a exportação ao usuário.
- Caso real previsto: capa nativa + todos os PDFs acessíveis da amostra, com inspeção do resultado salvo localmente. Não copiar os autos ao repositório nem ao pacote.
- Versão 1.0.0 aceita pelo usuário: 152 documentos + capa, 372 páginas, 35.768.917 bytes de entrada e 35.146.051 bytes gravados em 59.685 ms. `pdfinfo` confirmou 372 páginas, sem criptografia ou suspeitas. O texto da primeira página coincidiu com a capa nativa após normalizar apenas a hora de geração. Pico aproximado de heap informado pelo renderer: 273.986.493 bytes (não é RSS total do Chromium).

## Alteração de requisito — paginação nativa

- Usuário forneceu dois PDFs e solicitou numeração de páginas igual à exportação nativa. A análise foi estritamente local, fora do repositório, com perguntas limitadas a fonte, coordenadas e transformação do conteúdo.
- Medidas concluídas em `docs/paginacao.md`: Helvetica 8 pt, `Página N` no cabeçalho e rodapé, margens e máscara superiores medidas. O exemplo usa importação com matriz identidade: não reduzir o conteúdo.
- Etapa 6 complementada: numeração após unir a capa e os autos. Testes preservam ordem, falhas e escrita final. Etapa 7 complementada: 16 testes passaram, incluindo coordenadas nativas e rotação. PyMuPDF confirmou independentemente as 14 páginas de referência, cinco casos de orientação/CropBox e as 372 páginas reais numeradas. O PDF resultante permanece somente na pasta Downloads do usuário.
- Volume com numeração: 152 documentos + capa, 80.302.203 bytes de entrada, 80.277.195 de saída, 153 páginas, 2.038 ms, pico RSS 509.476 KiB. Dobro: 304 + capa, 160.079.555 de entrada, 160.029.102 de saída, 305 páginas, 3.902 ms, pico RSS 779.804 KiB. Mesmas condições sintéticas dos ensaios anteriores.
- Etapa 8: atualizar para 1.1.0 sem navegar e verificar uma exportação completa pelo usuário com a conexão MCP encerrada. A sessão SEEU e o Chromium devem permanecer abertos.
- Etapa 8 concluída: versão 1.1.0 instalada e botão conferido sem handler nativo. MCP encerrado, sem reconexão; usuário executou a exportação e confirmou capa e numeração nas duas margens. O arquivo foi observado em disco com 35.247.787 bytes. Chromium e SEEU permaneceram abertos.

## Etapa 9 — Entrega

- Gerar ZIP versionado com manifest, dois bundles, licenças das dependências e instruções de instalação. Excluir ferramentas MCP, fontes de teste, dados processuais e node_modules.
- Comparar hashes dos três arquivos de execução antes/depois do build de entrega para assegurar identidade com a versão já instalada e aceita, sem pedir outro teste manual.
- Verificação independente da exportação sem MCP: 372 páginas com numeração contínua nas duas margens. O texto do corpo das 372 páginas coincidiu com o PDF anterior, normalizando somente a hora de geração; dimensões e rotações foram preservadas.
- Pacote concluído: `dist/exporta-seeu-1.1.0.zip`, 232.685 bytes, 12 entradas. `unzip -t` e todos os checksums internos passaram. SHA-256 do ZIP: `1cf664c8939636f3d04ebd7ce0a56f153937f0c6ba5ad043bae34145baf4415e`.
- Os hashes de manifest/content/background no pacote são idênticos aos arquivos instalados e aceitos na exportação sem MCP. O pacote contém somente execução, instruções e licenças; nenhum PDF, ferramenta MCP ou node_modules.
- Documentação de instalação, uso, atualização, permissões, limites e comandos reproduzíveis concluída. Todas as etapas do plano estão concluídas para o ambiente e o escopo validados, sem publicação em loja. A conexão MCP permanece encerrada; o navegador e a sessão SEEU foram preservados.

## Manutenção 1.1.1 — Aviso dispensável

- Pedido: fechar o aviso ao clicar nele. O clique oculta o elemento, que permanece disponível para as próximas mensagens/exportações; cursor e dica indicam a ação.
- Verificação: 16 testes existentes passaram. Ensaio no DOM sintético confirmou aviso visível, ocultação por clique e reaparecimento em nova exportação, sem acesso ao SEEU.
- Pacote: `dist/exporta-seeu-1.1.1.zip`, 232.813 bytes, 12 entradas; integridade ZIP e checksums internos aprovados. SHA-256: `db8eb5c0beabbbeec18246ea71a2a07555c6ae11e34713b74024c6426c17595c` (documentação inclui o esclarecimento sobre novas mensagens).
- MCP inicialmente encerrado: nova conexão solicitada e confirmada pelo usuário antes de iniciar, conforme `AGENTS.md`. Versão 1.1.1 carregada e injetada na aba SEEU já aberta, sem navegar ou recarregar. Clique de fechamento confirmado no DOM real; aviso de teste encerrado ao fim da verificação. Conexão persistente mantida aberta para reutilização.
- Esclarecimento do usuário: qualquer nova mensagem deve reabrir o aviso, mesmo na mesma operação. O `report` existente já faz isso; ensaio com seletor sintético pendente confirmou ocultação e reabertura pela mensagem seguinte, com uma única exportação e zero requisições de rede.

## Manutenção 1.2.0 — Roteamento no botão Processo

- Pedido: eliminar a opção adicional e escolher automaticamente o fluxo pela comparação entre a vara ativa do topo e o Juízo do processo.
- Inspeção sem navegação confirmou `#areaatuacao` e o valor na célula após o label Juízo de `#informacoesProcessuais`. Não foram registrados os valores reais. Comparação exata dos nomes completos após normalizar Unicode, caixa e espaços; ausência, vazio ou ambiguidade mantêm a ação nativa.
- O botão Processo não é clonado nem substituído. Um listener em captura só impede a ação nativa quando a comparação confirma varas diferentes. A decisão é recalculada por clique; limpeza remove o listener e conserva o handler original. O controle adicional antigo é removido ao atualizar.
- `npm test`: 21 testes passaram, incluindo os dois caminhos, comparação dinâmica, campos ausentes, clique duplo, migração da opção antiga e reinjeção/substituição do controle.
- Verificação adicional no Chromium com DOM sintético em aba separada e handler nativo pré-existente: mesma vara executou somente o nativo; vara diferente executou somente a extensão; campo inconclusivo manteve nativo; comparação dinâmica, aviso dispensável e reabertura passaram. Nenhum seletor real ou exportação nativa do processo foi acionado nesse teste; a aba de teste foi fechada.
- Versão 1.2.0 aplicada pela sessão MCP existente, sem nova conexão, recarga ou navegação do SEEU. A inspeção real confirmou identidade do elemento original e do handler `onclick`, label Processo, botão único e ausência da opção adicional. A amostra real estava em vara diferente, sem executar seu clique durante a inspeção.
- Pacote `dist/exporta-seeu-1.2.0.zip`, 233.202 bytes, 12 entradas; integridade ZIP e checksums internos aprovados, bundles idênticos aos aplicados. SHA-256: `bd3a0b8da06eeb8d7caebc954f7ccd676f9fab58b448d5eaf8eb4815a69deb61`.
