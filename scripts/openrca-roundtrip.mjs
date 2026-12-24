#!/usr/bin/env node
/**
 * Round-trip an OpenRCA 1.0 slice: read the slice's telemetry window for each
 * case, ingest it into the IR, export it back to the OpenRCA 1.0 contract, and
 * score it with the official rule.
 *
 * ## Why this exists beside `scripts/check-official.mjs`
 *
 * `check-official.mjs --official-dir` is the RCAEval round trip, and it is
 * shaped by that corpus: one directory per case, a `metrics.json` or `data.csv`
 * payload, and a target chosen from the suite letter in the path. An OpenRCA
 * slice is the opposite shape: one long table per date per modality, every case
 * of the date reading a half-hour window out of the same table, and a descriptor
 * that comes from the label tables rather than from directory names. Bending the
 * RCAEval loop around that would put two corpora in one loop whose only shared
 * step is the three calls below, and the RCAEval one is 1 800 lines long.
 *
 * What the two share is the contract, not the code: `ingestPrimeDataset`,
 * `exportForScoreTarget` and `runAllOfficialRegressions` are the same three
 * calls, and the same structural check (`scoreExport`) judges the export. That is
 * the claim the fourth anchor makes -- our export is scorable against data we
 * did not write -- and this script is the OpenRCA 1.0 reading of it.
 *
 * ## What it checks, and what it refuses
 *
 *  - **Counted drops.** A trace row with no source component (`cmdb_id`) is
 *    not written: the IR's trace signal requires a service, and the ingest
 *    quarantines such a row. Those rows are counted per table as `dropped` so
 *    `total = kept + dropped` stays visible in the report (finding 760).
 *  - **Zero loss.** The rows kept from each table are counted while slicing, and
 *    the signals the ingest reports must equal them: one signal per adapted
 *    metric row (the wide `metric_app` row is written out as its four readings,
 *    so it contributes four) and one per span. A difference is a failure naming
 *    both numbers, not a smaller bundle.
 *  - **Zero quarantine.** A row the reader could not parse is a defect in the
 *    slice or the mapping, and the ingest reports it rather than dropping it.
 *  - **The structural contract.** `scoreExport` runs the same fourteen checks
 *    the shipped example passes, against an export built from real telemetry.
 *  - **The official rule.** The export scores 1.00 under the pinned OpenRCA
 *    metric. The answer key is derived from the descriptor, so 1.00 says the
 *    export is scorable rather than that a solver was right -- the same reading
 *    the RCAEval round trip publishes.
 *
 *   node scripts/openrca-roundtrip.mjs --slice /tmp/slice --cases /tmp/cases.json --report /tmp/report.json
 */

import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { getHeapStatistics } from 'node:v8';

import {
  SCORE_TARGET_IDS,
  exportForScoreTarget,
  ingestPrimeDataset,
  runAllOfficialRegressions,
  scoreExport,
} from '../packages/core/dist/index.js';
import { countRefusal } from './count-flag.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function argValue(flag, check) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  const refusal =
    value === undefined || value.startsWith('--')
      ? `${flag} requires a value`
      : check === undefined
        ? null
        : check(value);
  if (refusal !== null) fail(refusal);
  return value;
}

const sliceArg = argValue('--slice');
if (sliceArg === undefined) fail('--slice is required: the extracted slice root (scripts/fetch-official.mjs --asset <id>)');
const casesArg = argValue('--cases');
if (casesArg === undefined) fail('--cases is required: the descriptor file gen-openrca-cases.mjs wrote');
const reportArg = argValue('--report');
if (reportArg === undefined) fail('--report is required: the JSON report to write');
const heapBudgetArg = argValue('--heap-budget', (value) => countRefusal('--heap-budget', value, 'megabytes'));

const sliceDir = resolve(sliceArg);
const casesPath = resolve(casesArg);
const reportPath = resolve(reportArg);
const heapLimitMb = Math.round(getHeapStatistics().heap_size_limit / 1048576);
const heapBudgetMb = heapBudgetArg === undefined ? heapLimitMb : Number(heapBudgetArg);

if (!existsSync(sliceDir)) fail(`--slice '${sliceDir}' does not exist`);
if (!existsSync(casesPath)) fail(`--cases '${casesPath}' does not exist`);

