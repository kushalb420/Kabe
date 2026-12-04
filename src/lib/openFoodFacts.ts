// Packaged food by its barcode number, from Open Food Facts (free, no key; data under the ODbL licence). Only the number is sent.
// Pure (the network is passed in), tested in scripts/test-orchestrator.ts.
import { cleanPer100, type MealItem } from './gemFood';

export const isBarcode = (text: string): boolean => /^\d{8}$|^\d{12,14}$/.test(text.replace(/\s/g, ''));

type Fetch = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ status: number; json: () => Promise<any> }>;

const cache = new Map<string, MealItem>();

export async function lookupBarcode(code: string, get: Fetch = (u, i) => fetch(u, i), timeoutMs = 6000): Promise<MealItem | null> {
  const digits = code.replace(/\s/g, '');
  const hit = cache.get(digits);
  if (hit) return { ...hit };
  const url = `https://world.openfoodfacts.org/api/v2/product/${digits}.json?fields=product_name,brands,nutriments,serving_quantity`;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const res = await Promise.race([
      get(url, { headers: { 'User-Agent': 'FoodDiaryApp/1.0' } }),
      new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error('timed out')), timeoutMs))),
    ]);
    if (res.status !== 200) return null;
    const p = (await res.json())?.product;
    const n = p?.nutriments ?? {};
    const num = (k: string) => (n[k] === undefined || n[k] === '' ? undefined : Number(n[k]));
    // missing main numbers mean the pack was never filled in: better nothing than zeros
    const per100 = cleanPer100({ kcal: num('energy-kcal_100g'), protein: num('proteins_100g'), carbs: num('carbohydrates_100g'), fat: num('fat_100g'), saturated_fat: num('saturated-fat_100g'), free_sugar: num('added-sugars_100g') ?? num('sugars_100g'), fiber: num('fiber_100g') });
    const name = [String(p?.brands ?? '').split(',')[0].trim(), String(p?.product_name ?? '').trim()].filter(Boolean).join(' ').slice(0, 60);
    if (!per100 || !name) return null;
    const serving = Number(p?.serving_quantity);
    const known = serving > 0 && serving <= 2000;
    const item: MealItem = { id: `b${Date.now().toString(36)}-${digits}`, name, unit: known ? 'serving' : 'g', unitGrams: known ? serving : 1, count: known ? 1 : 100, note: 'From the pack barcode (Open Food Facts).', stated: false, per100 };
    cache.set(digits, item);
    return { ...item };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
