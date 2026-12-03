import assert from 'node:assert/strict';
import { EXERCISES } from '../src/data/exercises';
import { Workout, est1RM, fmtDuration, lastSets, records, suggestNext, workoutVolume } from '../src/lib/workout';
import { dropIndex, move, shiftFor } from '../src/lib/reorder';
import { changeSinceFirst, splitProgress } from '../src/lib/splitProgress';

assert.equal(new Set(EXERCISES.map((x) => x.id)).size, EXERCISES.length, 'duplicate exercise ids');

assert.equal(est1RM(100, 1), 100);
assert.ok(Math.abs(est1RM(100, 10) - 133.33) < 0.01);
assert.equal(est1RM(0, 10), 0);

const set = (weight: number, reps: number, done = true) => ({ id: `${weight}-${reps}`, weight, reps, done });
const w = (date: string, sets: ReturnType<typeof set>[]): Workout => ({
  id: date,
  name: 'T',
  date,
  startedAt: 0,
  durationSec: 600,
  exercises: [{ exerciseId: 'bench-press', name: 'Bench', sets }],
});

const newer = w('2026-02-02', [set(60, 12), set(60, 12), set(60, 12), set(80, 5, false)]);
const older = w('2026-01-01', [set(50, 10)]);

// unfinished sets are ignored
assert.equal(workoutVolume(newer), 60 * 12 * 3);
assert.equal(lastSets('bench-press', [newer, older]).length, 3);
assert.equal(lastSets('squat', [newer, older]).length, 0);

// progression rule
assert.deepEqual(suggestNext(lastSets('bench-press', [newer])), {
  weight: 62.5,
  reps: 8,
  reason: 'You hit 12 reps on every set — add 2.5 kg.',
  why: { key: 'addWeight', reps: 12, step: 2.5 },
});
const s2 = suggestNext([set(60, 10), set(60, 9)])!;
assert.equal(s2.weight, 60);
assert.equal(s2.reps, 10);
assert.equal(suggestNext([]), null);

// records ignore undone sets and >12 reps
const rec = records([newer, older]);
assert.equal(rec.length, 1);
assert.equal(rec[0].weight, 60);

assert.equal(fmtDuration(65), '1:05');
// progress inside one split: only its own sessions, heaviest set of each, change since the first
const split = { id: 'r1', name: 'Push', exercises: [{ exerciseId: 'bench-press', name: 'Bench' }, { exerciseId: 'dip', name: 'Dip' }] };
const session = (startedAt: number, extra: Partial<Workout>, sets: ReturnType<typeof set>[]): Workout => ({ ...w(`2026-01-0${startedAt}`, sets), startedAt, ...extra });
const prog = splitProgress(split, [
  session(3, { routineId: 'r1', name: 'Renamed' }, [set(45, 8), set(45, 9), set(40, 12)]),
  session(2, { routineId: 'other', name: 'Push' }, [set(100, 1)]),
  session(1, { name: 'Push' }, [set(40, 10), set(50, 5, false)]), // saved before splits were remembered
]);
assert.equal(prog.sessions, 2);
assert.deepEqual(prog.exercises.map((e) => e.points.length), [2, 0]);
assert.deepEqual(changeSinceFirst(prog.exercises[0].points), { weight: 5, reps: -1, direction: 'up' });
assert.equal(changeSinceFirst(prog.exercises[0].points.slice(0, 1)), null);

// dragging rows into another order
assert.deepEqual(move(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
assert.deepEqual(move(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
assert.equal(dropIndex(0, 74, 50, 3), 1);
assert.equal(dropIndex(1, -500, 50, 3), 0);
assert.equal(dropIndex(1, 500, 50, 3), 2);
assert.deepEqual([0, 1, 2].map((i) => shiftFor(i, 0, 2, 50)), [0, -50, -50]);
assert.deepEqual([0, 1, 2].map((i) => shiftFor(i, 2, 0, 50)), [50, 50, 0]);

console.log(`Workout tests passed (${EXERCISES.length} exercises).`);