const document = JSON.parse(readFileSync(casesPath, 'utf8'));
const cases = Array.isArray(document.cases) ? document.cases : [];
if (cases.length === 0) fail(`'${casesPath}' lists no cases, so the round trip would score nothing`);
const system = document.system;
if (typeof system !== 'string' || system === '') fail(`'${casesPath}' names no system`);
/**
 * Where the telemetry lives inside the slice, relative to its root.
 *
 * The descriptor carries it because a slice is not always `<System>/telemetry`:
 * Market keeps its two clusters at `Market/cloudbed-1/telemetry` (finding 758),
 * and the round trip should not have to guess which one a label table belongs
 * to. Descriptors written before the field existed fall back to `<System>`, and
 * a path that climbs out of the slice is refused rather than read.
 */
const rootField = document.slice?.telemetryRoot;
const telemetryRoot =
  typeof rootField === 'string' && rootField !== '' ? rootField : system;
const telemetryBase = resolve(sliceDir, telemetryRoot);
const inside = relative(sliceDir, telemetryBase);
if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
  fail(`telemetry root '${telemetryRoot}' is outside the slice '${sliceDir}'`);
}
const telemetryDir = join(telemetryBase, 'telemetry');
if (!existsSync(telemetryDir)) fail(`'${telemetryDir}' does not exist; is --slice the extracted slice root?`);

const workArg = argValue('--work');
const workDir = workArg === undefined ? mkdtempSync(join(tmpdir(), 'rca-bench-openrca-')) : resolve(workArg);
mkdirSync(workDir, { recursive: true });

// ---------------------------------------------------------------------------
// Slicing: one pass per table per date, every case's window collected on the way
// ---------------------------------------------------------------------------

/** The header each adapted table is written with. */
const APP_HEADER = 'timestamp,service,metric,value';
const TRACE_HEADER = 'timestamp,trace_id,span_id,parent_span_id,service,span_name,duration_ms,status';
const APP_METRICS = ['avg_time', 'num', 'succee_num', 'succee_rate'];

/**
 * The wide `metric_app` table has one row per service per minute and four
 * readings in columns; the IR's metric signal is one reading. Reading the row
 * as one signal would need a payload shape the IR does not have, so the slicer
 * writes it out as four long rows, and the zero-loss check counts the rows of
 * the adapted files -- which is why it does not divide by anything.
 */

/** Split one comma-separated line; the corpus's tables quote no cell. */
function cells(line) {
  const clean = line.endsWith('\r') ? line.slice(0, -1) : line;
  return clean.split(',');
}

/** The index of each column name in a header row. */
function headerIndex(line) {
  const map = new Map();
  cells(line).forEach((name, index) => map.set(name.trim(), index));
  return map;
}

function indexOf(map, name) {
  const index = map.get(name);
  if (index === undefined) return -1;
  return index;
}

/**
 * Slice one date's tables into per-case files under `workDir`.
 *
 * One pass per table rather than one pass per case: the trace table is 1.16 GB
 * for a day and six cases read six half-hours out of it, so a pass per case
 * would read the file six times to keep a twelfth of it.
 */
