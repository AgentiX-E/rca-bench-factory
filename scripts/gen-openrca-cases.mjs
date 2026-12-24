#!/usr/bin/env node
/**
 * Generate the OpenRCA 1.0 case descriptors for the official-data round trip.
 *
 * The round trip needs a `--cases` file for `ingest`: one descriptor per case,
 * naming the root-cause component, the fault, the injection instant, the task
 * text and the observation window. An OpenRCA slice ships none of that in one
 * place: the telemetry is under `<System>/telemetry/<date>/`, the task text and
 * the answer key are the two label tables the upstream dataset keeps beside the
 * telemetry (`query.csv`, `record.csv`), and a slice is a *date* subset of a
 * system whose labels cover every date.
 *
 * So the derivation is a join, and the join is the thing this script can get
 * wrong quietly. The two label tables carry one row per case in the same order
 * and no shared key -- neither file has a case id -- so a row inserted into one
 * and not the other would pair every case after it with its neighbour's answer
 * while every field still looked well-formed. Two facts are checkable from the
 * text alone and both are checked here before a descriptor is written:
 *
 *   - the task text names the half-hour window the answer key's instant falls
 *     in (`openRcaTimePeriod`), so a misaligned pair is a window that disagrees
 *     with the record's own clock;
 *   - the task text names the record's day and year (`D, YYYY`), so a row that
 *     slipped by a day is refused as well as one that slipped by an hour.
 *
 * Both hold for all 51 rows of the Telecom labels; a row that fails either is
 * refused and named rather than written with a guessed pairing.
 *
 * ## What is not derived
 *
 * The telemetry is not read. A case's window is the task's own time range --
 * the half-hour the record's instant falls in -- and the round trip slices the
 * tables by that window. Reading the tables here to decide the window would be
 * a second reader of the same corpus, and the first time the two disagreed the
 * descriptor would be describing telemetry it had not been given.
 *
 *   node scripts/gen-openrca-cases.mjs --slice /tmp/slice --labels /tmp/labels --out /tmp/openrca-cases.json
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { OPENRCA_TASK_INDEXES, parseCsvObjects } from '../packages/core/dist/index.js';
// `openRcaTimePeriod` is the exporter's own half-hour rendering, and it is
// deliberately not on the package surface: the surface is the API a consumer of
// the factory calls, and this is a script reading upstream's labels. Importing
// it rather than restating it is what keeps the window a descriptor carries and
// the window the exporter writes to `occurrence_window` one rule (finding 751's
// discipline, applied to the label side).
import { openRcaTimePeriod } from '../packages/core/dist/export/openrca.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (value === undefined || value.startsWith('--')) fail(`${flag} requires a value`);
  return value;
}

/** The offset every OpenRCA 1.0 timestamp is recorded in, in minutes. */
const OPENRCA_OFFSET_MINUTES = 8 * 60;

const WALL_CLOCK = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

/**
 * Read one UTC+8 wall clock as the two facts a descriptor needs.
 *
 * The record table spells the instant in UTC+8 with no offset, and the IR keeps
 * canonical UTC. Converting here rather than letting the ingest assume an
 * offset is what makes the descriptor self-describing: a timestamp without `Z`
 * or an offset is quarantined by the ingest, and the quarantine would name every
 * row of the window as the defect.
 */
function readWallClock(text) {
  const parts = WALL_CLOCK.exec(text.trim());
  if (parts === null) return undefined;
  const ms = Date.UTC(
    Number(parts[1]),
    Number(parts[2]) - 1,
    Number(parts[3]),
    Number(parts[4]),
    Number(parts[5]),
    Number(parts[6]),
  ) - OPENRCA_OFFSET_MINUTES * 60_000;
  return {
    date: `${parts[1]}_${parts[2]}_${parts[3]}`,
    clock: `${parts[4]}${parts[5]}`,
    dayYear: `${Number(parts[3])}, ${parts[1]}`,
    isoUtc: new Date(ms).toISOString(),
  };
}

/** Every clock reading `HH:MM` in a task text, in the order it writes them. */
function clockTimes(text) {
  return [...text.matchAll(/\b(\d{2}:\d{2})\b/g)].map((m) => m[1]);
}

function sha256Of(text) {
  return createHash('sha256').update(text).digest('hex');
}

