import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import WebSocket from 'ws';
import { once } from 'node:events';

const endpoint = process.argv.find(arg => arg.startsWith('--ws-endpoint=')).split('=')[1];
let browser;
const server = new Server({ name: 'synthetic-chromium', version: '1.0.0' }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, () => ({
  tools: [{ name: 'list_pages', inputSchema: { type: 'object' } }],
}));
server.setRequestHandler(CallToolRequestSchema, async () => {
  if (!browser || browser.readyState !== WebSocket.OPEN) {
    browser = new WebSocket(endpoint);
    await once(browser, 'open');
  }
  const response = once(browser, 'message');
  browser.send('synthetic-document');
  await response;
  return { content: [{ type: 'text', text: String(process.pid) }] };
});
await server.connect(new StdioServerTransport());
process.stdin.on('end', () => { browser?.terminate(); void server.close(); });