async function sliceDate(date, dateCases) {
  const dateDir = join(telemetryDir, date);
  if (!existsSync(dateDir)) {
    return { missing: true, tables: {} };
  }
  const windows = dateCases.map((entry) => ({
    caseId: entry.caseId,
    startMs: Date.parse(entry.window.start),
    endMs: Date.parse(entry.window.end),
  }));
  const streams = new Map();
  const tableRows = {};
  /** The header each table's adapted file opens with. */
  const headers = new Map();

  const writerFor = (caseId, table) => {
    const key = `${caseId}\u0000${table}`;
    let stream = streams.get(key);
    if (stream === undefined) {
      const caseDir = join(workDir, caseId);
      mkdirSync(caseDir, { recursive: true });
      stream = createWriteStream(join(caseDir, table));
      const header = headers.get(table);
      if (header !== undefined) stream.write(`${header}\n`);
      streams.set(key, stream);
    }
    return stream;
  };

  const writeLine = (caseId, table, line) => {
    writerFor(caseId, table).write(`${line}\n`);
  };

  const metricDir = join(dateDir, 'metric');
  const metricFiles = existsSync(metricDir) ? readdirSync(metricDir).filter((name) => name.endsWith('.csv')).sort() : [];

  for (const file of metricFiles) {
    const wide = file === 'metric_app.csv';
    const table = file;
    const timeColumn = wide ? 'startTime' : 'timestamp';
    const rows = { total: 0, kept: 0, dropped: 0 };
    const rl = createInterface({ input: createReadStream(join(metricDir, file)), crlfDelay: Infinity });
    let index = null;
    let timeIndex = -1;
    for await (const line of rl) {
      if (line.trim() === '') continue;
      if (index === null) {
        index = headerIndex(line);
        timeIndex = indexOf(index, timeColumn);
        if (timeIndex === -1) fail(`${date}/${file}: no '${timeColumn}' column`);
        headers.set(table, wide ? APP_HEADER : line.endsWith('\r') ? line.slice(0, -1) : line);
        continue;
      }
      rows.total += 1;
      const row = cells(line);
      const ts = Number(row[timeIndex]);
      if (!Number.isFinite(ts)) continue;
      const hit = windows.find((one) => ts >= one.startMs && ts < one.endMs);
      if (hit === undefined) continue;
      rows.kept += 1;
      if (!wide) {
        writeLine(hit.caseId, table, line.endsWith('\r') ? line.slice(0, -1) : line);
      } else {
        for (const metric of APP_METRICS) {
          const value = row[indexOf(index, metric)];
          if (value === undefined) fail(`${date}/${file}: no '${metric}' column`);
          writeLine(
            hit.caseId,
            table,
            `${row[indexOf(index, 'startTime')]},${row[indexOf(index, 'serviceName')]},${metric},${value}`,
          );
        }
      }
    }
    tableRows[table] = rows;
  }

  const traceDir = join(dateDir, 'trace');
  const traceFiles = existsSync(traceDir) ? readdirSync(traceDir).filter((name) => name.endsWith('.csv')).sort() : [];
  for (const file of traceFiles) {
    const rows = { total: 0, kept: 0, dropped: 0 };
    const rl = createInterface({ input: createReadStream(join(traceDir, file)), crlfDelay: Infinity });
    let index = null;
    let timeIndex = -1;
    for await (const line of rl) {
      if (line.trim() === '') continue;
      if (index === null) {
        index = headerIndex(line);
        timeIndex = indexOf(index, 'startTime');
        if (timeIndex === -1) fail(`${date}/${file}: no 'startTime' column`);
        headers.set(file, TRACE_HEADER);
        continue;
      }
      rows.total += 1;
      const row = cells(line);
      const ts = Number(row[timeIndex]);
      if (!Number.isFinite(ts)) continue;
      const hit = windows.find((one) => ts >= one.startMs && ts < one.endMs);
      if (hit === undefined) continue;
      // A span without a source component has no entity to attribute it to: the
      // IR's trace signal requires a service, and the ingest quarantines the row
      // that has none. The corpus has such spans -- Telecom's `CSF` and
      // `FlyRemote` rows carry an empty `cmdb_id` and no `dsName` -- so they are
      // dropped here and counted, rather than written and quarantined later
      // (finding 761). Naming them after a placeholder would invent an entity.
      if ((row[indexOf(index, 'cmdb_id')] ?? '') === '') {
        rows.dropped += 1;
        continue;
      }
      rows.kept += 1;
      const callType = row[indexOf(index, 'callType')] ?? '';
      const dsName = row[indexOf(index, 'dsName')] ?? '';
      writeLine(
        hit.caseId,
        file,
        [
          row[timeIndex],
          row[indexOf(index, 'traceId')],
          row[indexOf(index, 'id')],
          row[indexOf(index, 'pid')],
          row[indexOf(index, 'cmdb_id')],
          dsName === '' ? callType : `${callType}:${dsName}`,
          row[indexOf(index, 'elapsedTime')],
          row[indexOf(index, 'success')] === 'True' ? 'OK' : 'ERROR',
        ].join(','),
      );
    }
    tableRows[file] = rows;
  }

  await Promise.all(
    [...streams.values()].map(
      (stream) =>
        new Promise((done) => {
          stream.end(() => done(undefined));
        }),
    ),
  );
  return { missing: false, tables: tableRows };
}

// ---------------------------------------------------------------------------
// Reading, ingesting, exporting, scoring
// ---------------------------------------------------------------------------

