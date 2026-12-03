// How each exercise of one split has changed from session to session. Pure, tested in scripts/test-workout.ts.
import type { SetLog, Workout } from './workout';

/** One session of one exercise: its heaviest set (most reps at that weight) and every set done. */
export type ProgressPoint = { workoutId: string; date: string; weight: number; reps: number; sets: SetLog[] };
export type ExerciseProgress = { exerciseId: string; name: string; points: ProgressPoint[] }; // oldest first

type SplitLike = { id: string; name: string; exercises: { exerciseId: string; name: string }[] };

/** The finished workouts started from this split, oldest first. Workouts saved before splits were remembered match by name. */
export const splitSessions = (split: SplitLike, workouts: Workout[]) =>
  workouts.filter((w) => (w.routineId ? w.routineId === split.id : w.name === split.name)).sort((a, b) => a.startedAt - b.startedAt);

export function splitProgress(split: SplitLike, workouts: Workout[]): { sessions: number; exercises: ExerciseProgress[] } {
  const sessions = splitSessions(split, workouts);
  const byId = new Map<string, ExerciseProgress>(split.exercises.map((e) => [e.exerciseId, { exerciseId: e.exerciseId, name: e.name, points: [] }]));
  for (const w of sessions) {
    const done = new Map<string, { name: string; sets: SetLog[] }>(); // the same exercise twice in a workout counts as one
    for (const ex of w.exercises) {
      const sets = ex.sets.filter((s) => s.done && s.reps > 0);
      if (sets.length) done.set(ex.exerciseId, { name: ex.name, sets: [...(done.get(ex.exerciseId)?.sets ?? []), ...sets] });
    }
    for (const [exerciseId, { name, sets }] of done) {
      const top = sets.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a));
      const entry = byId.get(exerciseId) ?? { exerciseId, name, points: [] };
      entry.points.push({ workoutId: w.id, date: w.date, weight: top.weight, reps: top.reps, sets });
      byId.set(exerciseId, entry);
    }
  }
  return { sessions: sessions.length, exercises: [...byId.values()] };
}

/** Latest session compared with the first one; null until there are two. */
export function changeSinceFirst(points: ProgressPoint[]): { weight: number; reps: number; direction: 'up' | 'down' | 'same' } | null {
  if (points.length < 2) return null;
  const a = points[0];
  const b = points[points.length - 1];
  const weight = Math.round((b.weight - a.weight) * 100) / 100;
  const reps = b.reps - a.reps;
  const lead = weight || reps;
  return { weight, reps, direction: lead > 0 ? 'up' : lead < 0 ? 'down' : 'same' };
}
