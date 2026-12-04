// LIVE: how long each configured model takes for the same typed meal and photo, with the key in .env.
//   npx tsx scripts/live-model-check.ts [photo.jpg]
import { readFileSync } from 'node:fs';
import { AI } from '../src/config/app';
import { MEAL_SCHEMA, buildMealPhotoPrompt, buildMealTextPrompt } from '../src/lib/gemFood';
import { callGeminiOnce } from '../src/lib/vision';
import { withTimeout } from '../src/lib/aiRun';

const key = (readFileSync('.env', 'utf8').match(/EXPO_PUBLIC_GEMINI_KEY=(.*)/)?.[1] ?? '').trim();
const photo = process.argv[2] ? readFileSync(process.argv[2]).toString('base64') : '';

void (async () => {
  const inputs: [string, unknown][] = [['text', buildMealTextPrompt('2 rotis, dal, curd')]];
  if (photo) inputs.push(['photo', [{ type: 'text', text: buildMealPhotoPrompt('') }, { type: 'image', data: photo, mime_type: 'image/jpeg' }]]);
  for (const [kind, input] of inputs) {
    await Promise.all(
      [...new Set([...AI.models, ...AI.photoModels])].map(async (model) => {
        const start = Date.now();
        const r = await withTimeout(callGeminiOnce(key, { model, input, response_format: { type: 'text', mime_type: 'application/json', schema: MEAL_SCHEMA }, generation_config: { thinking_level: AI.photoThinking } }), 45000);
        console.log(`${kind} ${model}: ${r.status} in ${((Date.now() - start) / 1000).toFixed(1)}s ${r.status === 200 ? '' : String(r.json?.error?.message ?? '').slice(0, 70)}`);
      }),
    );
  }
  process.exit(0);
})();
