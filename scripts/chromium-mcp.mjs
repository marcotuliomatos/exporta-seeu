import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer as httpServer } from 'node:http';
import { createServer, createConnection } from 'node:net';
import { mkdir, chmod, readFile, unlink } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import WebSocket, { WebSocketServer } from 'ws';

const script = fileURLToPath(import.meta.url);
const project = resolve(dirname(script), '..');
const runtime = join(tmpdir(), `exporta-seeu-${process.getuid()}-${createHash('sha256').update(project).digest('hex').slice(0, 12)}`);
const defaultSocket = join(runtime, 'chromium.sock');
const reconnectMessage = 'Conexão encerrada. Pergunte na sessão de desenvolvimento antes de iniciar outra conexão.';

// Uma única tentativa upstream: até reconexões internas do MCP ficam bloqueadas.
export async function singleConnectionRelay(endpoint, disconnected) {
  const path = `/${randomUUID()}`;
  const server = httpServer((_, response) => response.writeHead(404).end());
  const wsServer = new WebSocketServer({ noServer: true });
  let used = false;
  let upstream;
  let downstream;
  server.on('upgrade', (request, socket, head) => {
    if (used || request.url !== path) return socket.destroy();
    used = true;
    upstream = new WebSocket(endpoint, { handshakeTimeout: 180_000 });
    const lost = () => {
      disconnected();
      downstream?.terminate();
      socket.destroy();
    };
    upstream.on('error', lost);
    upstream.on('close', lost);
    upstream.once('open', () => wsServer.handleUpgrade(request, socket, head, (client) => {
      downstream = client;
      client.on('message', (data, isBinary) => {
        if (upstream.readyState === WebSocket.OPEN) upstream.send(data, { binary: isBinary });
      });
      upstream.on('message', (data, isBinary) => {
        if (client.readyState === WebSocket.OPEN) client.send(data, { binary: isBinary });
      });
      client.on('error', () => upstream.terminate());
      client.on('close', () => upstream.terminate());
    }));
  });
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', accept);
  });
  return {
    url: `ws://127.0.0.1:${server.address().port}${path}`,
    close: async () => {
      downstream?.terminate();
      upstream?.terminate();
      wsServer.close();
      await new Promise(accept => server.close(accept));
    },
  };
}

export function request(message, socketPath = defaultSocket) {
  return new Promise((accept, reject) => {
    const socket = createConnection(socketPath);
    let buffer = '';
    socket.setEncoding('utf8');
    socket.setTimeout(190_000, () => socket.destroy(new Error('Tempo limite do comando excedido. Consulte status; não repita ações automaticamente.')));
    socket.on('error', reject);
    socket.once('connect', () => socket.write(`${JSON.stringify(message)}\n`));
    socket.on('data', chunk => {
      buffer += chunk;
      if (!buffer.includes('\n')) return;
      socket.end();
      try {
        const response = JSON.parse(buffer);
        if (response.error) reject(new Error(response.error));
        else accept(response.result);
      } catch (error) { reject(error); }
    });
    socket.on('end', () => {
      if (!buffer.includes('\n')) reject(new Error('Sessão encerrada sem resposta. Consulte status.'));
    });
  });
}

