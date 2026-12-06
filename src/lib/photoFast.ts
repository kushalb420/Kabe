// The photo scan's request and answer in their quickest form: Google's generateContent address and a short answer (the time is
// mostly spent writing it). Pure, tested in scripts/test-orchestrator.ts.

/** Field names are one or two letters on purpose: the shorter the answer, the sooner it arrives. */
export const PHOTO_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: { n: { type: 'string' }, u: { type: 'string' }, c: { type: 'number' }, g: { type: 'number' }, p: { type: 'array', items: { type: 'number' } }, s: { type: 'number' }, in: { type: 'array', items: { type: 'string' } } },
        required: ['n', 'u', 'c', 'g', 'p', 's'],
      },
    },
  },
  required: ['items'],
};

export const PHOTO_FIELDS = [
  'EVERY food or drink visible must be in items; if you are unsure, give your best guess and a low s. Never leave one out.',
  'Idli, vada, dosa, roti and eggs are ALWAYS their own object, with c = the number you can count, never one object together with the sambar or curry they sit in.',
  'Answer briefly, one object per food:',
  'n = short English name; u = unit (roti, idli, dosa, katori, glass, cup, piece, slice, or g); c = how many units (1 when u is a single portion); g = total grams (ml for drinks) of that food as seen;',
  'p = nutrition PER 100 g as eaten, exactly 7 numbers in this order: kcal, protein, carbs, fat, saturated fat, added sugar (only sugar, jaggery, honey or syrup that was added), fiber. Use standard food tables (IFCT 2017 for Indian foods) and include the oil and ghee the dish normally contains;',
  's = how sure you are about the food, 0 to 1; in = only for a mixed dish, the main ingredients already counted inside it.',
];

const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);

/** The short answer in the shape parseMeal reads. Anything else is passed through unchanged. */
export function expandPhotoAnswer(raw: unknown): unknown {
  const list = (raw as { items?: unknown } | null)?.items;
  if (!Array.isArray(list) || !list.some((r) => r && typeof r === 'object' && 'n' in r)) return raw;
  return {
    meal: null,
    items: list.map((r: any) => {
      const grams = num(r?.g);
      const unit = String(r?.u ?? '').trim().toLowerCase();
      const measured = !unit || unit === 'g' || unit === 'ml';
      const count = measured ? grams : num(r?.c) > 0 ? num(r.c) : 1;
      const p: unknown[] = Array.isArray(r?.p) ? r.p : [];
      return {
        name: r?.n,
        unit: measured ? unit || 'g' : unit,
        unit_grams: measured ? 1 : grams / count,
        count,
        quantity_stated: false,
        note: '',
        confidence: r?.s,
        ...(Array.isArray(r?.in) ? { includes: r.in } : {}),
        per100: p.length >= 4 ? { kcal: p[0], protein: p[1], carbs: p[2], fat: p[3], saturated_fat: p[4] ?? 0, free_sugar: p[5] ?? 0, fiber: p[6] ?? 0 } : undefined,
      };
    }),
  };
}

/** Only the small models accept "minimal". */
export const thinkingFor = (model: string, wanted: string): string => (/lite|gemma/.test(model) ? wanted : 'low');

/** The same request for Google's generateContent address, from the prompt, picture and schema. */
export function photoBody(model: string, input: unknown, schema: object, thinking: string) {
  const list = typeof input === 'string' ? [{ type: 'text', text: input }] : (input as { type: string; text?: string; data?: string; mime_type?: string }[]);
  const parts = list.map((p) => (p.type === 'text' ? { text: p.text } : { inline_data: { mime_type: p.mime_type, data: p.data } }));
  return { model, contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, thinkingConfig: { thinkingLevel: thinkingFor(model, thinking) } } };
}
