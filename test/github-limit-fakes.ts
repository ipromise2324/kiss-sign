import { EventEmitter } from 'node:events';
import type { ClientRequest, IncomingMessage } from 'node:http';
import { Readable } from 'node:stream';
import type { RequestFn } from '../src/chain/https.ts';

export type Canned = { readonly status: number; readonly body: string; readonly headers?: Record<string, string> };

/** A `RequestFn` that answers every api.github.com request with `api`, any other with a page, and counts what reached GitHub's API. */
export function fakeSend(api: Canned, sent: string[]): RequestFn {
  return (options, onResponse) => {
    const host = String(options.hostname);
    if (host === 'api.github.com') sent.push(String(options.path));
    const canned = host === 'api.github.com' ? api : { status: 200, body: 'Vault 0x0000000000000000000000000000000000000001\n' };
    const request = new EventEmitter() as ClientRequest;
    request.end = (() => {
      const response = Object.assign(Readable.from([Buffer.from(canned.body)]), { statusCode: canned.status, headers: canned.headers ?? {} });
      onResponse(response as unknown as IncomingMessage);
      return request;
    }) as ClientRequest['end'];
    request.destroy = (() => request) as ClientRequest['destroy'];
    return request;
  };
}

/** The epoch second `minutes` from now, as GitHub's `x-ratelimit-reset` states it. */
export const resetIn = (minutes: number): number => Math.floor(Date.now() / 1000) + minutes * 60;

export const spent = (limit: string, reset: number): Canned => ({
  status: 403,
  body: '{"message":"API rate limit exceeded for 1.2.3.4."}',
  headers: { 'x-ratelimit-limit': limit, 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset) },
});

export const clock = (reset: number): string => {
  const at = new Date(reset * 1000);
  return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
};