/** A label row with every cell blank is a trailing newline, not a case. */
function isBlankRow(row) {
  return Object.values(row).every((cell) => cell.trim() === '');
}

const sliceArg = argValue('--slice');
if (sliceArg === undefined) fail('--slice is required: point it at an extracted slice (scripts/fetch-official.mjs --asset <id>)');
const labelsArg = argValue('--labels');
if (labelsArg === undefined) fail('--labels is required: point it at a directory holding query.csv and record.csv');
const outArg = argValue('--out');
if (outArg === undefined) fail('--out is required: the descriptor file to write');

const sliceDir = resolve(sliceArg);
const labelsDir = resolve(labelsArg);
const outPath = resolve(outArg);

if (!existsSync(sliceDir) || !statSync(sliceDir).isDirectory()) {
  fail(`--slice '${sliceDir}' does not exist or is not a directory`);
}
if (!existsSync(labelsDir) || !statSync(labelsDir).isDirectory()) {
  fail(`--labels '${labelsDir}' does not exist or is not a directory`);
}

const queryPath = join(labelsDir, 'query.csv');
const recordPath = join(labelsDir, 'record.csv');
for (const path of [queryPath, recordPath]) {
  if (!existsSync(path)) fail(`label table '${path}' does not exist`);
}

/**
 * The one telemetry root the slice holds, as a path relative to the slice root.
 *
 * A slice is one system's dates, so the slice root holds exactly one directory
 * with a `telemetry` child. Two would mean the caller passed a tree that is not
 * a slice, and choosing one silently would derive descriptors for a system whose
 * labels may be the other's.
 *
 * The depth is one or two: Telecom and Bank write `<System>/telemetry`, while
 * Market splits its two clusters one level down as `<System>/<cluster>/telemetry`
 * (the shard layout of finding 751 keeps upstream's path, `Market/cloudbed-1/...`;
finding 759).
 * The system is always the first component, and the cluster stays in the case id
 * so two clusters that fault in the same minute cannot share one id.
 */
function telemetryRoots(root) {
  const found = [];
  for (const first of readdirSync(root, { withFileTypes: true })) {
    if (!first.isDirectory()) continue;
    const direct = join(root, first.name, 'telemetry');
    if (existsSync(direct) && statSync(direct).isDirectory()) {
      found.push(first.name);
      continue;
    }
    for (const second of readdirSync(join(root, first.name), { withFileTypes: true })) {
      if (!second.isDirectory()) continue;
      const nested = join(root, first.name, second.name, 'telemetry');
      if (existsSync(nested) && statSync(nested).isDirectory()) {
        found.push(`${first.name}/${second.name}`);
      }
    }
  }
  return found.sort();
}

const roots = telemetryRoots(sliceDir);
if (roots.length !== 1) {
  fail(
    `--slice '${sliceDir}' holds ${roots.length} telemetry root(s)` +
      (roots.length === 0 ? '' : ` (${roots.join(', ')})`) +
      '. A slice is one system under one cluster; pass the directory the archive extracted to.',
  );
}
const telemetryRoot = roots[0];
const system = telemetryRoot.split('/')[0];
const slug = telemetryRoot.split('/').join('-').toLowerCase();

const telemetryDir = join(sliceDir, telemetryRoot, 'telemetry');
const sliceDates = new Set(
  readdirSync(telemetryDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name),
);
if (sliceDates.size === 0) fail(`'${telemetryDir}' holds no date directory, so the slice has no cases to describe`);

const queryText = readFileSync(queryPath, 'utf8');
const recordText = readFileSync(recordPath, 'utf8');
const queryRows = parseCsvObjects(queryText);
const recordRows = parseCsvObjects(recordText);
const queryBlank = queryRows.filter(isBlankRow).length;
const recordBlank = recordRows.filter(isBlankRow).length;
const queries = queryRows.filter((row) => !isBlankRow(row));
const records = recordRows.filter((row) => !isBlankRow(row));

if (queries.length !== records.length) {
  fail(
    `query.csv holds ${queries.length} row(s) and record.csv holds ${records.length}; ` +
      'the two tables pair by row order and no key, so a count mismatch means the pairing is unknown',
  );
}
if (queries.length === 0) fail('the label tables hold no rows, so there is no case to describe');

const cases = [];
const refused = [];
const seen = new Set();

