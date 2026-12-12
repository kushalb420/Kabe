// How the website is laid out on a computer screen: the app keeps phone proportions in a centred frame, with the tabs as a
// menu down its left side. Phones, tablets and the installed app are untouched. Pure, tested in scripts/test-desktop.ts.

/** A browser window at least this wide is treated as a computer screen. */
export const DESKTOP_FROM = 900;
/** The side menu. */
export const RAIL = 210;
/** The page itself: a large phone's proportions. */
export const COLUMN = 560;
export const FRAME = RAIL + COLUMN;

export type Layout = {
  desktop: boolean;
  /** the width of the app itself */
  frame: number;
  /** the width a page has for its contents (charts are drawn to this) */
  content: number;
};

export function layoutFor(windowWidth: number, web: boolean): Layout {
  const desktop = web && windowWidth >= DESKTOP_FROM;
  return desktop ? { desktop, frame: FRAME, content: COLUMN } : { desktop, frame: windowWidth, content: windowWidth };
}
