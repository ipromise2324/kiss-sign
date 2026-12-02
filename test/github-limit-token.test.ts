import assert from 'node:assert/strict';
import { test } from 'node:test';
import { retryingGetUntilGithubLimit } from '../src/research/github-limit.ts';
import type { GithubToken } from '../src/research/github-token.ts';
import { gatherSourcePages, httpsGet } from '../src/research/source-page.ts';
import { clock, fakeSend, resetIn, spent } from './github-limit-fakes.ts';

const COMMIT = 'ae65e89408f387ffb47d220879925c4ab384dfc2';
const SOURCE = `https://github.com/acme/contracts/blob/${COMMIT}/README.md`;

test('with GITHUB_TOKEN the message gives the reset only: no token to add', async (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const reset = resetIn(7);
  const get = retryingGetUntilGithubLimit(httpsGet('github_pat_planted0for0the0limit0test' as GithubToken, fakeSend(spent('5000', reset), [])), true, () => {}, [60_000]);
  await gatherSourcePages([SOURCE], get);
  const message = said.mock.calls.map((call) => String(call.arguments[0])).join('\n');
  assert.match(message, /GitHub's API limit of 5,000 requests an hour is used up/);
  assert.ok(message.includes(`resets at ${clock(reset)} (in 7 minutes)`), message);
  assert.doesNotMatch(message, /key add/);
});
