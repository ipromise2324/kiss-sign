import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { ClientRequest, IncomingMessage, OutgoingHttpHeaders } from 'node:http';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import type { RequestFn } from '../src/chain/https.ts';
import { fetchPage, httpsGet } from '../src/research/source-page.ts';

const PAGE = 'https://docs.example.org/docs/permit2/allowance-transfer';

/** A docs site that sends any request whose `accept` names `text/plain`, whatever its weight, to its markdown copy over http, as developers.uniswap.org does. */
const negotiatingSite: RequestFn = (options, onResponse) => {
  const accept = String((options.headers as OutgoingHttpHeaders).accept);
  const [status, headers, body] = accept.includes('text/plain')
    ? [303, { location: `http://docs.example.org/llms.mdx${String(options.path)}` }, '']
    : [200, { 'content-type': 'text/html' }, '<html><body><h2>Approve</h2><p><code>approve(token, spender, amount, expiration)</code></p></body></html>'];
  const request = new EventEmitter() as ClientRequest;
  request.end = (() => {
    onResponse(Object.assign(Readable.from([Buffer.from(body)]), { statusCode: status, headers }) as unknown as IncomingMessage);
    return request;
  }) as ClientRequest['end'];
  request.destroy = (() => request) as ClientRequest['destroy'];
  return request;
};

test('a docs page whose site sends a request offering plain text to its markdown copy is read at its own URL', async () => {
  const page = await fetchPage(PAGE, httpsGet(undefined, negotiatingSite));
  assert.equal(page.kind, 'served');
  assert.ok(page.kind === 'served' && page.blocks.some((block) => block.text.includes('approve(token, spender, amount, expiration)')));
});
