// LIVE timing and request count for typed meals and one photo, with the key in .env.
//   npx tsx scripts/live-speed-check.ts [photo.jpg]
import { readFileSync } from 'node:fs';
import { mealTotals } from '../src/lib/gemFood';
import { analyzeMealPhoto, analyzeMealText } from '../src/lib/mealAi';

const key = (readFileSync('.env', 'utf8').match(/EXPO_PUBLIC_GEMINI_KEY=(.*)/)?.[1] ?? '').trim();
let requests = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = ((...a: Parameters<typeof fetch>) => (requests++, realFetch(...a))) as typeof fetch;

const MEALS = ['150 g white rice and 2 boiled eggs', 'thali: 2 rotis, rice, dal, mixed veg sabzi, curd, pickle', '1 plate chicken biryani with raita', '2 masala dosa with sambar and coconut chutney', 'chicken curry with 1 katori rice', 'one asdfgh smoothie from the corner shop'];

async function run(label: string, work: () => Promise<any>) {
  requests = 0;
  const start = Date.now();
  try {
    const r = await work();
    const t = mealTotals(r.items);
    console.log(`${((Date.now() - start) / 1000).toFixed(1)}s ${requests} req | ${label} -> ${r.items.map((i: any) => i.name).join(', ')} | ${t.kcal} kcal P${t.protein} C${t.carbs} F${t.fat}`);
  } catch (e) {
    console.log(`${((Date.now() - start) / 1000).toFixed(1)}s ${requests} req | ${label} -> FAILED ${(e as Error).message}`);
  }
}

void (async () => {
  for (const m of MEALS) await run(m, () => analyzeMealText(key, m));
  const photo = process.argv[2];
  if (photo) await run('photo', () => analyzeMealPhoto(key, readFileSync(photo).toString('base64'), 'image/jpeg'));
  process.exit(0);
})();
