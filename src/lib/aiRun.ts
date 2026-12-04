// The orchestrator for AI requests: several models, the healthiest first, a second one started when the first is slow (the first
// usable answer wins), a time limit for each, and another round after a short pause. Pure (the network is passed in), tested in
// scripts/test-airun.ts.

export type AiResult = { status: number; json: any };

// ---------------------------------------------------------------- how each model has been doing (kept while the app is open)
export type ModelStats = { calls: number; ok: number; fail: number; limited: number; ms: number; coolUntil: number };

export function createHealth() {
  const stats = new Map<string, ModelStats>();
  const of = (m: string) => {
    let s = stats.get(m);
    if (!s) stats.set(m, (s = { calls: 0, ok: 0, fail: 0, limited: 0, ms: 0, coolUntil: 0 }));
    return s;
  };
  return {
    /** The given order, with models that failed a moment ago moved to the back. */
    order(models: string[], now: number): string[] {
      const wait = (m: string) => Math.max(0, (stats.get(m)?.coolUntil ?? 0) - now);
      return [...models].sort((a, b) => wait(a) - wait(b));
    },
    good(m: string, ms: number) {
      const s = of(m);
      s.calls++;
      s.ok++;
      s.ms = s.ms ? Math.round(s.ms * 0.7 + ms * 0.3) : ms;
      s.coolUntil = 0;
    },
    /** A rate limit rests the model for a minute, a missing model for an hour, anything else briefly. */
    bad(m: string, status: number, now: number, message = '') {
      const s = of(m);
      s.calls++;
      s.fail++;
      if (status === 429) s.limited++;
      s.coolUntil = now + (status === 429 ? (/per day|quota/i.test(message) ? 3600000 : 60000) : status === 404 ? 3600000 : 20000);
    },
    snapshot: (): Record<string, ModelStats> => Object.fromEntries([...stats].map(([k, v]) => [k, { ...v }])),
  };
}
export type Health = ReturnType<typeof createHealth>;
export const modelHealth = createHealth();

export type RunOptions = {
  /** a model that has not answered after this long is left */
  timeoutMs?: number;
  /** how many times to go through the list */
  rounds?: number;
  /** the pause between rounds */
  pauseMs?: number;
  /** no new attempt is started after this long in total */
  budgetMs?: number;
  /** ask the next model too when the current one has not answered after this long (0: one at a time) */
  hedgeMs?: number;
  /** the most requests out at the same time */
  parallel?: number;
  /** remembers failing models so they are asked last */
  health?: Health;
  wait?: (ms: number) => Promise<void>;
  now?: () => number;
};

/** The only thing a person is ever told when no answer could be got: nothing about servers, limits or providers. */
export const TRY_AGAIN = 'That did not go through. Please try again.';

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
 * (not signed in, the person's own daily allowance, a refused request) are thrown at once. At most `parallel` requests run together.
 */
export async function askModels<T>(
  models: string[],
  send: (model: string) => Promise<AiResult>,
  read: (json: any) => T,
  fail: (status: number, json: any) => Error,
  options: RunOptions = {},
): Promise<T> {
  const { timeoutMs = 30000, rounds = 3, pauseMs = 1500, budgetMs = 60000, hedgeMs = 0, parallel = 2, health, wait = (ms) => new Promise<void>((r) => setTimeout(r, ms)), now = Date.now } = options;
  const started = now();
  const gone = new Set<string>();

  const round = (queue: string[]) =>
    new Promise<{ value: T } | null>((resolve, reject) => {
      let next = 0;
      let running = 0;
      let done = false;
      let hedge: ReturnType<typeof setTimeout> | undefined;
      const finish = (end: () => void) => {
        done = true;
        clearTimeout(hedge);
        end();
      };
      const launch = () => {
        if (done) return;
        if (next >= queue.length || now() - started > budgetMs) {
          if (!running) finish(() => resolve(null));
          return;
        }
        const model = queue[next++];
        const at = now();
        running++;
        clearTimeout(hedge);
        if (hedgeMs > 0) hedge = setTimeout(() => running < parallel && launch(), hedgeMs);
        withTimeout(send(model), timeoutMs).then(
          ({ status, json }) => {
            running--;
            if (done) return;
            if (status === 200) {
              try {
                const value = read(json);
                health?.good(model, now() - at);
                return finish(() => resolve({ value }));
              } catch {
                health?.bad(model, 200, now());
                return launch();
              }
            }
            const message = messageOf(json);
            const missing = status === 404 || (status === 400 && /model/i.test(message));
            if ((status === 429 && /allowance/i.test(message)) || !(missing || status === 429 || status >= 500)) return finish(() => reject(fail(status, json)));
            health?.bad(model, missing ? 404 : status, now(), message);
            if (missing) gone.add(model);
            launch();
          },
          (e) => {
            running--;
            if (done) return;
            // no connection: if another request is still out, let it answer
            if (!running) finish(() => reject(e));
          },
        );
      };
      launch();
    });

  for (let i = 0; i < rounds; i++) {
    if (i > 0) await wait(pauseMs);
    const left = models.filter((m) => !gone.has(m));
    const answer = await round(health ? health.order(left, now()) : left);
    if (answer) return answer.value;
    if (gone.size === models.length || now() - started > budgetMs) break;
  }
  throw new Error(TRY_AGAIN);
}

/** True for problems that pass by themselves (no answer in time, no connection): worth keeping the photo and trying again. */
export const isPassing = (message: string): boolean => /did not go through|took too long|network request failed|failed to fetch|fetch failed|unable to resolve|unknownhost|timed? ?out/i.test(message);
