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
 * patience -- zero, negative, NaN or infinity -- rather than building a signal
 * that aborts instantly and turns a healthy request into a false red.
 */

/**
 * Build the abort signal for a caller-stated timeout in milliseconds.
 *
 * Returns `undefined` for an unstated timeout so the default stays exactly the
 * behaviour this repository measured before: no signal, no bound. Throws on a
 * non-positive or non-finite value, which is the caller's configuration error
 * and must surface as one rather than silently becoming an instant abort.
 */
export function requestSignal(timeoutMs: number | undefined): AbortSignal | undefined {
  if (timeoutMs === undefined) return undefined;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error(`LLM timeout must be a positive finite number of milliseconds; got ${String(timeoutMs)}`);
  }
  return AbortSignal.timeout(timeoutMs);
}
