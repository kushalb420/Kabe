// "The phone could not reach the internet" in plain words, instead of a technical message (pure, tested in
// scripts/test-neterror.ts).
import { TRY_AGAIN } from './aiRun';

const NETWORK = /unknownhost|unable to resolve host|no address associated|network request failed|failed to fetch|fetch failed|networkerror|enotfound|econnrefused|econnreset|etimedout|timed? ?out|socketexception|connection (refused|reset|closed)|load failed/i;

export const isNetworkError = (message: string): boolean => NETWORK.test(message);

/** The message to show: `offline` for connection problems, `again` for an answer that never came, otherwise the message itself. */
export const explain = (message: string, offline: string, again = message): string =>
  isNetworkError(message) ? offline : message === TRY_AGAIN ? again : message;
