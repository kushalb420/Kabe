import assert from 'node:assert/strict';
import { COLUMN, DESKTOP_FROM, FRAME, RAIL, layoutFor } from '../src/lib/desktop';

assert.deepEqual(layoutFor(390, true), { desktop: false, frame: 390, content: 390 }, 'a phone browser is unchanged');
assert.deepEqual(layoutFor(1366, false), { desktop: false, frame: 1366, content: 1366 }, 'the installed app is unchanged');
assert.deepEqual(layoutFor(1366, true), { desktop: true, frame: FRAME, content: COLUMN });
assert.equal(layoutFor(DESKTOP_FROM - 1, true).desktop, false);
assert.ok(FRAME < DESKTOP_FROM && RAIL + COLUMN === FRAME, 'the frame always fits the screens it is used on');
console.log('Desktop layout tests passed.');