export async function serve({ socketPath = defaultSocket, endpoint, command, args }) {
  let state = 'connecting';
  let initializationError;
  let queue = Promise.resolve();
  const client = new Client({ name: 'exporta-seeu-development', version: '1.0.0' }, {
    capabilities: { roots: { listChanged: false } },
  });
  const { ListRootsRequestSchema } = await import('@modelcontextprotocol/sdk/types.js');
  const { pathToFileURL } = await import('node:url');
  client.setRequestHandler(ListRootsRequestSchema, () => ({ roots: [{ uri: pathToFileURL(project).href }] }));
  client.onclose = () => { state = 'disconnected'; };
  const relay = await singleConnectionRelay(endpoint, () => { state = 'disconnected'; });
  const transport = new StdioClientTransport({
    command,
    args: [...args, `--ws-endpoint=${relay.url}`, '--no-usage-statistics', '--no-performance-crux', '--category-extensions'],
    stderr: 'ignore',
  });
  const stop = async () => {
    state = 'disconnected';
    await client.close();
    await relay.close();
    await new Promise(accept => server.close(accept));
    await unlink(socketPath).catch(() => {});
  };
  const execute = async message => {
    if (state !== 'connected') throw new Error(reconnectMessage);
    if (message.action === 'tools') return client.listTools();
    if (message.action !== 'call' || typeof message.name !== 'string') throw new Error('Comando inválido.');
    // Fechar o navegador quebraria a sessão que queremos preservar.
    if (message.name === 'close_browser') throw new Error('Use stop para encerrar apenas a conexão de desenvolvimento.');
    return client.callTool({ name: message.name, arguments: message.arguments ?? {} }, undefined, { timeout: 180_000 });
  };
  const server = createServer(socket => {
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('error', () => {});
    socket.on('data', chunk => {
      buffer += chunk;
      if (!buffer.includes('\n')) return;
      socket.removeAllListeners('data');
      const respond = value => socket.end(`${JSON.stringify(value)}\n`);
      let message;
      try { message = JSON.parse(buffer); }
      catch { respond({ error: 'JSON inválido.' }); return; }
      if (message.action === 'status') {
        respond({ result: { state, pid: process.pid, initializationError } });
      } else if (message.action === 'stop') {
        respond({ result: { state: 'stopping' } });
        void stop();
      } else {
        // Uma sessão MCP e uma fila compartilhadas entre todas as invocações.
        queue = queue.then(() => execute(message)).then(
          result => respond({ result }),
          error => respond({ error: error.message }),
        );
      }
    });
  });
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(socketPath, accept);
  });
  await chmod(socketPath, 0o600);
  process.send?.('listening');
  process.disconnect?.();
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => { void stop(); });
  try {
    await client.connect(transport);
    const result = await client.callTool({ name: 'list_pages', arguments: {} }, undefined, { timeout: 180_000 });
    if (result.isError || state === 'disconnected') throw new Error('Não foi possível estabelecer a sessão Chromium.');
    state = 'connected';
  } catch (error) {
    initializationError = error.message;
    state = 'disconnected';
    await client.close();
    await relay.close();
  }
}

async function main() {
  const [action, ...args] = process.argv.slice(2);
  if (action === '__serve') {
    const [endpoint] = args;
    const require = createRequire(import.meta.url);
    const packagePath = require.resolve('chrome-devtools-mcp/package.json');
    const metadata = JSON.parse(await readFile(packagePath, 'utf8'));
    return serve({ endpoint, command: process.execPath, args: [join(dirname(packagePath), metadata.bin['chrome-devtools-mcp'])] });
  }
  if (action === 'start') {
    try {
      const status = await request({ action: 'status' });
      console.log(JSON.stringify(status));
      if (status.state === 'disconnected') throw new Error(`${reconnectMessage} Depois da confirmação, execute stop e start --confirmed.`);
      return;
    } catch (error) {
      if (!['ENOENT', 'ECONNREFUSED'].includes(error.code)) throw error;
    }
    if (!args.includes('--confirmed')) throw new Error('Antes de conectar, pergunte ao usuário nesta sessão e aguarde sua confirmação. Só então use start --confirmed.');
    const profileIndex = args.indexOf('--profile');
    const profile = profileIndex < 0 ? join(homedir(), '.config/chromium') : args[profileIndex + 1];
    if (!profile) throw new Error('Informe o diretório depois de --profile.');
    const [port, path] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).trim().split('\n');
    if (!/^\d+$/.test(port) || +port < 1 || +port > 65535 || !/^\/devtools\/browser\/[\w-]+$/.test(path)) throw new Error('DevToolsActivePort inválido.');
    await mkdir(runtime, { recursive: true, mode: 0o700 });
    await chmod(runtime, 0o700);
    await unlink(defaultSocket).catch(error => { if (error.code !== 'ENOENT') throw error; });
    const child = spawn(process.execPath, [script, '__serve', `ws://127.0.0.1:${port}${path}`], {
      cwd: project, detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    await new Promise((accept, reject) => {
      child.once('error', reject);
      child.once('exit', () => reject(new Error('Não foi possível iniciar a sessão MCP.')));
      child.once('message', accept);
    });
    child.unref();
    console.log(JSON.stringify({ state: 'connecting', pid: child.pid }));
  } else if (['status', 'tools', 'stop', 'call'].includes(action)) {
    if (action === 'call' && !args[0]) throw new Error('Use call NOME_FERRAMENTA \'{"argumento":"valor"}\'.');
    console.log(JSON.stringify(await request({ action, name: args[0], arguments: args[1] ? JSON.parse(args[1]) : {} }), null, 2));
  } else {
    throw new Error('Uso: npm run chromium -- start --confirmed [--profile DIRETÓRIO] | status | tools | call NOME JSON | stop');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === script) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
