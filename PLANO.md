# Plano de trabalho — Exporta SEEU

## Resultado esperado

Uma extensão Chromium que use o botão **Processo** existente no submenu **Exportar**. Se o Juízo do processo coincidir com a vara ativa no topo, manter a exportação nativa; se diferir, usar a extensão. Nesse segundo caso, o usuário escolhe o local e o nome do PDF; a extensão baixa todos os PDFs acessíveis do processo, une os documentos na ordem dos autos e grava o arquivo escolhido. Sucesso só é informado depois de concluir a gravação. A opção adicional **Processo de outra vara** foi substituída por esse fluxo automático a pedido do usuário na manutenção 1.2.0.

**Acréscimo solicitado pelo usuário durante a execução:** obter a capa nativa do SEEU e colocá-la no início do PDF consolidado, começando na primeira página, seguida pelos documentos na ordem dos autos. A capa é obrigatória; sua falha impede declarar conclusão. Reabrir a etapa 2 apenas para mapear essa obtenção, depois complementar as etapas 3–6, mantendo suas verificações anteriores e sem repetir os testes manuais de seletor já aprovados.

**Segundo acréscimo solicitado pelo usuário:** reproduzir a numeração contínua do cabeçalho e rodapé da exportação nativa, inclusive posição, fonte e coordenadas, usando os PDFs fornecidos como referência local. Reabrir somente a medição da etapa 2 e complementar união, testes e aceitação (etapas 6–8). Manter os arquivos reais fora do repositório. Não presumir redução do conteúdo: medir as transformações efetivas antes de implementá-la.

Este plano aplica obrigatoriamente `$karpathy-guidelines` em todas as etapas. `AGENTS.md` contém os requisitos e as regras de acesso ao Chromium.

## Situação inicial e premissas

- Já existem as instruções do projeto, a ferramenta MCP persistente, sua documentação e testes sintéticos. Isso é infraestrutura de desenvolvimento, não implementação da extensão.
- Ainda precisam ser demonstrados: o contexto correto para abrir o seletor de arquivo, a obtenção autenticada dos PDFs, a enumeração completa e ordenada e a capacidade de consolidar o volume necessário.
- O alvo inicial é o Chromium desktop do usuário e a interface SEEU que ele utiliza. Outras versões, instalações e sistemas só entram no suporte quando forem verificados.
- O processamento do produto será local. O usuário final não deve depender de Node.js, Python, MCP, CDP ou depuração remota para usar a extensão.
- O escopo cobre PDFs acessíveis. Se a investigação encontrar outros formatos necessários à íntegra, registrar a incompatibilidade e esclarecer o tratamento com o usuário; não omitir nem converter silenciosamente.
- A entrega inicial será uma versão local instalável. Publicação em loja não é requisito desta entrega.

## Regras para evitar investigações sem fim

1. Executar as etapas na ordem. Manter apenas uma etapa em andamento e não avançar sem satisfazer seu critério de conclusão.
2. Antes de cada experimento, registrar uma pergunta técnica, a hipótese, a menor ação que a testa e o resultado esperado. Encerrar o experimento assim que a pergunta for respondida.
3. Para uma mesma pergunta, testar no máximo duas hipóteses concretas. Se ambas falharem, registrar evidências e o bloqueio e apresentar ao usuário a decisão necessária. Não iniciar uma terceira abordagem, trocar de biblioteca ou ampliar a arquitetura por tentativa e erro.
4. Esses limites restringem experimentos exploratórios, não correções de um defeito já reproduzido e compreendido. Repetir testes após correções necessárias; não repetir testes bem-sucedidos sem mudança ou suspeita concreta.
5. Toda falha deve ter um caso reproduzível. Investigar uma causa por vez. Não pesquisar genericamente o SEEU, o Chromium ou todas as bibliotecas de PDF.
6. Manter um único caminho de implementação. Reutilizar as provas de conceito aprovadas e remover apenas o código experimental que elas tornarem desnecessário.
7. Não criar framework, painel de configurações, sistema de plugins, múltiplos provedores ou infraestrutura de distribuição sem necessidade comprovada pelo fluxo principal.
8. Se uma descoberta invalidar um requisito, registrar o bloqueio em vez de alterar o requisito silenciosamente. Perguntas ao usuário devem tratar de decisões de produto ou impedimentos reais, não de escolhas técnicas rotineiras.
9. O MCP serve ao desenvolvimento. Consultar a sessão existente; se for necessária uma nova conexão, perguntar nesta conversa e aguardar confirmação antes de tentar. Não reconectar automaticamente.
10. Ao fechar uma etapa, registrar apenas: entrega, verificação executada, resultado e pendências. Não registrar documentos, identificadores de processos, URLs autenticadas ou credenciais.

