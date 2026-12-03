import assert from 'node:assert/strict';
import { AiResult, BUSY_MESSAGE, askModels, withTimeout } from '../src/lib/aiRun';
import { askJson } from '../src/lib/vision';

const ok = (o: unknown): AiResult => ({ status: 200, json: { steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(o) }] }] } });
const busy: AiResult = { status: 503, json: { error: { message: 'high demand' } } };
const gone: AiResult = { status: 404, json: { error: { message: 'model not found' } } };
const noWait = async () => {};
const fail = (s: number, j: any) => new Error(`${s} ${j?.error?.message ?? ''}`);
const never = new Promise<AiResult>(() => {});

void (async () => {
  assert.equal((await withTimeout(never, 20)).status, 503, 'a model that never answers is left');
  assert.equal((await withTimeout(Promise.resolve(ok({})), 1000)).status, 200);

  // busy models are skipped, and tried again in the next round
  let asked: string[] = [];
  let calls = 0;
  const out = await askModels(['a', 'b', 'c'], async (m) => {
    asked.push(m);
    calls++;
    if (m === 'c') return gone;
    return calls > 4 && m === 'b' ? ok(1) : busy;
  }, () => 'answer', fail, { wait: noWait });
  assert.equal(out, 'answer');
  assert.deepEqual(asked, ['a', 'b', 'c', 'a', 'b'], 'the missing model is not asked twice');

  // everything busy: three rounds, then a plain message
  calls = 0;
  await assert.rejects(askModels(['a', 'b'], async () => (calls++, busy), () => 1, fail, { wait: noWait }), (e: Error) => e.message === BUSY_MESSAGE);
  assert.equal(calls, 6);

  // the person's own allowance and a refused request stop at once
  calls = 0;
  await assert.rejects(askModels(['a', 'b'], async () => (calls++, { status: 429, json: { error: { message: "You have used today's AI allowance." } } }), () => 1, fail, { wait: noWait }), /allowance/);
  assert.equal(calls, 1);
  await assert.rejects(askModels(['a', 'b'], async () => ({ status: 401, json: { error: { message: 'Sign in again.' } } }), () => 1, fail, { wait: noWait }), /401/);

  // an unreadable answer moves on to the next model
  const second = await askModels(['a', 'b'], async (m) => ok(m), (j) => {
    const text = j.steps[0].content[0].text;
    if (text === '"a"') throw new Error('bad');
    return text;
  }, fail, { wait: noWait });
  assert.equal(second, '"b"');

  // the total time is bounded
  let clock = 0;
  calls = 0;
  await assert.rejects(askModels(['a', 'b', 'c'], async () => (calls++, (clock += 50000), busy), () => 1, fail, { wait: noWait, now: () => clock }));
  assert.equal(calls, 2);

  // through askJson: a slow first model, the next one answers
  asked = [];
  const j = await askJson('k', 'x', {}, (b: any) => {
    asked.push(b.model);
    return b.model === 'slow' ? never : Promise.resolve(ok({ done: true }));
  }, ['slow', 'quick'], {}, 20);
  assert.deepEqual(j, { done: true });
  assert.deepEqual(asked, ['slow', 'quick']);
  console.log('AI run tests passed.');
  process.exit(0);
})();
