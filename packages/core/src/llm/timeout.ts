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

/**
 * The largest delay a JavaScript timer holds: 2^31 - 1 ms, about 24 days.
 *
 * `AbortSignal.timeout` is a timer underneath, and Node does not refuse a
 * larger value: it prints `TimeoutOverflowWarning: ... does not fit into a
 * 32-bit signed integer. Timeout duration was set to 1.` and the signal fires
 * within the millisecond. A stated patience of 3 000 000 000 ms would therefore
 * abort every request at once -- the false red this module refuses to build --
 * so the bound is checked here rather than left to a warning on stderr.
 */
export const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * Why `timeoutMs` cannot be a patience, or `null` when it can.
 *
 * One reader of the rule for both callers that need it: `requestSignal` throws
 * this sentence and the registry returns it from provider construction. A value
 * the wire would refuse must not be acceptable at construction -- otherwise a
 * configuration error is paid for as a transport failure on every sample of the
 * run (finding 697).
 */
export function patienceRefusal(timeoutMs: number): string | null {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return `LLM timeout must be a positive finite number of milliseconds; got ${String(timeoutMs)}`;
  }
  if (timeoutMs > MAX_TIMER_MS) {
    return `LLM timeout must fit a timer: at most ${MAX_TIMER_MS} ms; got ${String(timeoutMs)}`;
  }
  return null;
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