## Etapa 0 — Fixar a base de trabalho

**Entrada:** estado atual do repositório e `AGENTS.md`.

**Trabalho:** conferir os arquivos existentes, executar os testes da ferramenta MCP e registrar a versão do Chromium alvo. Definir uma pasta de saída temporária para ensaios e os exemplos sintéticos mínimos: dois PDFs distinguíveis, com números de páginas diferentes, e uma resposta HTML que simule sessão expirada. Consultar somente o estado da conexão MCP antes de qualquer interação com o navegador.

**Entrega:** base de testes conhecida e lista curta das perguntas ainda abertas.

**Concluída quando:** os testes existentes passam ou suas falhas estão identificadas e resolvidas; o ambiente alvo está identificado e nenhuma implementação da extensão foi presumida como pronta.

**Limite:** corrigir a infraestrutura apenas se uma falha impedir o trabalho. Não reescrever a ferramenta MCP.

## Etapa 1 — Provar a escolha antecipada do destino

**Entrada:** etapa 0 concluída.

**Trabalho:** criar a menor extensão de teste necessária e verificar, por clique real, o contexto que permite abrir o diálogo **Salvar como** antes de trabalho assíncrono de download. Usar um PDF sintético, escolher o destino, simular o processamento e só então gravar e concluir a escrita. Testar também o cancelamento do diálogo.

**Hipótese inicial:** a File System Access API pode atender ao fluxo. Sua disponibilidade no contexto efetivo da extensão e a preservação da ativação do usuário precisam de prova prática. Não presumir que uma mensagem para outro contexto preserve essa ativação.

**Entrega:** prova mínima reutilizável do caminho clique → seletor → processamento → gravação.

**Concluída quando:** há um único diálogo inicial para escolher nome e local; o cancelamento causa zero downloads; o PDF final é gravado no destino escolhido sem um segundo diálogo de escolha de arquivo. Registrar separadamente qualquer confirmação de permissão exigida pelo navegador.

**Limite:** no máximo dois arranjos de contexto fundamentados. Não baixar um arquivo vazio para simular a escolha do destino, não introduzir aplicação nativa e não deslocar o diálogo para o fim. Se o fluxo exigido não for viável, parar e apresentar o impedimento.

## Etapa 2 — Mapear somente o necessário no SEEU

**Entrada:** etapa 1 aprovada e uma sessão SEEU autenticada em processo acessível de outra vara.

**Trabalho:** pela conexão MCP autorizada, identificar o submenu **Exportar**, a opção **Processo**, a lista de documentos e a requisição usada para abrir um PDF individual. Verificar como a lista representa ordem, anexos, paginação e carregamento sob demanda. Distinguir a indisponibilidade da exportação nativa da autorização de visualizar cada documento. Confirmar se há documentos em outros formatos.

**Entrega:** uma nota técnica sanitizada com o ponto de inserção do botão, a forma de enumerar os documentos e o caminho mínimo para obter um PDF usando a sessão normal. Incluir somente estruturas e exemplos sintéticos.

