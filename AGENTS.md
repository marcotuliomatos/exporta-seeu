# Exporta SEEU — instruções para agentes

Estas instruções se aplicam a todo o projeto.

## Objetivo e contexto

O Exporta SEEU é uma extensão para navegadores Chromium destinada a exportar a íntegra dos autos de um processo do SEEU: baixar todos os documentos PDF acessíveis ao usuário, uni-los em um único PDF e salvar o resultado localmente na máquina do usuário.

O SEEU oferece a exportação da íntegra apenas para processos que tramitam na própria vara do usuário. Em processos de outras varas, o usuário pode ter acesso à visualização individual dos documentos sem poder usar a função de exportação. A extensão deve automatizar o download e a consolidação desses documentos já acessíveis.

## Uso obrigatório de `$karpathy-guidelines`

**A utilização da skill `karpathy-guidelines` é obrigatória em todas as etapas do projeto**, incluindo levantamento de requisitos, planejamento, implementação, revisão, testes, depuração, refatoração e documentação.

- Antes de iniciar qualquer etapa, leia a skill `karpathy-guidelines` disponível no ambiente e aplique suas orientações durante todo o trabalho. Nesta instalação, o arquivo está em `/home/marco/.codex-marco/skills/karpathy-guidelines/SKILL.md`.
- Se esse caminho não existir, procure a skill no catálogo do ambiente. Se ela não estiver disponível, informe o impedimento antes de prosseguir.
- Declare as suposições relevantes e esclareça ambiguidades que afetem o resultado. Não invente requisitos nem comportamentos do SEEU.
- Escolha a solução mais simples que atenda ao pedido. Evite funcionalidades especulativas, abstrações desnecessárias e configurações sem necessidade demonstrada.
- Faça alterações pontuais, restritas ao objetivo da tarefa. Preserve o estilo existente e não refatore trechos sem relação com o pedido.
- Defina critérios de sucesso verificáveis antes de implementar. Para tarefas com várias etapas, apresente um plano breve com a forma de verificar cada etapa.
- Verifique o resultado com os testes e verificações apropriados à mudança. Relate o que foi validado e eventuais limitações; não declare como testado algo que não foi executado.

## Escopo funcional

- Utilizar a sessão autenticada do usuário e somente documentos aos quais ele já tenha acesso normal no SEEU.
- Não contornar autenticação, permissões ou restrições de acesso a processos e documentos. A limitação da função de exportação é distinta da autorização para visualizar cada documento.
- Baixar os PDFs acessíveis do processo selecionado, preservar sua ordem nos autos, reuni-los em um único PDF e permitir o salvamento local.
- Obter também a capa pela funcionalidade nativa de exportação de capa do SEEU, que funciona para processos de outras varas, e inseri-la no início do PDF consolidado, começando na primeira página e antes dos documentos dos autos. Não omitir silenciosamente a capa se sua obtenção falhar.
- Numerar continuamente todas as páginas, incluindo a capa, no cabeçalho e no rodapé, reproduzindo o padrão medido na exportação nativa: texto `Página N`, Helvetica regular de 8 pt, preto, alinhado à direita com margem de 15 pt e baselines a 12 pt das bordas superior e inferior. As medidas e o tratamento de orientação devem ser documentados em `docs/paginacao.md`; não reduzir o conteúdo sem evidência de que o padrão nativo o faz.
- Informar falhas de download ou de união de documentos. Nunca apresentar uma exportação incompleta como se fosse a íntegra dos autos.
- Manter o processamento e os arquivos na máquina do usuário, sem enviar documentos, credenciais ou dados processuais a serviços externos.

## Botão e sequência de exportação

- A extensão deve usar o botão **Processo** já existente no submenu **Exportar**, preservando seu texto, aparência, atributos e ação nativa. Não criar uma opção adicional **Processo de outra vara**; remover controles legados da extensão ao atualizar.
- A cada clique, comparar o campo **Juízo** do processo, em `#informacoesProcessuais`, com a vara ativa exibida no topo, em `#areaatuacao`. Normalizar somente Unicode, caixa e espaços; não deduzir igualdade por trechos de nomes.
- Se os valores forem iguais, deixar o clique seguir integralmente pelo fluxo nativo do SEEU, sem abrir o seletor da extensão.
- Se forem diferentes, interceptar o clique antes da ação nativa e executar exclusivamente o fluxo da extensão. Não executar as duas exportações no mesmo clique.
- Se algum valor estiver ausente, vazio ou ambíguo, preservar o fluxo nativo; não presumir que se trata de outra vara.
- Quando o botão **Processo** encaminhar à extensão, executar o fluxo nesta ordem:

  1. Abrir o diálogo **Salvar como** para o usuário escolher o local e o nome do arquivo PDF final, antes de iniciar os downloads.
  2. Após a confirmação do destino, baixar todos os documentos PDF do processo aos quais o usuário tem acesso.
  3. Unir a capa nativa e os documentos baixados em um único PDF, colocando a capa primeiro e preservando a ordem dos autos em seguida.
  4. Efetivamente gravar o conteúdo do PDF consolidado no arquivo escolhido no primeiro passo.

