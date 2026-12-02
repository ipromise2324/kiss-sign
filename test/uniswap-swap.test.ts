import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveCard } from '../src/card.ts';
import type { Card, ResolvedCard } from '../src/card.ts';
import { loadRegistry } from '../src/registry.ts';
import { checkTemplateFields } from '../src/template/check.ts';
import type { FieldCheck } from '../src/template/check.ts';
import { checkMutations } from '../src/template/mutation.ts';
import { loadRecordedTx } from '../src/template/recorded-tx.ts';
import { loadTemplate } from '../src/template/template.ts';
import type { Template } from '../src/template/template.ts';
import { liveRepo } from './repo-with-test-fixtures.ts';

const ID = 'uniswap/swap';
const ROOT = liveRepo();
const registry = loadRegistry(ROOT);
const templates = new Map<string, Template>([[ID, loadTemplate(ROOT, ID, registry)]]);

/** Another Safe's Uniswap app swap of USDT for USDC in the StablePair pool, approvals first, with the card `pnpm template implied-card` prints for it. */
const CASES = [{ name: 'uniswap-swap-usdt-usdc-1', sellAmount: '7435759258', minBuy: '7392520467' }] as const;

const swap = (sellAmount: string, minBuy: string): Card => ({
  operations: [{ template: ID, values: { 'sell-token': 'usdt', 'buy-token': 'usdc', 'sell-amount': sellAmount, 'min-buy': minBuy } }],
});

for (const c of CASES) {
  const recorded = loadRecordedTx(ROOT, c.name);
  const { tx } = recorded;
  const chain = { blockTime: { kind: 'read', ...recorded.executed } as const };
  const resolved = (card: Card): ResolvedCard => {
    const result = resolveCard(card, { templates, registry, addressBook: new Map(), safe: tx.safe });
    assert.equal(result.kind, 'resolved', result.kind === 'refused' ? result.detail : '');
    return (result as Extract<typeof result, { kind: 'resolved' }>).card;
  };
  const check = (card: Card): FieldCheck => checkTemplateFields(tx, resolved(card), templates, registry, [], chain);
  const card = swap(c.sellAmount, c.minBuy);

  test(`${c.name}: the approvals and the swap match ${ID} with the card it implies`, () => {
    assert.deepEqual(check(card), { kind: 'match' });
  });

  test(`${c.name}: every bound field, changed alone, gives a mismatch`, () => {
    const result = checkMutations(tx, resolved(card), templates, registry, [], chain);
    assert.equal(result.kind, 'pass', JSON.stringify(result));
  });

  test(`${c.name}: a minimum above the swap's amountOutMinimum, or another amount sold, is a mismatch`, () => {
    assert.equal(check(swap(c.sellAmount, `${BigInt(c.minBuy) + 1n}`)).kind, 'mismatch');
    assert.equal(check(swap(`${BigInt(c.sellAmount) + 1n}`, c.minBuy)).kind, 'mismatch');
  });
}
