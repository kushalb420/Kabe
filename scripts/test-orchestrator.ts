import assert from 'node:assert/strict';
import { AiResult, TRY_AGAIN, askModels, createHealth } from '../src/lib/aiRun';
import { closestFood, itemFromClause } from '../src/lib/closestFood';
import { itemGrams, itemNutrients, parseMeal } from '../src/lib/gemFood';
import { analyzeMealTextSmart } from '../src/lib/mealAi';
import { friendlyError } from '../src/lib/vision';
import { isBarcode, lookupBarcode } from '../src/lib/openFoodFacts';
import { KEEP, KEEP_MS, getPhotoResult, photoKey, putPhotoResult } from '../src/lib/photoResults';
import { expandPhotoAnswer, photoBody } from '../src/lib/photoFast';

const ok = (v: string): AiResult => ({ status: 200, json: v });
const after = (ms: number, r: AiResult) => new Promise<AiResult>((res) => setTimeout(() => res(r), ms));
const read = (j: unknown) => j as string;
const noWait = async () => {};

void (async () => {
  // a slow first model: a second is asked too, and whoever answers first wins
  const asked: string[] = [];
  const quick = await askModels(['slow', 'quick', 'third'], (m) => (asked.push(m), after(m === 'slow' ? 200 : 5, ok(m))), read, friendlyError, { hedgeMs: 20 });
  assert.equal(quick, 'quick');
  assert.deepEqual(asked, ['slow', 'quick'], 'never more than needed');
  // a quick first model: nothing else is asked
  asked.length = 0;
  await askModels(['a', 'b'], (m) => (asked.push(m), after(1, ok(m))), read, friendlyError, { hedgeMs: 50 });
  assert.deepEqual(asked, ['a']);

  // a rate-limited model rests and is asked last next time
  const health = createHealth();
  const send = async (m: string) => (asked.push(m), m === 'a' ? { status: 429, json: { error: { message: 'quota' } } } : ok(m));
  await askModels(['a', 'b'], send, read, friendlyError, { health });
  asked.length = 0;
  await askModels(['a', 'b'], send, read, friendlyError, { health });
  assert.deepEqual(asked, ['b']);
  assert.equal(health.snapshot().a.limited, 1);
  assert.equal(health.snapshot().b.ok, 2);

  // nothing about servers or providers ever reaches the person
  for (const [s, m] of [[500, 'boom'], [429, 'quota'], [401, 'no'], [400, 'API key not valid']] as const) assert.equal(friendlyError(s, { error: { message: m } }).message, TRY_AGAIN);
  await assert.rejects(askModels(['a'], async () => ({ status: 503, json: {} }), read, friendlyError, { wait: noWait }), (e: Error) => e.message === TRY_AGAIN);

  // invalid JSON from one provider: the next one is used
  assert.equal(await askModels(['bad', 'good'], async (m) => ok(m), (j) => { if (j === 'bad') throw new Error('not JSON'); return j as string; }, friendlyError), 'good');

  // the built-in list covers described foods without any AI
  assert.equal(closestFood('white rice')?.food.id, 'rice-white');
  assert.equal(closestFood('zzqx blorp'), null);
  const roti = itemFromClause('2 rotis')!;
  assert.equal(itemGrams(roti), 80);
  assert.equal(itemNutrients(roti).kcal, Math.round(297 * 0.8), 'calories = per 100 g x grams / 100');
  assert.equal(itemGrams(itemFromClause('180 g white rice')!), 180);

  // typed meal while the AI is out: known foods are logged, the unknown one is kept for later
  const down = async () => { throw new Error(TRY_AGAIN); };
  const r = await analyzeMealTextSmart('k', '2 rotis, 150 g white rice, zzqx blorp', {}, null, down);
  assert.equal(r.items.length, 2);
  assert.deepEqual(r.missed, ['zzqx blorp']);
  await assert.rejects(analyzeMealTextSmart('k', 'zzqx blorp', {}, null, down));

  // a food with unusable numbers still gets an entry when the built-in list knows it
  const fixed = parseMeal({ items: [{ name: 'idli', unit: 'idli', unit_grams: 40, count: 3, per100: { kcal: 1 }, confidence: 0.4 }] });
  assert.equal(fixed.items.length, 1);
  assert.match(fixed.items[0].note, /Closest match|built-in/);

  // barcodes
  assert.ok(isBarcode('8901491101837'));
  assert.ok(!isBarcode('200 g rice') && !isBarcode('12345'));
  const pack = async () => ({ status: 200, json: async () => ({ product: { product_name: 'Biscuits', brands: 'Acme', serving_quantity: 25, nutriments: { 'energy-kcal_100g': 480, proteins_100g: 7, carbohydrates_100g: 68, fat_100g: 20 } } }) });
  const b = (await lookupBarcode('8901491101837', pack))!;
  assert.equal(b.name, 'Acme Biscuits');
  assert.equal(itemNutrients(b).kcal, 120);
  assert.equal(await lookupBarcode('8901491101844', async () => ({ status: 200, json: async () => ({ product: { product_name: 'Empty' } }) })), null, 'an unfilled pack is not zeros');
  assert.equal(await lookupBarcode('8901491101851', async () => { throw new Error('offline'); }), null);

  // the same photo is not asked twice
  const mem: Record<string, string> = {};
  const store = { getItem: async (k: string) => mem[k] ?? null, setItem: async (k: string, v: string) => void (mem[k] = v) };
  assert.notEqual(photoKey('abc', ''), photoKey('abd', ''));
  assert.notEqual(photoKey('abc', ''), photoKey('abc', 'with ghee'));
  await putPhotoResult(store, 'k1', { items: [roti], meal: null }, 1000);
  assert.equal((await getPhotoResult(store, 'k1', 2000))?.items[0].name, roti.name);
  assert.equal(await getPhotoResult(store, 'k1', 1000 + KEEP_MS + 1), null);
  for (let i = 0; i < KEEP + 5; i++) await putPhotoResult(store, `n${i}`, { items: [roti], meal: null }, 3000);
  assert.equal(JSON.parse(Object.values(mem)[0]).length, KEEP);

  // the short photo answer becomes ordinary meal items, and the request takes the generateContent shape
  const short = parseMeal(expandPhotoAnswer({ items: [{ n: 'Idli', u: 'idli', c: 4, g: 160, p: [130, 4, 27, 0.5, 0.1, 0, 1], s: 0.9 }, { n: 'Sambar', u: 'g', c: 1, g: 180, p: [60, 3, 9, 2, 0.4, 0, 2], s: 0.8 }] }));
  assert.deepEqual(short.items.map((i) => [i.name, itemGrams(i), itemNutrients(i).kcal]), [['Idli', 160, 208], ['Sambar', 180, 108]]);
  assert.deepEqual(photoBody('gemini-3.5-flash-lite', 'hello', {}, 'minimal').contents[0].parts, [{ text: 'hello' }], 'typed text is one part');
  const req = photoBody('gemini-3.6-flash', [{ type: 'text', text: 'x' }, { type: 'image', data: 'AA', mime_type: 'image/jpeg' }], {}, 'minimal');
  assert.equal(req.generationConfig.thinkingConfig.thinkingLevel, 'low');
  assert.deepEqual(req.contents[0].parts[1], { inline_data: { mime_type: 'image/jpeg', data: 'AA' } });

  console.log('Orchestrator tests passed.');
  process.exit(0);
})();
