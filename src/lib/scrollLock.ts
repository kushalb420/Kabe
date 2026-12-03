import { createContext } from 'react';

/** Lets something being dragged stop the screen from scrolling under the finger. */
export const ScrollLock = createContext<(locked: boolean) => void>(() => {});