/** The file specs the ingest reads an adapted case with. */
function specsFor(paths) {
  return paths.map((path) => {
    const name = basename(path);
    if (name.startsWith('trace_')) {
      return {
        path,
        format: 'csv',
        signalKind: 'trace',
        layout: {
          timestamp: 'timestamp',
          traceId: 'trace_id',
          spanId: 'span_id',
          parentSpanId: 'parent_span_id',
          service: 'service',
          spanName: 'span_name',
          durationMs: 'duration_ms',
          durationUnit: 'ms',
          status: 'status',
        },
        timeLayout: 'unix_ms',
      };
    }
    if (name === 'metric_app.csv') {
      return {
        path,
        format: 'csv',
        signalKind: 'metric',
        layout: { timestamp: 'timestamp', service: 'service', metricName: 'metric', metricValue: 'value' },
        timeLayout: 'unix_ms',
      };
    }
    return {
      path,
      format: 'csv',
      signalKind: 'metric',
      layout: {
        timestamp: 'timestamp',
        service: 'cmdb_id',
        metricName: 'name',
        metricValue: 'value',
        nodeName: 'bomc_id',
      },
      timeLayout: 'unix_ms',
    };
  });
}

/** Read one case's sliced tables into the file map the ingest takes. */
function readCaseFiles(caseId) {
  const caseDir = join(workDir, caseId);
  if (!existsSync(caseDir)) return {};
  const files = {};
  for (const name of readdirSync(caseDir).sort()) {
    const kind = name.startsWith('trace_') ? 'trace' : 'metric';
    files[`${kind}/${name}`] = readFileSync(join(caseDir, name), 'utf8');
  }
  return files;
}

const results = [];
let peakMb = 0;
let peakCase = null;
let slowestMs = 0;
let slowestCase = null;
let totalMs = 0;
let slicedTables = {};

function oracleSummary(scored) {
  const scores = scored.map((one) => one.score);
  const distribution = {};
  for (const score of scores) {
    const key = String(score);
    distribution[key] = (distribution[key] ?? 0) + 1;
  }
  return scores.length === 0
    ? { min: null, max: null, mean: null, distribution }
    : {
        min: Math.min(...scores),
        max: Math.max(...scores),
        mean: scores.reduce((a, b) => a + b, 0) / scores.length,
        distribution,
      };
}

function emitReport() {
  const scored = results.filter((one) => one.status === 'scored');
  const report = {
    schema: 'rca-bench-openrca-scores/1',
    corpus: sliceDir,
    casesFile: casesPath,
    targets: ['openrca-1.0'],
    summary: {
      declared: cases.length,
      scored: scored.length,
      skipped: results.filter((one) => one.status === 'skipped').length,
      failed: results.filter((one) => one.status === 'failed').length,
      oracle: oracleSummary(scored),
      tables: slicedTables,
      cost: {
        peakMb: Math.round(peakMb),
        peakCase,
        slowestMs: Math.round(slowestMs),
        slowestCase,
        totalMs: Math.round(totalMs),
        heapBudgetMb,
        heapLimitMb,
      },
    },
    cases: results,
  };
  const temp = `${reportPath}.partial`;
  writeFileSync(temp, `${JSON.stringify(report, null, 2)}\n`);
  renameSync(temp, reportPath);
}

