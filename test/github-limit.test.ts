import assert from 'node:assert/strict';
import { test } from 'node:test';
import { retryingGetUntilGithubLimit } from '../src/research/github-limit.ts';
import { gatherSourcePages, httpsGet } from '../src/research/source-page.ts';
import { clock, fakeSend, resetIn, spent } from './github-limit-fakes.ts';

const COMMIT = 'ae65e89408f387ffb47d220879925c4ab384dfc2';
const SOURCE = `https://github.com/acme/contracts/blob/${COMMIT}/README.md`;
const OTHER = `https://github.com/acme/other/blob/${COMMIT}/README.md`;

test('a secondary limit, which leaves requests, is asked again after a pause as before', async () => {
  const answers = [{ status: 403, text: '{"message":"You have exceeded a secondary rate limit"}', headers: { 'x-ratelimit-remaining': '41' } }, { status: 200, text: '{}' }];
  let asked = 0;
  const get = retryingGetUntilGithubLimit(async () => (asked++, answers.shift() ?? assert.fail('asked too often')), false, () => {}, [0]);
  assert.equal((await get('https://api.github.com/repos/acme/contracts')).status, 200);
  assert.equal(asked, 2);
});

test("GitHub's spent limit stops GitHub's reads at once and tells the caller when it resets and how to raise it", async (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const reset = resetIn(23);
  const sent: string[] = [];
  const unread: string[] = [];
  const started = Date.now();
  const get = retryingGetUntilGithubLimit(httpsGet(undefined, fakeSend(spent('60', reset), sent)), false, (read) => unread.push(read), [60_000]);
  const pages = await gatherSourcePages([SOURCE, OTHER], get);

  assert.ok(Date.now() - started < 5000, 'no pause waits for a limit that resets in minutes');
  assert.deepEqual(sent, ['/repos/acme/contracts'], 'GitHub is asked nothing more once it says the limit is spent');
  assert.deepEqual([...pages.commits.values()].map((check) => check.kind), ['unread', 'unread']);
  assert.equal(unread.length, 2);
  const lines = said.mock.calls.map((call) => String(call.arguments[0]));
  assert.equal(lines.length, 1, 'said once');
  const message = lines[0] as string;
  assert.match(message, /GitHub's API limit of 60 requests an hour is used up/);
  assert.ok(message.includes(`resets at ${clock(reset)} (in 23 minutes)`), message);
  assert.match(message, /nothing is recorded wrong/i);
  assert.ok(message.includes(`Run the command again after ${clock(reset)}`), message);
  assert.match(message, /pnpm kiss-sign key add github/);
});
