import assert from 'node:assert/strict';
import { askJson, withTimeout } from '../src/lib/vision';

const ok = (o: unknown) => ({ status: 200, json: { steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(o) }] }] } });

void (async () => {
  const never = new Promise<{ status: number; json: any }>(() => {});
  assert.equal((await withTimeout(never, 20)).status, 503, 'a model that never answers is left');
  assert.equal((await withTimeout(Promise.resolve(ok({})), 1000)).status, 200);

  // a slow first model: the next one answers
  const asked: string[] = [];
  const out = await askJson('k', 'x', {}, (b: any) => {
    asked.push(b.model);
    return b.model === 'slow' ? never : Promise.resolve(ok({ done: true }));
  }, ['slow', 'quick'], {}, 20);
  assert.deepEqual(out, { done: true });
  assert.deepEqual(asked, ['slow', 'quick']);
  console.log('Timeout tests passed.');
  process.exit(0);
})();
