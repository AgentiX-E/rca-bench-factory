/**
 * Provider-agnostic patience for an LLM request.
 *
 * Every adapter states a completion ceiling (`max_tokens`) but, until this
 * module, none stated a bound on *waiting*: an endpoint that accepted the
 * connection and never answered held the step until the workflow's own ceiling.
 * Unlike a token ceiling, a wait ceiling cannot be chosen here -- no run in this
 * repository has ever measured a slow-but-valid completion, and a timeout short
 * enough to fire on a legitimate slow generation is a gate that fails the
 * harmless case. The number is therefore the caller's, stated once in the
 * provider-agnostic options shape and forwarded identically to every adapter.
 *
 * `requestSignal` is the single place that turns that stated number into an
 * `AbortSignal`, so the plan check and the wire cannot disagree about what a
 * timeout means (the shape of finding 684). It refuses a value that cannot be a
 * patience -- zero, negative, NaN, infinity, or more than a timer can hold --
 * rather than building a signal that aborts instantly and turns a healthy
 * request into a false red.
 */

import { MAX_TIMER_MS, timerRefusal } from '../util/time.js';

export { MAX_TIMER_MS };

/**
 * Why `timeoutMs` cannot be a patience, or `null` when it can.
 *
 * Delegates to the shared `timerRefusal`, so the rule has one home for LLM calls and
 * the ingest pullers. `requestSignal` throws
 * this sentence and the registry returns it from provider construction. A value
 * the wire would refuse must not be acceptable at construction -- otherwise a
 * configuration error is paid for as a transport failure on every sample of the
 * run (finding 697).
 */
export function patienceRefusal(timeoutMs: number): string | null {
  return timerRefusal('LLM', timeoutMs);
}

/**
 * Build the abort signal for a caller-stated timeout in milliseconds.
 *
 * Returns `undefined` for an unstated timeout so the default stays exactly the
 * behaviour this repository measured before: no signal, no bound. Throws on a
 * value that cannot be a patience, which is the caller's configuration error
 * and must surface as one rather than silently becoming an instant abort.
 */
export function requestSignal(timeoutMs: number | undefined): AbortSignal | undefined {
  if (timeoutMs === undefined) return undefined;
  const refusal = patienceRefusal(timeoutMs);
  if (refusal !== null) throw new Error(refusal);
  return AbortSignal.timeout(timeoutMs);
}
