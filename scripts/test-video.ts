import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { DISMISS_DISTANCE, DISMISS_VELOCITY, FLICK_MIN_DISTANCE, formatTime, shouldDismiss, toRatio } from '../src/lib/videoControls';

// ---- seek bar position ----
assert.equal(toRatio(0, 200), 0);
assert.equal(toRatio(50, 200), 0.25);
assert.equal(toRatio(200, 200), 1);
assert.equal(toRatio(-40, 200), 0, 'dragged off the left end');
assert.equal(toRatio(900, 200), 1, 'dragged off the right end');
assert.equal(toRatio(10, 0), 0, 'a bar that is not measured yet');

// ---- swipe to close ----
assert.equal(shouldDismiss(DISMISS_DISTANCE + 1, 0), true, 'a long slow drag closes');
assert.equal(shouldDismiss(DISMISS_DISTANCE - 1, 0), false, 'a short slow drag springs back');
assert.equal(shouldDismiss(FLICK_MIN_DISTANCE + 1, DISMISS_VELOCITY + 1), true, 'a flick closes');
assert.equal(shouldDismiss(FLICK_MIN_DISTANCE - 1, DISMISS_VELOCITY + 1), false, 'a twitch does not');
assert.equal(shouldDismiss(0, -2000), false, 'an upward flick does not');

// ---- time label ----
assert.equal(formatTime(0), '0:00');
assert.equal(formatTime(9.9), '0:09');
assert.equal(formatTime(33.02), '0:33');
assert.equal(formatTime(75), '1:15');
assert.equal(formatTime(NaN), '0:00', 'duration before the video has loaded');
assert.equal(formatTime(-1), '0:00');

// ---- the bundled video is there and its licence is written down ----
assert.ok(statSync('assets/video/big-buck-bunny-trailer.mp4').size > 1_000_000);
const credits = readFileSync('assets/video/CREDITS.md', 'utf8');
for (const needed of ['big-buck-bunny-trailer.mp4', 'https://download.blender.org/peach/trailer/trailer_iphone.m4v', 'https://creativecommons.org/licenses/by/3.0/', 'Blender Foundation']) assert.ok(credits.includes(needed), `assets/video/CREDITS.md must mention ${needed}`);

console.log('Video tests passed.');