for (let index = 0; index < queries.length; index += 1) {
  const query = queries[index];
  const record = records[index];
  const row = index + 1;

  const taskIndex = (query['task_index'] ?? '').trim();
  if (!OPENRCA_TASK_INDEXES.includes(taskIndex)) {
    refused.push(`row ${row}: task_index '${taskIndex}' is not one of ${OPENRCA_TASK_INDEXES.join(', ')}`);
    continue;
  }
  const component = (record['component'] ?? '').trim();
  const reason = (record['reason'] ?? '').trim();
  const instruction = (query['instruction'] ?? '').trim();
  if (component === '' || reason === '' || instruction === '') {
    refused.push(`row ${row}: the record names no component or reason, or the task text is empty`);
    continue;
  }
  const clock = readWallClock(record['datetime'] ?? '');
  if (clock === undefined) {
    refused.push(`row ${row}: datetime '${record['datetime'] ?? ''}' is not a UTC+8 wall clock`);
    continue;
  }

  // The two pairings the text can prove, checked before anything is written.
  const period = openRcaTimePeriod(clock.isoUtc);
  const expectedTimes = clockTimes(period);
  const statedTimes = clockTimes(instruction);
  if (statedTimes.length < 2 || statedTimes[0] !== expectedTimes[0] || statedTimes[1] !== expectedTimes[1]) {
    refused.push(
      `row ${row}: the task text states ${statedTimes.join(' and ') || 'no window'} and the record's ` +
        `instant falls in ${expectedTimes.join(' to ')}`,
    );
    continue;
  }
  if (!instruction.includes(clock.dayYear)) {
    refused.push(`row ${row}: the task text does not name the record's day (${clock.dayYear})`);
    continue;
  }

  const caseId = `${slug}-${clock.date}-${clock.clock}`;
  if (seen.has(caseId)) {
    refused.push(`row ${row}: case id '${caseId}' is already taken by an earlier row`);
    continue;
  }
  seen.add(caseId);

  if (!sliceDates.has(clock.date)) continue;

  // The period names both wall clocks in full, so a window that crosses
  // midnight carries the next day's date. Pairing the record's date with the
  // end clock instead turned 23:30-00:00 into a window ending before it began
  // (finding 764).
  const [startWall, endWall] = period.split(' to ');
  const startIso = new Date(Date.parse(`${startWall.replace(' ', 'T')}+08:00`)).toISOString();
  const endIso = new Date(Date.parse(`${endWall.replace(' ', 'T')}+08:00`)).toISOString();

  cases.push({
    caseId,
    system,
    date: clock.date,
    level: (record['level'] ?? '').trim(),
    component,
    faultType: reason,
    occurrence: record['datetime'].trim(),
    injectTime: clock.isoUtc,
    window: { start: startIso, end: endIso },
    taskIndex,
    query: instruction,
    scoringPoints: (query['scoring_points'] ?? '').trim(),
  });
}

for (const line of refused) console.error(`warning: refused ${line}`);
if (cases.length === 0) {
  fail(
    `no case in the labels falls inside the slice's ${sliceDates.size} date(s) ` +
      `(${[...sliceDates].sort().join(', ')})`,
  );
}

cases.sort((a, b) => (a.injectTime < b.injectTime ? -1 : a.injectTime > b.injectTime ? 1 : 0));

const document = {
  schema: 'rca-bench-openrca-cases/1',
  source:
    'derived from an extracted OpenRCA 1.0 slice and the upstream query.csv/record.csv labels; ' +
    'the window is the half-hour the record instant falls in and the task text is upstream\'s own',
  system,
  labels: {
    query: { file: 'query.csv', sha256: sha256Of(queryText), bytes: Buffer.byteLength(queryText) },
    record: { file: 'record.csv', sha256: sha256Of(recordText), bytes: Buffer.byteLength(recordText) },
    rows: queries.length,
    blankRows: queryBlank + recordBlank,
  },
  slice: { telemetryRoot, dates: [...sliceDates].sort(), selected: cases.length },
  cases,
};

writeFileSync(outPath, `${JSON.stringify(document, null, 2)}\n`);
console.log(`Wrote ${outPath}`);
console.log(
  `  ${cases.length} case(s) of ${queries.length} label row(s) in ${system}, ` +
    `${refused.length} refused, slice dates ${[...sliceDates].sort().join(', ')}`,
);