**Concluída quando:** um PDF autorizado pode ser obtido e reconhecido como PDF, e existe um procedimento demonstrado para enumerar a lista inteira na ordem correta. Comparar a enumeração com o que a interface apresenta; não confundir a página visível com o processo completo.

**Limite:** uma amostra inicial e um segundo caso apenas para esclarecer uma diferença observada. Não mapear o sistema inteiro, adivinhar endpoints ou procurar acessos adicionais. Se não for possível provar a completude da lista, isso bloqueia a etapa seguinte.

## Etapa 3 — Fechar a arquitetura mínima

**Entrada:** provas das etapas 1 e 2 aprovadas.

**Trabalho:** definir um único caminho em Manifest V3, com o contexto de interface, o responsável pelas requisições autenticadas, o responsável pela união e o responsável pela escrita. Escolher uma biblioteca de PDF executada localmente que passe no ensaio de dois PDFs. Registrar permissões e origens estritamente necessárias. Separar as dependências de desenvolvimento das distribuídas na extensão.

Definir como os bytes e o destino escolhido permanecem disponíveis durante a execução. Não pressupor que o service worker permanecerá vivo por todo o processamento. Usar mensagens entre contextos com formatos explícitos, origem validada e sem entregar o handle do arquivo a código da página sem necessidade demonstrada.

**Entrega:** decisão técnica curta e estrutura mínima instalável, reaproveitando a prova da etapa 1.

**Concluída quando:** cada responsabilidade tem um contexto definido, a comunicação essencial foi demonstrada e a biblioteca une os dois PDFs de teste na ordem esperada.

**Limite:** avaliar uma biblioteca inicialmente; uma segunda somente se houver incompatibilidade reproduzida. Sem benchmark de mercado, múltiplos mecanismos de união ou camadas genéricas para possibilidades futuras.

## Etapa 4 — Integrar o botão ao submenu

**Entrada:** arquitetura mínima definida.

**Trabalho:** integrar o caminho de seleção do destino ao submenu, preservando a interface nativa e impedindo exportações simultâneas. Na versão inicial foi inserida uma opção adicional; a manutenção 1.2.0 substitui essa opção por roteamento no botão Processo, conforme o Juízo, preservando o caminho nativo para a mesma vara.

**Entrega:** interface integrada ao SEEU, ainda usando o PDF sintético para testar a escrita.

**Concluída quando:** o botão Processo original mantém texto, aparência e ação nativa para a mesma vara; somente varas diferentes abrem o seletor da extensão; não há opção adicional ou handlers duplicados e cancelar o seletor não inicia downloads.

**Limite:** observar somente o contêiner necessário se o menu for dinâmico. Não redesenhar a página nem criar outra interface de entrada.

## Etapa 5 — Implementar a coleta completa e os downloads

**Entrada:** botão funcionando e mapa da etapa 2.

**Trabalho:** representar cada documento por identificador, posição e referência de obtenção, sem persistir dados processuais. Enumerar toda a lista, incluindo páginas e anexos demonstrados. Preservar documentos distintos com nomes iguais e evitar baixar novamente a mesma referência quando a interface a repetir. Começar com downloads sequenciais e um timeout explícito por requisição.

Validar o retorno: erro HTTP, redirecionamento para login ou HTML não podem ser tratados como PDF. Confirmar a leitura pelo mecanismo de PDF; extensão de arquivo e cabeçalho HTTP, isoladamente, não provam integridade. Não registrar URLs com tokens ou respostas dos autos.

**Entrega:** coleção completa de PDFs válidos, ordenada e pronta para união.

**Concluída quando:** uma lista sintética paginada produz todos os documentos esperados, sem omissões ou duplicações indevidas; a ordem é preservada; uma falha interrompe o sucesso e identifica a etapa afetada sem expor dados sensíveis.

