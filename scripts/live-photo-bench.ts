// LIVE: the app's real photo scan, timed, on real food photos, with the key in .env.
//   npx tsx scripts/live-photo-bench.ts <photo.jpg> ...
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { itemGrams, mealTotals } from '../src/lib/gemFood';
import { analyzeMealPhoto } from '../src/lib/mealAi';
import { modelHealth } from '../src/lib/aiRun';

const key = (readFileSync('.env', 'utf8').match(/EXPO_PUBLIC_GEMINI_KEY=(.*)/)?.[1] ?? '').trim();
let requests = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = ((...a: Parameters<typeof fetch>) => (requests++, realFetch(...a))) as typeof fetch;

void (async () => {
  for (const photo of process.argv.slice(2)) {
    requests = 0;
    const start = Date.now();
    const took = () => `${basename(photo)} ${((Date.now() - start) / 1000).toFixed(1)}s ${requests} req`;
    try {
      const r = await analyzeMealPhoto(key, readFileSync(photo).toString('base64'), 'image/jpeg');
      const t = mealTotals(r.items);
      console.log(`${took()} ${t.kcal} kcal P${t.protein} C${t.carbs} F${t.fat}: ${r.items.map((i) => `${i.name} ${Math.round(itemGrams(i))}g`).join(', ')}`);
    } catch (e) {
      console.log(`${took()} FAILED ${(e as Error).message}`);
    }
  }
  console.log(JSON.stringify(modelHealth.snapshot()));
  process.exit(0);
})();
