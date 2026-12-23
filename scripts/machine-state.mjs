/**
 * The machine a measured step ran on, as one line the recorder can parse.
 *
 * A reading records how long a step took and nothing about the box it took it on. The
 * sites battery's 600 s and 900 s readings are 146 identical sites apart, and a file
 * that cannot say what the machine was doing can only attribute the difference to the
 * tree. The counters that would say it -- `/proc/loadavg`, the cgroup's CPU throttling --
 * are on the runner already; what was missing is a step that prints them beside its own
 * output, so the recorder can attach the box's state to the reading (O-141).
 *
 * ## One line, every field, `unknown` where a file is absent
 *
 * The fields are fixed and the order is fixed, so the line is diffable between two
 * runs. A field whose file does not exist prints `unknown` rather than being dropped or
 * read as zero: a missing counter is *not measured*, and a zero would read as a quiet
 * machine. The parser returns `null` for an `unknown` field for the same reason, so a
 * reader can tell "the box was idle" from "the box did not say".
 *
 * ## Why it is a module and not a gate
 *
 * It has no verdict: the gate that prints it does, and the recorder that parses it
 * writes a reading rather than failing. The two share the format through this module so
 * the printer and the parser cannot disagree about a spelling.
 */

import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';

/** The prefix a log reader looks for; the rest of the line is `key=value` fields. */
export const MACHINE_PREFIX = 'RCA-MACHINE ';

/**
 * The fields in the order they are printed, and the order the parser returns.
 *
 * `cpuQuota` and `cpuPeriod` are the cgroup's `cpu.max` pair (the container's CPU
 * allowance); the three `nr*`/`throttledUsec` fields are `cpu.stat`'s throttling
 * counters -- how often the cgroup was held back and for how long, which is the one
 * thing a wall clock cannot separate from the program's own work.
 */
export const MACHINE_FIELDS = [
  'cpus',
  'load1',
  'load5',
  'load15',
  'memTotalKb',
  'memAvailableKb',
  'cpuQuota',
  'cpuPeriod',
  'nrPeriods',
  'nrThrottled',
  'throttledUsec',
];

const UNKNOWN = 'unknown';

/** A file's text, or `null` when this machine does not have it. */
function readText(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

/** The number under a `key value` line of a procfs-style table, or `null`. */
function statValue(text, key) {
  if (text === null) return null;
  const match = new RegExp(`^${key}\\s+(\\S+)`, 'm').exec(text);
  return match === null ? null : match[1];
}

/** The value after a `Key:   N kB` line of `/proc/meminfo`, or `null`. */
function memValue(text, key) {
  if (text === null) return null;
  const match = new RegExp(`^${key}:\\s+(\\d+)`, 'm').exec(text);
  return match === null ? null : match[1];
}

/**
 * The line a measured step prints, from the files it is given (or this box's).
 *
 * `read` is the file reader so a test can hand it a table instead of the host's own
 * counters; `cpuCount` is passed for the same reason. The defaults are this box.
 */
export function machineLine(read = readText, cpuCount = cpus().length) {
  const load = (read('/proc/loadavg') ?? '').split(/\s+/);
  const meminfo = read('/proc/meminfo');
  const cpuMax = read('/sys/fs/cgroup/cpu.max') ?? '';
  const cpuStat = read('/sys/fs/cgroup/cpu.stat');
  const [quota, period] = cpuMax.trim().split(/\s+/);
  const ordered = {
    cpus: String(cpuCount),
    load1: load[0] === undefined || load[0] === '' ? UNKNOWN : load[0],
    load5: load[1] === undefined ? UNKNOWN : load[1],
    load15: load[2] === undefined ? UNKNOWN : load[2],
    memTotalKb: memValue(meminfo, 'MemTotal') ?? UNKNOWN,
    memAvailableKb: memValue(meminfo, 'MemAvailable') ?? UNKNOWN,
    cpuQuota: quota === undefined || quota === '' ? UNKNOWN : quota,
    cpuPeriod: period === undefined || period === '' ? UNKNOWN : period,
    nrPeriods: statValue(cpuStat, 'nr_periods') ?? UNKNOWN,
    nrThrottled: statValue(cpuStat, 'nr_throttled') ?? UNKNOWN,
    throttledUsec: statValue(cpuStat, 'throttled_usec') ?? UNKNOWN,
  };
  return `${MACHINE_PREFIX}${MACHINE_FIELDS.map((field) => `${field}=${ordered[field]}`).join(' ')}`;
}

/**
 * The fields of a machine line found anywhere in a log's text, or `null` when the
 * text carries none.
 *
 * GitHub's log lines arrive with a timestamp prefix, so the line is located by its
 * marker rather than anchored to the start of a line. A field that printed `unknown`
 * -- or that the line does not name at all -- becomes `null`, because the recorder
 * stores "not measured" as `null` and a zero would be a claim the machine was idle.
 */
export function parseMachineLine(text) {
  if (typeof text !== 'string') return null;
  const at = text.indexOf(MACHINE_PREFIX);
  if (at === -1) return null;
  const rest = text.slice(at + MACHINE_PREFIX.length).split('\n')[0];
  const found = new Map();
  for (const token of rest.trim().split(/\s+/)) {
    const eq = token.indexOf('=');
    if (eq <= 0) continue;
    found.set(token.slice(0, eq), token.slice(eq + 1));
  }
  if (found.size === 0) return null;
  const parsed = {};
  for (const field of MACHINE_FIELDS) {
    const raw = found.get(field);
    if (raw === undefined || raw === UNKNOWN || raw === '') {
      parsed[field] = null;
      continue;
    }
    const value = Number(raw);
    parsed[field] = Number.isFinite(value) ? value : null;
  }
  return parsed;
}
