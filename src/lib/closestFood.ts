// A described food without any AI: the nearest food in the built-in list, clearly marked when it is only a near match.
// Pure, tested in scripts/test-orchestrator.ts.
import { FOODS, type Food } from '../data/foods';
import { memKey, parseClause } from './foodMemory';
import { searchFoods } from './foodSearch';
import { tokens } from './foodText';
import { itemFromFood, type MealItem } from './gemFood';

const AMOUNT_NOUNS = /\b(cups?|bowls?|katoris?|glass(es)?|plates?|pieces?|pcs?|slices?|spoons?|servings?|tbsp|tsp|half|one|two|three)\b/gi;

/** The built-in food for a name, or null when less than half of its words match anything. */
export function closestFood(name: string): { food: Food; exact: boolean } | null {
  const clean = memKey(name.replace(AMOUNT_NOUNS, ' '));
  const q = tokens(clean);
  if (!q.length) return null;
  const direct = searchFoods(clean, 1)[0];
  if (direct) return { food: direct, exact: q.length > 1 || tokens(direct.name.split(/[/,(]/)[0]).every((t) => q.includes(t)) };
  let best: Food | null = null;
  let score = 0;
  for (const food of FOODS) {
    const words = tokens(food.name);
    const hits = q.filter((w) => words.includes(w)).length;
    if (hits * 2 < q.length) continue;
    // the last word usually names the dish; of two equal matches the plainer food wins
    const s = hits / q.length + (words.includes(q[q.length - 1]) ? 0.25 : 0) - words.length / 1000;
    if (s > score) {
      best = food;
      score = s;
    }
  }
  return best ? { food: best, exact: false } : null;
}

export const closestNote = (food: Food) => `Closest match: ${food.name}. Please check it.`;

/** One typed clause ("2 rotis", "150 g curd") as a meal item from the built-in list, or null. */
export function itemFromClause(clause: string): MealItem | null {
  const p = parseClause(clause);
  const hit = closestFood(p.name);
  if (!hit) return null;
  const base: MealItem = { ...itemFromFood(hit.food), note: hit.exact ? '' : closestNote(hit.food) };
  if (p.amount.kind === 'g' || p.amount.kind === 'ml') return p.amount.value > 0 && p.amount.value <= 5000 ? { ...base, unit: p.amount.kind, count: Math.round(p.amount.value), stated: true } : base;
  const unit = hit.food.servingLabel.replace(/^[\d./]+\s*/, '').replace(/\s*\(.*\)$/, '') || 'serving';
  const measured = unit === 'g' || unit === 'ml';
  const count = p.amount.kind === 'count' && p.amount.value > 0 && p.amount.value <= 50 ? p.amount.value : 1;
  return { ...base, unit: measured ? 'serving' : unit, unitGrams: hit.food.servingG, count, stated: p.amount.kind === 'count' };
}