**Limite:** sem paralelismo, retries automáticos ou retomada entre sessões nesta versão. Se a fonte não oferece informação suficiente para garantir a lista completa, registrar bloqueio em vez de declarar íntegra.

## Etapa 6 — Concluir o fluxo completo de exportação

**Entrada:** coleta validada e biblioteca aprovada.

**Trabalho:** conectar seleção do destino, downloads, união em ordem e escrita. Exibir um estado simples de progresso e erros, integrado ao fluxo existente. Adotar os estados: escolhendo destino, baixando, unindo, gravando, concluído, cancelado ou falhou.

Somente iniciar os downloads depois da confirmação do destino. Somente iniciar a união depois de obter e validar todos os PDFs. Somente informar conclusão depois do fechamento bem-sucedido da escrita. Liberar buffers, URLs temporárias e referências ao destino ao terminar ou falhar.

**Entrega:** primeiro fluxo completo funcional.

**Concluída quando:** com dois PDFs sintéticos distinguíveis, o resultado contém todas as páginas na ordem correta e abre no leitor de PDF; o cancelamento inicial faz zero requisições de documentos; uma falha de escrita não produz mensagem de sucesso. Reabrir o arquivo gravado deve confirmar seu conteúdo, não apenas sua existência.

**Limite:** sem OCR, compressão, conversão de formatos, sumário, capa adicional, marcadores ou edição do conteúdo. Não afirmar preservação de assinaturas digitais dos documentos originais pelo simples fato de suas páginas terem sido unidas.

## Etapa 7 — Verificar falhas e volume

**Entrada:** fluxo completo funcionando.

**Trabalho:** executar a matriz abaixo com dados sintéticos. Medir tempo, quantidade de documentos, páginas e consumo de memória nos volumes definidos para o ensaio. Escolher o maior ensaio com base no volume observado na etapa 2, sem reproduzir dados reais. Registrar números e ambiente; não prometer suporte ilimitado.

| Caso | Resultado obrigatório |
| --- | --- |
| Cancelamento do diálogo inicial | Nenhum PDF solicitado; fluxo encerrado sem erro enganoso. |
| Lista vazia | Informação clara; nenhuma confirmação de exportação completa. |
| Lista paginada e anexos | Todos os PDFs esperados, uma vez cada e em ordem. |
| Nomes repetidos | Documentos distintos preservados. |
| Sessão expirada, HTTP de erro ou retorno HTML | Falha identificada; nada apresentado como PDF completo. |
| PDF corrompido, protegido ou não suportado | Falha explícita; nenhum descarte silencioso. |
| Rede interrompida ou timeout | Operação sai do estado de execução; sem espera infinita ou retry em loop. |
| Escrita recusada, permissão revogada ou erro de disco | Sem mensagem de sucesso; erro de gravação comunicado. |
| Cliques repetidos e reabertura do menu | Uma operação ativa e uma única opção inserida. |
| Navegação ou fechamento do contexto durante o trabalho | Estado interrompido tratado no contexto sobrevivente; nenhuma conclusão falsa ao retornar. |
| Volume maior definido para o ensaio | PDF íntegro dentro do envelope medido ou limitação explícita e reproduzível. |

**Entrega:** testes essenciais automatizados para lógica e falhas, mais roteiro manual curto para seletor nativo, integração visual e escrita real. Testes devem verificar resultados observáveis, não copiar a implementação.

**Concluída quando:** os casos aplicáveis passam, todas as falhas terminam de forma controlada e o volume efetivamente validado está documentado.

**Limite:** otimizar somente um gargalo medido que impeça o volume necessário. Se o problema exigir arquitetura diferente, apresentar o bloqueio e a proposta delimitada; não começar uma reescrita exploratória.

## Etapa 8 — Aceitação no Chromium e no SEEU reais

**Entrada:** matriz sintética aprovada.

