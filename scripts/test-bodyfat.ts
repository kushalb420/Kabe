import assert from 'node:assert/strict';
import { categoryFor, navyBodyFat } from '../src/lib/bodyfat';

const near = (a: number, b: number, tol: number, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ~${b}, got ${a}`);

// hand-worked examples (see the formula in bodyfat.ts)
const m = navyBodyFat({ sex: 'male', heightCm: 180, waistCm: 85, neckCm: 38 })!;
near(m.pct, 16.1, 0.3, 'man 180/85/38');
assert.equal(m.category, 'fitness');
near(m.high - m.low, 8, 0.2, 'the range is ±4 points');
const f = navyBodyFat({ sex: 'female', heightCm: 165, waistCm: 75, neckCm: 32, hipsCm: 98 })!;
near(f.pct, 28.9, 0.4, 'woman 165/75/32/98');
assert.equal(f.category, 'average');

// bigger waist, more fat; bigger neck, less fat
const a = navyBodyFat({ sex: 'male', heightCm: 175, waistCm: 90, neckCm: 38 })!.pct;
const b = navyBodyFat({ sex: 'male', heightCm: 175, waistCm: 100, neckCm: 38 })!.pct;
const c = navyBodyFat({ sex: 'male', heightCm: 175, waistCm: 90, neckCm: 42 })!.pct;
assert.ok(b > a && c < a);

// never a guess
assert.equal(navyBodyFat({ sex: 'female', heightCm: 165, waistCm: 75, neckCm: 32 }), null, 'women need hips');
assert.equal(navyBodyFat({ sex: 'male', heightCm: 180, waistCm: 30, neckCm: 38 }), null, 'waist smaller than neck');
assert.equal(navyBodyFat({ sex: 'male', heightCm: 0, waistCm: 85, neckCm: 38 }), null);
assert.equal(navyBodyFat({ sex: 'male', heightCm: 180, waistCm: NaN, neckCm: 38 }), null);
assert.equal(navyBodyFat({ sex: 'male', heightCm: 180, waistCm: 85, neckCm: 120 }), null, 'a neck of 120 cm is a typo');
assert.equal(navyBodyFat({ sex: 'male', heightCm: 180, waistCm: 200, neckCm: 25 }), null, 'a result above 60% is rejected');
assert.equal(navyBodyFat({ sex: 'female', heightCm: 165, waistCm: 75, neckCm: 32, hipsCm: 20 }), null);

// categories
assert.equal(categoryFor(5, 'male'), 'essential');
assert.equal(categoryFor(10, 'male'), 'athlete');
assert.equal(categoryFor(16, 'male'), 'fitness');
assert.equal(categoryFor(20, 'male'), 'average');
assert.equal(categoryFor(30, 'male'), 'above');
assert.equal(categoryFor(13, 'female'), 'essential');
assert.equal(categoryFor(23, 'female'), 'fitness');
assert.equal(categoryFor(33, 'female'), 'above');

console.log('Body-fat tests passed.');

// ---- inches, shoulders, saving more than once a day, what is missing
import { bodyFatMissing } from '../src/lib/bodyfat';
import { mergeMeasurement } from '../src/lib/tracker';
import { fromCm, parseHeight, parseLength, showLength, toCm } from '../src/lib/units';

near(toCm(32, 'in'), 81.28, 0.001);
near(fromCm(81.28, 'in'), 32, 0.001);
assert.equal(showLength(81.28, 'in'), '32');
assert.equal(showLength(81.5, 'cm'), '81.5');
assert.equal(parseLength('32,5', 'in', 10, 250), 82.55);
assert.equal(parseLength('32', 'in', 10, 250), 81.28);
assert.equal(parseLength('3', 'in', 10, 250), null, '3 inches is below 10 cm');
assert.equal(parseLength('abc', 'cm', 10, 250), null);
assert.equal(parseLength('300', 'cm', 10, 250), null);
assert.equal(parseHeight("5'8", 'in'), 172.7);
assert.equal(parseHeight('5 ft 10', 'cm'), 177.8);
assert.equal(parseHeight('68', 'in'), 172.7);
assert.equal(parseHeight('172', 'cm'), 172);
assert.equal(parseHeight('17', 'cm'), null);

// the same person in inches or centimetres gets the same estimate
const inch = navyBodyFat({ sex: 'male', heightCm: toCm(70, 'in'), waistCm: toCm(33.5, 'in'), neckCm: toCm(15, 'in') })!;
const cmv = navyBodyFat({ sex: 'male', heightCm: 177.8, waistCm: 85.09, neckCm: 38.1 })!;
assert.equal(inch.pct, cmv.pct);
// the formula agrees with the Navy's own inch version (86.010 log10(waist - neck) - 70.041 log10(height) + 36.76) to within a point
const navyInch = 86.01 * Math.log10(33.5 - 15) - 70.041 * Math.log10(70) + 36.76;
near(inch.pct, navyInch, 1, 'cm and inch formulas agree');
const navyInchF = 163.205 * Math.log10(30 + 38 - 13) - 97.684 * Math.log10(65) - 78.387;
const fe = navyBodyFat({ sex: 'female', heightCm: toCm(65, 'in'), waistCm: toCm(30, 'in'), neckCm: toCm(13, 'in'), hipsCm: toCm(38, 'in') })!;
near(fe.pct, navyInchF, 1, 'women: cm and inch formulas agree');

// what is missing
assert.deepEqual(bodyFatMissing({ sex: 'male', heightCm: 175 }), ['waist', 'neck']);
assert.deepEqual(bodyFatMissing({ sex: 'female', heightCm: 165, waistCm: 70, neckCm: 31 }), ['hips']);
assert.deepEqual(bodyFatMissing({ sex: 'male', heightCm: null, waistCm: 80, neckCm: 37 }), ['height']);
assert.deepEqual(bodyFatMissing({ sex: 'male', heightCm: 175, waistCm: 80, neckCm: 37 }), []);

// saving again on the same day adds to that day instead of replacing it
let list = mergeMeasurement([], { date: '2026-12-06', waist: 80 });
list = mergeMeasurement(list, { date: '2026-12-06', neck: 37, shoulders: 112 });
list = mergeMeasurement(list, { date: '2026-12-06', waist: 79.5 });
assert.equal(list.length, 1);
assert.deepEqual(list[0], { date: '2026-12-06', waist: 79.5, neck: 37, shoulders: 112 });
console.log('Body units and merge tests passed.');