function groupByDate() {
  const groups = new Map();
  for (const entry of cases) {
    const list = groups.get(entry.date) ?? [];
    list.push(entry);
    groups.set(entry.date, list);
  }
  return [...groups.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

console.log(`OPENRCA corpus ${sliceDir} system=${system} cases=${cases.length} heap=${heapLimitMb}MB budget=${heapBudgetMb}MB`);

for (const [date, dateCases] of groupByDate()) {
  const sliced = await sliceDate(date, dateCases);
  if (sliced.missing) {
    for (const entry of dateCases) {
      results.push({ caseId: entry.caseId, status: 'failed', reason: `the slice holds no ${date} directory` });
    }
    emitReport();
    continue;
  }
  slicedTables = { ...slicedTables, ...Object.fromEntries(Object.entries(sliced.tables).map(([name, rows]) => [`${date}/${name}`, rows])) };

  for (const entry of dateCases) {
    const started = performance.now();
    const files = readCaseFiles(entry.caseId);
    const paths = Object.keys(files);
    if (paths.length === 0) {
      results.push({ caseId: entry.caseId, status: 'failed', reason: 'no rows fell inside the window' });
      emitReport();
      continue;
    }

    // What the ingest must report, from the rows the slicer kept: the adapted
    // files are already long tables, so every data row is one reading.
    let expectedSignals = 0;
    for (const path of paths) {
      expectedSignals += files[path].split('\n').filter((line) => line.trim() !== '').length - 1;
    }

    const ingested = ingestPrimeDataset(files, {
      dataset: 'openrca-1.0',
      system,
      cases: [
        {
          caseId: entry.caseId,
          component: entry.component,
          faultType: entry.faultType,
          injectTime: entry.injectTime,
          query: entry.query,
          window: entry.window,
          files: specsFor(paths),
        },
      ],
      extraEntities: [
        {
          entityId: `service:${system}/${entry.component}`,
          kind: 'service',
          name: entry.component,
          system,
          aliases: [],
        },
      ],
    });
    if (!ingested.ok) {
      results.push({ caseId: entry.caseId, status: 'failed', reason: `ingest refused the case: ${ingested.error}` });
      emitReport();
      continue;
    }
    const caseReport = ingested.report[0];
    const signals = caseReport === undefined ? 0 : caseReport.signals;
    const quarantine = caseReport === undefined ? [] : caseReport.quarantine;
    if (quarantine.length > 0) {
      results.push({
        caseId: entry.caseId,
        status: 'failed',
        signals,
        reason: `${quarantine.length} row(s) quarantined, first at ${quarantine[0].file} line ${quarantine[0].line}: ${quarantine[0].reason}`,
      });
      emitReport();
      continue;
    }
    if (signals !== expectedSignals) {
      results.push({
        caseId: entry.caseId,
        status: 'failed',
        signals,
        reason: `the ingest read ${signals} signal(s) and the slicer kept ${expectedSignals} reading(s)`,
      });
      emitReport();
      continue;
    }

    const exported = exportForScoreTarget(ingested.bundle, 'openrca-1.0');
    const shape = scoreExport('openrca-1.0', exported.files);
    if (!shape.passed) {
      const failing = shape.structure.checks.filter((check) => !check.passed).map((check) => `${check.id} (${check.detail})`);
      results.push({
        caseId: entry.caseId,
        status: 'failed',
        signals,
        reason: `the export does not match openrca-1.0's field contract - ${failing.join('; ')}`,
      });
      emitReport();
      continue;
    }
    const report = runAllOfficialRegressions(
      Object.fromEntries(SCORE_TARGET_IDS.map((target) => [target, target === 'openrca-1.0' ? exported.files : {}])),
    ).find((one) => one.target === 'openrca-1.0');
    const caseScore = report === undefined || report.cases.length === 0 ? undefined : report.cases[0].oracleScore;
    if (caseScore === undefined || caseScore !== 1) {
      results.push({
        caseId: entry.caseId,
        status: 'failed',
        signals,
        ...(caseScore === undefined ? {} : { score: caseScore }),
        reason: `the export does not score 1.00 under openrca-1.0's published rule (got ${String(caseScore)})`,
      });
      emitReport();
      continue;
    }

    const elapsedMs = performance.now() - started;
    const heapMb = process.memoryUsage().heapUsed / 1048576;
    if (heapMb > peakMb) {
      peakMb = heapMb;
      peakCase = entry.caseId;
    }
    if (elapsedMs > slowestMs) {
      slowestMs = elapsedMs;
      slowestCase = entry.caseId;
    }
    totalMs += elapsedMs;
    results.push({ caseId: entry.caseId, status: 'scored', score: caseScore, signals, files: paths.length });
    console.log(`OPENRCA PASS ${entry.caseId} signals=${signals} files=${paths.length} oracle=1.00 heap=${Math.round(heapMb)}MB ms=${Math.round(elapsedMs)}`);
    emitReport();
  }
}

const scored = results.filter((one) => one.status === 'scored');
const failed = results.filter((one) => one.status === 'failed');
const summary = oracleSummary(scored);
console.log(
  `OPENRCA ${scored.length} of ${cases.length} case(s) round-tripped at oracle=` +
    `${summary.mean === null ? 'n/a' : Number(summary.mean).toFixed(2)}; ${failed.length} failed`,
);
for (const one of failed) console.log(`OPENRCA FAIL ${one.caseId}: ${one.reason}`);
process.exit(failed.length > 0 || scored.length !== cases.length ? 1 : 0);
