import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import WebSocket, { WebSocketServer } from 'ws';
import { request, serve, singleConnectionRelay } from '../scripts/chromium-mcp.mjs';

async function syntheticBrowser(t) {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  let connections = 0;
  server.on('connection', socket => {
    connections++;
    socket.on('message', data => socket.send(data));
  });
  await once(server, 'listening');
  t.after(async () => {
    for (const socket of server.clients) socket.terminate();
    await new Promise(accept => server.close(accept));
  });
  return { server, endpoint: `ws://127.0.0.1:${server.address().port}`, count: () => connections };
}

test('relay permite uma tentativa e bloqueia reconexão interna do MCP', async t => {
  const browser = await syntheticBrowser(t);
  let lost;
  const disconnected = new Promise(accept => { lost = accept; });
  const relay = await singleConnectionRelay(browser.endpoint, lost);
  t.after(() => relay.close());
  const first = new WebSocket(relay.url);
  await once(first, 'open');
  const reply = once(first, 'message');
  first.send('synthetic-pdf');
  assert.equal(String((await reply)[0]), 'synthetic-pdf');
  first.close();
  await disconnected;
  const second = new WebSocket(relay.url);
  await assert.rejects(once(second, 'open'));
  assert.equal(browser.count(), 1);
});

test('broker reutiliza sessão MCP, serializa chamadas e exige novo aviso após queda', async t => {
  const browser = await syntheticBrowser(t);
  const directory = await mkdtemp(join(tmpdir(), 'seeu-test-'));
  const socketPath = join(directory, 'session.sock');
  await serve({
    socketPath, endpoint: browser.endpoint, command: process.execPath,
    args: [fileURLToPath(new URL('./fixtures/mcp-server.mjs', import.meta.url))],
  });
  t.after(async () => {
    await request({ action: 'stop' }, socketPath);
    // Aguarda o fechamento efetivo do socket, sem tocar em outro navegador.
    while (await stat(socketPath).catch(() => false)) await new Promise(accept => setTimeout(accept, 10));
    await rm(directory, { recursive: true, force: true });
  });
  assert.equal((await stat(socketPath)).mode & 0o777, 0o600);
  const status = await request({ action: 'status' }, socketPath);
  assert.equal(status.state, 'connected', JSON.stringify(status));
  const [first, second] = await Promise.all([
    request({ action: 'call', name: 'list_pages' }, socketPath),
    request({ action: 'call', name: 'list_pages' }, socketPath),
  ]);
  assert.equal(first.content[0].text, second.content[0].text);
  assert.equal(browser.count(), 1);
  assert.equal((await request({ action: 'tools' }, socketPath)).tools[0].name, 'list_pages');
  await assert.rejects(request({ action: 'call', name: 'close_browser' }, socketPath), /Use stop/);
  const [connection] = browser.server.clients;
  const closed = once(connection, 'close');
  connection.terminate();
  await closed;
  // Espera a propagação de close pelo relay até o estado do broker.
  while ((await request({ action: 'status' }, socketPath)).state !== 'disconnected') {
    await new Promise(accept => setTimeout(accept, 10));
  }
  await assert.rejects(request({ action: 'call', name: 'list_pages' }, socketPath), /Pergunte na sessão/);
  assert.equal(browser.count(), 1);
});
