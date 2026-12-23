/**
 * Edge trimming by an explicit set of characters.
 *
 * Every caller here removes a character that may repeat at one edge of a
 * caller-supplied string -- trailing slashes of a base URL, leading or trailing
 * hyphens of a generated token, NUL padding of a tar header field. Written as
 * `replace(/\/+$/, '')` or `replace(/^-+|-+$/g, '')` the scan is quadratic on a
 * string that is one long run of the character and does not end in it: the
 * engine tries every starting position of the run (CodeQL `js/polynomial-redos`).
 * A single pass from the edge is linear and states the intent directly.
 */

/** Remove every leading and trailing character contained in `chars`. */
export function trimEdges(value: string, chars: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && chars.includes(value[start] as string)) start += 1;
  while (end > start && chars.includes(value[end - 1] as string)) end -= 1;
  return value.slice(start, end);
}

/** Remove every trailing character contained in `chars`. */
export function trimEndChars(value: string, chars: string): string {
  let end = value.length;
  while (end > 0 && chars.includes(value[end - 1] as string)) end -= 1;
  return value.slice(0, end);
}

/** Remove every leading character contained in `chars`. */
export function trimStartChars(value: string, chars: string): string {
  let start = 0;
  while (start < value.length && chars.includes(value[start] as string)) start += 1;
  return value.slice(start);
}
