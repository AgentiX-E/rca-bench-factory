/**
 * Why a flag that states a count cannot be read as one, or `null` when it can.
 *
 * ## The flags this reads
 *
 * `scripts/check-official.mjs --heap-budget` states the megabytes of heap a run
 * was given; `scripts/verify-reader-against-backend.mjs --timeout` and
 * `--gone-timeout` state milliseconds. Each read its flag with `Number(...)` and
 * trusted the result. `Number('abc')` is `NaN`, so `--heap-budget abc` fell back
 * to the runner's own heap limit and the log did not say the budget had been
 * ignored; `--heap-budget 0` did the same through `||`, while `-5` and `Infinity`
 * were accepted and made the refusal share negative or zero, so it never fired.
 * A `NaN` timeout made `Date.now() + budget` a `NaN` deadline, so every wait
 * loop ended at once and the gate reported that nothing answered within `NaN`
 * ms; a positive `Infinity` made the same loop a hang.
 *
 * ## The rule
 *
 * A count is written as digits and is a safe integer of at least one. Digits
 * only: `1e3`, `1.5`, `0x10`, `+5`, `-5`, the empty string and `Infinity` are
 * all refused by name, never silently read as a different number. `0` is not a
 * count of megabytes or milliseconds this gate can act on -- a zero-byte budget
 * refuses every case and a zero deadline expires before the first question --
 * so it is refused too.
 */

const DIGITS = /^[0-9]+$/;

/**
 * The sentence refusing a stated count, or `null` when the value can be read.
 *
 * `unit` is the noun the flag counts (`megabytes`, `milliseconds`), so the
 * refusal says what the number was supposed to be rather than "a number".
 */
export function countRefusal(flag, raw, unit) {
  const text = String(raw);
  const value = DIGITS.test(text) ? Number(text) : NaN;
  if (!Number.isSafeInteger(value) || value < 1) {
    return `${flag} must be a positive whole number of ${unit}, written as digits; got '${text}'`;
  }
  return null;
}
