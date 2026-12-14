# Conexão MCP persistente ao Chromium

O acesso ao Chromium local está autorizado pelo usuário exclusivamente para o desenvolvimento do Exporta SEEU: investigar o download dos PDFs individuais, instalar/atualizar a extensão e executar interações e testes pertinentes ao projeto. As regras obrigatórias estão no `AGENTS.md`.

## Preparação

Esta ferramenta de desenvolvimento usa Node.js 22.12 ou superior no Linux e o Chrome DevTools MCP. Não é parte da extensão distribuída ao usuário.

```sh
npm ci
```

O Chromium deve estar aberto com depuração remota habilitada em `chrome://inspect/#remote-debugging`. A ferramenta lê `DevToolsActivePort` do perfil local, por padrão `~/.config/chromium`, e conecta ao navegador existente. Não abre um navegador separado nem altera configurações do perfil.

## Aviso obrigatório antes de conectar

Antes de **cada nova tentativa**, o agente deve perguntar nesta sessão de desenvolvimento, por exemplo:

> Posso iniciar uma nova conexão MCP ao seu Chromium agora? Aguardo sua confirmação de que está preparado para aceitar o pedido no navegador.

Aguarde uma resposta afirmativa. Só depois execute `start --confirmed`. A opção registra a confirmação para essa tentativa; não substitui a pergunta nem concede autorização para tentativas futuras. A aceitação no próprio navegador continua necessária.

## Uso

Primeiro consulte a sessão existente. `status` não inicia conexão com o navegador; um erro de socket inexistente significa que a ferramenta não está em execução.

```sh
npm run chromium -- status
```

Se não houver sessão, após a pergunta e a confirmação na conversa:

```sh
npm run chromium -- start --confirmed
# Para outro diretório de perfil:
npm run chromium -- start --confirmed --profile /caminho/do/perfil
```

O comando retorna com estado `connecting`; aceite o pedido no Chromium e consulte `status` para verificar `connected`. `start` com sessão já ativa apenas retorna seu estado e reutiliza o processo.

Para descobrir os nomes e esquemas das ferramentas e fazer chamadas pela conexão existente:

```sh
npm run chromium -- tools
npm run chromium -- call list_pages '{}'
```

Use os esquemas retornados por `tools` para montar os argumentos das demais chamadas. Não presuma suporte à instalação/atualização de extensões: verifique as ferramentas disponíveis e as limitações do Chromium. As interações devem continuar restritas ao projeto.

## Persistência e perda de conexão

Um processo em segundo plano mantém o cliente MCP e o servidor Chrome DevTools MCP vivos. Cada comando usa um socket Unix privado para acessar essa mesma sessão; as chamadas são serializadas. O socket fica em um diretório temporário por usuário e projeto, com permissões `0700` no diretório e `0600` no socket.

Um relay WebSocket local permite **uma única tentativa** de conexão ao endpoint do Chromium. Mesmo que o servidor MCP tente reconectar internamente, o relay recusa a tentativa sem acessar o navegador. Não há prazo de inatividade configurado pela ferramenta, mas fechar/reiniciar o Chromium, revogar a permissão ou encerrar o processo pode interromper a sessão. Não é possível garantir persistência após esses eventos.

No estado `disconnected`, pare e faça outra pergunta na conversa. Somente depois de receber nova confirmação, encerre o processo antigo e inicie outra tentativa:

```sh
npm run chromium -- stop
npm run chromium -- start --confirmed
```

Não use loops de reconexão ou clientes paralelos. Uma chamada com timeout pode ter sido executada; confira o estado antes de repetir uma ação. `stop` encerra a conexão de desenvolvimento e deixa o Chromium aberto. Mantenha a sessão ativa enquanto o trabalho de desenvolvimento continuar.

## Dados e verificação

A ferramenta não grava respostas ou conteúdo das abas em arquivos e descarta a saída de diagnóstico do servidor MCP. As respostas das chamadas aparecem no terminal: não copie dados processuais para arquivos versionados ou logs. Estatísticas de uso do MCP e integração externa CrUX estão desabilitadas.

Os testes usam um servidor MCP e um navegador WebSocket sintéticos, sem acessar o Chromium do usuário:

```sh
npm test
```

Eles verificam a reutilização da sessão, chamadas consecutivas, permissões do socket e o bloqueio de reconexão após queda. A validação real exige a pergunta e a confirmação descritas acima.

Referências: [conexão a um navegador existente](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/advanced-usage.md) e [configuração do Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/configuration.md).
