// Dragging a row in a list of equally tall rows. Pure, tested in scripts/test-workout.ts.

/** The list with the item at `from` moved to `to`. */
export const move = <T>(list: T[], from: number, to: number): T[] => {
  if (from === to || from < 0 || from >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** Where a row picked up at `from` would land after being dragged `dy` points. */
export const dropIndex = (from: number, dy: number, rowHeight: number, count: number) =>
  Math.max(0, Math.min(count - 1, from + Math.round(dy / rowHeight)));

/** How far row `i` steps aside while the row at `from` hovers over `to`. */
export const shiftFor = (i: number, from: number, to: number, rowHeight: number) =>
  from < i && i <= to ? -rowHeight : to <= i && i < from ? rowHeight : 0;
