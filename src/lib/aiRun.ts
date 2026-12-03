// Asking the free AI so that it works even when it is busy: several models in turn, a time limit for each, and another round
// after a short pause. Pure (the network is passed in), tested in scripts/test-airun.ts.

export type AiResult = { status: number; json: any };

export type RunOptions = {
  /** a model that has not answered after this long is left */
  timeoutMs?: number;
  /** how many times to go through the list */
  rounds?: number;
  /** the pause between rounds */
  pauseMs?: number;
  /** no new attempt is started after this long in total */
  budgetMs?: number;
  wait?: (ms: number) => Promise<void>;
  now?: () => number;
};

export const BUSY_MESSAGE = 'The free AI is very busy right now. Kabe tried several times. Wait a minute and tap the button again.';

/** `call`, but answered with a "too slow" result after `ms`, so another model can be tried. */
export function withTimeout(call: Promise<AiResult>, ms: number): Promise<AiResult> {
  if (!(ms > 0)) return call;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<AiResult>((resolve) => {
    timer = setTimeout(() => resolve({ status: 503, json: { error: { message: 'The AI took too long to answer.' } } }), ms);
  });
  return Promise.race([call, slow]).finally(() => clearTimeout(timer));
}

const messageOf = (json: any): string => (json?.error?.message ? String(json.error.message) : '');

/**
 * The first usable answer from any of `models`. A busy, slow or rate-limited model is skipped (and tried again in the next round);
 * a model that does not exist is dropped; an answer that cannot be read counts as a miss. Problems that another model cannot fix
 * (not signed in, the person's own daily allowance, a refused request) are thrown at once.
 */
export async function askModels<T>(
  models: string[],
  send: (model: string) => Promise<AiResult>,
  read: (json: any) => T,
  fail: (status: number, json: any) => Error,
  options: RunOptions = {},
): Promise<T> {
  const { timeoutMs = 30000, rounds = 3, pauseMs = 2500, budgetMs = 80000, wait = (ms) => new Promise<void>((r) => setTimeout(r, ms)), now = Date.now } = options;
  const started = now();
  const gone = new Set<string>();
  let lastError: Error | null = null;
  let busy = false;
  for (let round = 0; round < rounds; round++) {
    if (round > 0) await wait(pauseMs);
    for (const model of models) {
      if (gone.has(model)) continue;
      if (now() - started > budgetMs) break;
      const { status, json } = await withTimeout(send(model), timeoutMs);
      if (status === 200) {
        try {
          return read(json);
        } catch (e) {
          lastError = e instanceof Error ? e : new Error('The AI answer could not be read.');
          busy = false;
          continue;
        }
      }
      const message = messageOf(json);
      if (status === 429 && /allowance/i.test(message)) throw fail(status, json);
      if (status === 404 || (status === 400 && /model/i.test(message))) {
        gone.add(model);
        lastError = fail(status, json);
        continue;
      }
      if (status === 429 || status >= 500) {
        lastError = fail(status, json);
        busy = true;
        continue;
      }
      throw fail(status, json);
    }
    if (gone.size === models.length || now() - started > budgetMs) break;
  }
  if (busy) throw new Error(BUSY_MESSAGE);
  throw lastError ?? new Error('No free AI model was available.');
}

/** True for problems that pass by themselves (the AI busy or slow, no connection): worth keeping the photo and trying again. */
export const isPassing = (message: string): boolean => /very busy|took too long|having trouble|high demand|free ai limit|network request failed|failed to fetch|fetch failed|unable to resolve|unknownhost|timed? ?out/i.test(message);