**Trabalho:** instalar ou atualizar a extensão pela sessão MCP existente. Executar o fluxo em um processo acessível de outra vara, escolher o destino e comparar o PDF final com a lista da interface. Usar mais um processo somente se necessário para cobrir uma diferença concreta, como paginação. Verificar também cancelar o seletor e reabrir o menu.

**Entrega:** registro sanitizado de aceitação com versão da extensão, ambiente, casos cobertos e resultado. Documentos reais de ensaio ficam somente no destino local escolhido pelo usuário e não integram o repositório ou o pacote.

**Concluída quando:** o botão está correto, o destino é escolhido antes dos downloads, todos os PDFs acessíveis esperados estão no resultado na ordem correta e o arquivo salvo abre. A extensão funciona com o MCP desconectado, pois MCP é ferramenta de desenvolvimento. Se essa verificação exigir encerrar a sessão MCP, planejar isso ao final e não reconectar sem nova confirmação.

**Limite:** uma rodada para os cenários definidos e novas rodadas apenas para corrigir falhas encontradas. Não explorar outros módulos, contas ou funcionalidades do SEEU.

## Etapa 9 — Empacotar, documentar e entregar

**Entrada:** aceitação real aprovada.

**Trabalho:** gerar um pacote versionado com somente os arquivos necessários à extensão e suas licenças. Documentar instalação local, atualização, uso do botão, permissões, ambiente e volume verificados, falhas conhecidas e desinstalação. Registrar os comandos reais de build e testes. A ferramenta MCP permanece separada do produto.

**Entrega:** versão local instalável, instruções reproduzíveis e registro das verificações.

**Concluída quando:** o pacote final, instalado ou atualizado no Chromium, passa em um ensaio curto de exportação; não contém arquivos processuais, credenciais ou dependências exclusivas do desenvolvimento; a documentação descreve o comportamento entregue. Se a checagem desconectada da etapa 8 já encerrou o MCP, usar instalação manual ou pedir nova conexão, sem contornar a regra.

**Limite:** sem publicação em loja, assinatura de distribuição ou automação de lançamento nesta entrega. Não prolongar o projeto com melhorias opcionais depois de atingir os critérios.

## Condição de encerramento do projeto

O trabalho está concluído quando as etapas 0 a 9 estiverem verificadas e a versão entregue cumprir o fluxo definido no início deste documento. Bloqueios que impeçam esse fluxo não podem ser reclassificados como melhorias futuras para declarar conclusão. Limitações fora do ambiente e do volume validados devem ser explícitas.

O relatório final deve informar a versão entregue, como instalar, quais verificações passaram e quais limitações permanecem. Não há necessidade de aprovação adicional para escolhas técnicas rotineiras dentro do escopo autorizado.

## Controle de execução

As etapas abaixo foram executadas; as evidências estão em `docs/execucao.md` e `docs/paginacao.md`. Hipóteses foram substituídas por verificações apenas onde demonstradas; os limites de suporte permanecem documentados.

| Etapa | Estado | Evidência de conclusão |
| --- | --- | --- |
| 0 — Base | Concluída | `docs/execucao.md`: ambiente, fixtures e dois testes MCP aprovados. |
| 1 — Destino antecipado | Concluída | `docs/execucao.md`: escrita real validada por `pdfinfo` e `cmp`; cancelamento com zero downloads. |
| 2 — SEEU | Concluída, incluindo capa e paginação | `docs/execucao.md` e `docs/paginacao.md`: medições concluídas sobre os exemplos locais. |
| 3 — Arquitetura | Concluída | `docs/execucao.md`: união A1/B1/B2 e mensagem autenticada entre content script e worker aprovadas. |
| 4 — Botão | Concluída | `docs/execucao.md`: botão independente, evento isolado e PDF sintético salvo pelo usuário. |
| 5 — Downloads | Concluída, incluindo capa | Testes aprovados com a capa nativa obrigatória na primeira posição. |
| 6 — Fluxo completo | Concluída, incluindo paginação | União com capa primeiro e numeração nativa antes de gravar; testes de integridade aprovados. |
| 7 — Falhas e volume | Concluída, incluindo paginação | 16 testes; geometria independente de 14 páginas, rotações/CropBox e 372 páginas reais; volume repetido com numeração. |
| 8 — Aceitação real | Concluída | `docs/execucao.md`: usuário confirmou exportação 1.1.0 com capa e numeração após encerramento do MCP. |
| 9 — Entrega | Concluída | `dist/exporta-seeu-1.1.0.zip`: 12 entradas, integridade e checksums aprovados, código idêntico ao aceito; instruções e licenças incluídas. |

