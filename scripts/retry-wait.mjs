/**
 * Why a stated backoff cannot be waited out, or `null` when it can.
 *
 * ## The two settings this reads
 *
 * Both retry loops in `scripts/` pause by a number the operator may state:
 * `RCA_BENCH_INDEX_BACKOFF` (milliseconds, `read-remote-index.mjs`) and
 * `RCA_BENCH_FETCH_BACKOFF` (a multiplier of seconds, `fetch-official.mjs`).
 * Each loop multiplies it by a factor that grows with the attempt, and both
 * compute the delay with `Number(...)` and hand it straight to `setTimeout`.
 *
 * `setTimeout` does not refuse a delay it cannot wait for. `NaN`, a negative
 * number and `Infinity` all become about a millisecond, and a delay above
 * 2^31 - 1 ms is clamped to 1 ms with a `TimeoutOverflowWarning` -- the same
 * platform fact `packages/core/src/llm/timeout.ts` records for `AbortSignal`.
 * In every one of those cases the loop retries at once while its log says it
 * waited, against a host that has just answered 429 or refused the connection.
 * The setting that exists to be polite to that host is the one that stops being
 * read.
 *
 * ## The rule
 *
 * `waitRefusal(name, raw, worstFactor)` reads the setting once, for both loops.
 * `raw` is the value as written; `worstFactor` is the largest multiple the loop
 * applies to it before sleeping (the second attempt waits `worstFactor` times
 * the setting, the first waits less). The value must be a non-negative number
 * written as digits -- `0` is allowed, because the suite states it deliberately
 * to skip a wait, while `''` is not a number and is refused -- and the longest
 * delay it states must fit a timer. The refusal is a sentence naming the
 * setting, the bound and the value; the caller prints it and exits before any
 * request is made.
 */

/** The largest delay a JavaScript timer holds: 2^31 - 1 ms, about 24 days. */
export const MAX_TIMER_MS = 2 ** 31 - 1;

const DIGITS = /^[0-9]+(?:\.[0-9]+)?$/;

/**
 * The sentence refusing a stated backoff, or `null` when every wait it states
 * can be waited out.
 *
 * `worstFactor` is the largest multiple the caller's loop applies to the value;
 * the bound on the value is therefore `floor(MAX_TIMER_MS / worstFactor)`.
 */
export function waitRefusal(name, raw, worstFactor) {
  const text = String(raw).trim();
  if (!DIGITS.test(text)) {
    return `${name} must be a non-negative number, written as digits; got '${String(raw)}'`;
  }
  const value = Number(text);
  if (value * worstFactor > MAX_TIMER_MS) {
    const most = Math.floor(MAX_TIMER_MS / worstFactor);
    return (
      `${name} must be at most ${String(most)}: the longest wait it states is ` +
      `${String(worstFactor)} times it, and a timer holds no more than ${String(MAX_TIMER_MS)} ms; ` +
      `got '${String(raw)}'`
    );
  }
  return null;
}
