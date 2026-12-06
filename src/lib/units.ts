// Lengths for the body screen: stored in centimetres, shown and typed in centimetres or inches. Pure, tested in scripts/test-bodyfat.ts.
export type LengthUnit = 'cm' | 'in';

const CM_PER_INCH = 2.54;
const r1 = (n: number) => Math.round(n * 10) / 10;

export const toCm = (value: number, unit: LengthUnit): number => (unit === 'in' ? value * CM_PER_INCH : value);
export const fromCm = (cm: number, unit: LengthUnit): number => (unit === 'in' ? cm / CM_PER_INCH : cm);
/** A length to show: one decimal, no trailing zero ("32.5", "81"). */
export const showLength = (cm: number, unit: LengthUnit): string => String(r1(fromCm(cm, unit)));

/** What a person typed ("81,5", "32.5") as centimetres, or null when it is not a number inside the allowed range (given in cm). */
export function parseLength(text: string, unit: LengthUnit, minCm: number, maxCm: number): number | null {
  const v = parseFloat(text.trim().replace(',', '.'));
  if (!Number.isFinite(v)) return null;
  const cm = toCm(v, unit);
  return cm >= minCm && cm <= maxCm ? Math.round(cm * 100) / 100 : null;
}

/** A height typed as "172" (cm), "68" (inches), or "5'8", "5 ft 8", "5 8" in feet and inches; in centimetres, or null. */
export function parseHeight(text: string, unit: LengthUnit): number | null {
  const t = text.trim().toLowerCase().replace(',', '.');
  const feet = /^(\d)\s*(?:'|ft|feet|foot|\s)\s*(\d{1,2}(?:\.\d+)?)?\s*(?:"|in|inches)?$/.exec(t);
  const cm = feet ? (parseInt(feet[1], 10) * 12 + parseFloat(feet[2] ?? '0')) * CM_PER_INCH : toCm(parseFloat(t), unit);
  return Number.isFinite(cm) && cm >= 120 && cm <= 230 ? Math.round(cm * 10) / 10 : null;
}
