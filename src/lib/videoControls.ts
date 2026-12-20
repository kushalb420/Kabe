/**
 * The arithmetic behind the demo video's controls, kept apart from the screen so it can be tested.
 * The functions marked 'worklet' are called from gesture callbacks, which run on the UI thread.
 */

/** How far down (in points) the screen must be dragged to close when the finger is lifted slowly. */
export const DISMISS_DISTANCE = 120;
/** A quicker downward flick (points per second) closes it even after a short drag. */
export const DISMISS_VELOCITY = 900;
/** A flick must still travel this far, so a jittery touch does not close the screen. */
export const FLICK_MIN_DISTANCE = 30;
/** How far a screen reader's "increase" or "decrease" moves through the video. */
export const SEEK_STEP_SECONDS = 5;

/** A position along the bar (points from its left edge) as a fraction between 0 and 1. */
export function toRatio(x: number, width: number): number {
  'worklet';
  if (!(width > 0)) return 0; // not measured yet
  return Math.min(1, Math.max(0, x / width));
}

/** Should letting go here close the screen? */
export function shouldDismiss(translationY: number, velocityY: number): boolean {
  'worklet';
  return translationY > DISMISS_DISTANCE || (translationY > FLICK_MIN_DISTANCE && velocityY > DISMISS_VELOCITY);
}

/** 0, 33.02 → "0:00", "0:33". Anything that is not a positive number (a video still loading) reads "0:00". */
export function formatTime(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