## Manutenção 1.1.1 — Fechar o aviso por clique

Pedido do usuário: permitir fechar o aviso ao clicar nele; qualquer nova mensagem deve reabri-lo, inclusive na mesma exportação.

1. Alterar somente o aviso: ocultá-lo por clique e conservar o elemento para mensagens futuras. Verificar fechamento e reaparecimento em nova exportação.
2. Executar os testes existentes e a verificação do comportamento no DOM sintético; não acessar o SEEU para esse teste.
3. Gerar o pacote 1.1.1, verificar integridade e registrar o resultado. Atualizar no navegador apenas por sessão MCP já ativa ou após confirmação de nova conexão, conforme `AGENTS.md`.

Estado: concluída. Os 16 testes existentes passaram; verificações no DOM confirmaram fechamento por clique e reaparecimento em nova mensagem, tanto na mesma exportação quanto em outra. Integridade e checksums do ZIP aprovados. Versão 1.1.1 aplicada no Chromium após nova conexão MCP confirmada pelo usuário; clique de fechamento verificado na tela real, sem navegar a aba SEEU.

## Manutenção 1.2.0 — Escolha automática no botão Processo

Pedido do usuário: remover a opção adicional e usar o botão Processo existente. Comparar o juízo do processo com a vara ativa exibida no topo; igualdade mantém a ação nativa e diferença usa o fluxo da extensão.

1. Confirmar os seletores reais e a comparação sem expor valores processuais ou navegar a aba. Critério: identificar ambos os campos e distinguir seus papéis.
2. Vincular um listener em captura ao botão original, preservando seus atributos e handlers. Critério: mesma vara mantém ação nativa; vara diferente bloqueia a ação nativa antes de abrir o seletor; comparação ocorre em cada clique; leitura inconclusiva preserva a ação nativa. Remover o botão adicional e tratar reinjeção sem handlers duplicados.
3. Testar comparação e comportamento do clique nos dois caminhos, incluindo dupla ativação, troca dos campos e reinjeção. Atualizar documentação e instruções para refletir o único ponto de entrada.
4. Gerar pacote e aplicar pela sessão MCP existente, sem recarregar SEEU. Verificar botão único e roteamento com dados sintéticos em aba de teste separada, sem executar exportação nativa na aba real.

Estado: concluída. Os 21 testes passaram. Verificação no Chromium, em aba sintética separada, confirmou os caminhos nativo/extensão, preservação do handler original, comparação dinâmica, fallback inconclusivo e aviso dispensável/reaberto. Aba de teste encerrada. Pacote íntegro e aplicado na aba real sem navegação: versão 1.2.0 vinculada ao elemento Processo original, handler nativo preservado e opção adicional removida.

## Referências para as decisões iniciais

- [File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access): necessidade de ativação do usuário para o seletor e escrita finalizada pelo fechamento do stream. Isso orienta a prova da etapa 1; não demonstra compatibilidade com o contexto da extensão.
- [API de downloads](https://developer.chrome.com/docs/extensions/reference/api/downloads): `saveAs` integra a operação de download; não deve ser tomado como prova de escolha antecipada de um destino reutilizável para o resultado ainda não gerado.
- [Ciclo de vida do service worker](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle): interrupções do contexto devem ser consideradas na arquitetura, sem presumir execução permanente.