- Se o usuário cancelar o diálogo inicial, não iniciar os downloads. A escolha do destino não significa que o arquivo foi salvo: só informar sucesso após concluir a gravação do PDF final.

## Cumprimento obrigatório do plano de trabalho

**É obrigatório seguir o plano de trabalho em `PLANO.md` durante todo o desenvolvimento, do início à entrega final.**

- Leia o plano antes de iniciar ou retomar o trabalho e identifique a etapa atual pelas evidências registradas.
- Execute as etapas na ordem definida, mantendo apenas uma em andamento. Não pule etapas nem avance sem cumprir e verificar os critérios de conclusão da etapa atual.
- Respeite o escopo e os limites de investigação de cada etapa, incluindo o máximo de duas hipóteses por pergunta técnica. Não amplie a investigação indefinidamente.
- Atualize o estado e as evidências ao executar cada etapa. Não trate hipóteses do plano como fatos demonstrados nem marque como concluída uma etapa sem verificação.
- Se houver um bloqueio, registre-o e siga o procedimento previsto no plano. Não contorne os critérios nem altere requisitos silenciosamente para declarar progresso ou conclusão.
- Mudanças no plano devem ser explícitas, justificadas e compatíveis com as instruções do usuário; não use uma alteração do plano para dispensar um requisito não atendido.

## Desenvolvimento e validação

- A implementação usa Manifest V3, content script isolado para interface/união/escrita e service worker para obter os PDFs autenticados. Os fontes ficam em `src/`, os bundles distribuídos em `extension/` e os comandos reais de build, testes e empacotamento em `README.md`. Há uma ferramenta de desenvolvimento para a conexão MCP persistente, documentada em `docs/chromium-mcp.md`. Inspecione o estado atual antes de fazer alterações.
- Solicite apenas as permissões do navegador necessárias à funcionalidade implementada.
- Não inclua credenciais, cookies, tokens, documentos reais ou dados processuais sensíveis no repositório, nos logs ou em fixtures. Use dados sintéticos para testes.
- Ao implementar o fluxo de exportação, verifique a obtenção dos documentos acessíveis, a ordem de união, a integridade do PDF final, o salvamento local e a comunicação de falhas parciais.
- Documente os comandos reais de instalação, execução e validação quando forem definidos.

## Chromium local e MCP

- O usuário autoriza o acesso via MCP ao seu Chromium local para desenvolver o Exporta SEEU. Esse acesso fica restrito a aprender como baixar os PDFs individuais, instalar e atualizar versões da extensão, testar seu funcionamento e realizar outras interações com o Chromium pertinentes ao projeto.
- **Antes de cada nova tentativa de conexão ao Chromium via MCP, faça uma pergunta nesta sessão de desenvolvimento e aguarde o usuário confirmar que está preparado para aceitar o pedido no navegador.** A autorização geral acima não substitui esse aviso e essa confirmação por conexão.
- Uma queda de conexão, reinício do navegador ou reinício da ferramenta exige uma nova pergunta antes de tentar conectar novamente. Não faça reconexões automáticas nem repita tentativas recusadas ou expiradas sem nova confirmação.
- Reutilize a sessão aberta por `scripts/chromium-mcp.mjs` seguindo `docs/chromium-mcp.md`. Consulte `status` antes de iniciar outra sessão. Chamadas pela mesma conexão ativa não exigem nova confirmação.
- Mantenha o processo persistente aberto entre comandos e etapas; não o encerre ao final de cada chamada. Encerre quando o usuário pedir ou quando a sessão de desenvolvimento tiver sido concluída.
- Não inicie outro cliente MCP ou uma conexão CDP paralela para contornar esse fluxo. O socket local da ferramenta permite reutilizar a mesma conexão MCP.
- Não interaja com abas, contas ou informações sem relação com o projeto. Não registre conteúdo dos autos, credenciais ou dados processuais em documentação, logs ou fixtures.
- Preserve a navegação e a sessão do SEEU em uso. Não recarregue a página inteira ou o frameset para ativar scripts ou atualizar a extensão; injete os scripts necessários sem navegar a aba. Não faça logout nem reinicialize a interface durante testes.
