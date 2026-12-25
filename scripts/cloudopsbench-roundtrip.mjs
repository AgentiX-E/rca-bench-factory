#!/usr/bin/env node
/**
 * Round-trip the Cloud-OpsBench corpus: read each case's metadata and raw
 * telemetry, ingest the telemetry into the IR, export the `metadata.json`
 * contract, and score the export with the published rule.
 *
 * ## What the corpus holds
 *
 * `LLM4Ops/Cloud-OpsBench` (v1.0.1) is 754 cases under
 * `benchmark/<system>/<category>/<case_id>/`: Online Boutique (550) and
 * TrainTicket (204). A case has a `metadata.json` (the outcome ground truth:
 * namespace, query, difficulty and the `result` triple of fault taxonomy, fault
 * object and root cause) and a `raw_data/` directory whose telemetry is wide
 * metric tables (`metrics.csv`, 5-second samples, one column per
 * `<service>-<metric>`) and per-service log arrays (`logs.json`, a map from
 * service to a list of log lines in three shapes: an ISO prefix with a log4j
 * object, an ISO prefix with plain text, and a JSON object carrying
 * `severity`/`timestamp`/`message`). `alert.json` carries the anomaly window
 * when an alert fired, `k8s_states.json` a list of `kubectl` outputs, and
 * `tool_cache.json` the pre-rendered agent tool responses; the last two are
 * state snapshots and are not series, so they are not ingested.
 *
 * ## What is derived and what is checked
 *
 * A case becomes an IR `FaultCase` whose fault type is the corpus root cause
 * and whose category is the projection row that publishes the corpus's taxonomy
 * word (the table is a bijection, finding 797). `window` is the observed extent
 * of the emitted signals; `injectTime` is the earliest alert window's start
 * when `alert.json` states one inside that extent, and the window start
 * otherwise -- the corpus stamps neither, so a case without an alert has no
 * onset to report but the first sample it serves. Telemetry lines that carry no
 * timestamp (a plain-text continuation line in the .NET services' logs) cannot
 * become a series reading; they are counted as dropped rather than dropped
 * silently, the same accounting the OpenRCA 2.0 round trip keeps for rows with
 * no service.
 *
 * After ingest, the export must pass `checkCloudOpsBenchStructure`, every
 * metadata field the corpus states must equal the corpus's own value (namespace,
 * query, difficulty and the three `result` members; `difficulty_floor` is this
 * repository's extension and is validated by the structure check instead of
 * compared), and the official regression must report the oracle at 1.00.
 *
 *   node scripts/cloudopsbench-roundtrip.mjs --tree /tmp/cloud-opsbench \
 *     --report /tmp/cloud-opsbench-scores.json
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHeapStatistics } from 'node:v8';

import {
  SCORE_TARGET_IDS,
  TAXONOMY_BY_CATEGORY,
  exportForScoreTarget,
  ingestPrimeDataset,
  runAllOfficialRegressions,
  scoreExport,
} from '../packages/core/dist/index.js';
import { countRefusal } from './count-flag.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const TARGET = 'cloud-opsbench';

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

const treeArg = argValue('--tree');
if (treeArg === undefined) fail('--tree is required: the fetched Cloud-OpsBench tree');
const reportArg = argValue('--report');
if (reportArg === undefined) fail('--report is required: the JSON report to write');
const heapBudgetArg = argValue('--heap-budget', (value) => countRefusal('--heap-budget', value, 'megabytes'));

const treeDir = resolve(treeArg);
const reportPath = resolve(reportArg);
const heapLimitMb = Math.round(getHeapStatistics().heap_size_limit / 1048576);
const heapBudgetMb = heapBudgetArg === undefined ? heapLimitMb : Number(heapBudgetArg);

if (!existsSync(treeDir) || !statSync(treeDir).isDirectory()) fail(`--tree '${treeDir}' does not exist`);

/**
 * The UTC offset of the corpus's naive timestamps.
 *
 * `metrics.csv` writes `2025-12-25 15:42:15` with no zone, and `alert.json`'s
 * `time_range` the same shape; every log line the corpus stamps with an offset
 * stamps it `+08:00`. A naive timestamp is therefore read in the zone the
 * stamped lines of the same snapshot use.
 */
const ASSUME_OFFSET = '+08:00';

const METRIC_FILE = 'metric/metrics.jsonl';
const LOG_FILE = 'log/logs.jsonl';

const FILE_SPECS = [
  {
    path: METRIC_FILE,
    format: 'jsonl',
    signalKind: 'metric',
    layout: { timestamp: 'time', service: 'service', metricName: 'metric', metricValue: 'value' },
  },
  {
    path: LOG_FILE,
    format: 'jsonl',
    signalKind: 'log',
    layout: { timestamp: 'time', service: 'service', logBody: 'message', severity: 'level' },
  },
];

/** The published difficulty words, mapped onto the IR's levels. */
const LEVEL_BY_DIFFICULTY = new Map([
  ['easy', 'L1'],
  ['medium', 'L2'],
  ['hard', 'L3'],
]);

/** The taxonomy word each IR category publishes, inverted: word -> category. */
const CATEGORY_BY_TAXONOMY = new Map(
  Object.entries(TAXONOMY_BY_CATEGORY).map(([category, word]) => [word, category]),
);

/** Statuses the structure check admits and the round trip can meet. */
function readJsonFile(path, what) {
  if (!existsSync(path) || !statSync(path).isFile()) fail(`${what} '${path}' does not exist`);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    fail(`${what} '${path}' is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Parse a naive `YYYY-MM-DD HH:MM:SS` timestamp in the corpus's zone as UTC ISO. */
function naiveToUtc(text) {
  const parsed = new Date(`${text.replace(' ', 'T')}${ASSUME_OFFSET}`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

/** Read an ISO string (or epoch-seconds number) as canonical UTC ISO. */
function stampToUtc(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value > 1e12 ? value : value * 1000;
    return new Date(Math.round(ms)).toISOString();
  }
  if (typeof value === 'string' && value !== '') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return null;
}

/**
 * Read one log line into `{ time, level, message }`, or `null` when the line
 * carries no timestamp.
 *
 * The corpus writes three shapes: `2026-05-18T…+08:00 {log4j json}`, the same
 * prefix over plain text, and a bare `{severity, timestamp, message}` object.
 * A .NET service emits continuation lines such as `      Now listening on: …`
 * with no timestamp at all; they are not series readings and the caller counts
 * them as dropped.
 */
function readLogLine(raw) {
  const text = raw.trim();
  if (text === '') return null;
  let stamp;
  let level = '';
  let message = '';
  if (text.startsWith('{')) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return null;
    }
    if (!isRecord(parsed)) return null;
    stamp = parsed.timestamp ?? parsed.time;
    level = typeof parsed.severity === 'string' ? parsed.severity : typeof parsed.level === 'string' ? parsed.level : '';
    message = typeof parsed.message === 'string' ? parsed.message : '';
  } else if (/^\d{4}-\d{2}-\d{2}T\S+ /.test(text)) {
    const space = text.indexOf(' ');
    stamp = text.slice(0, space);
    const rest = text.slice(space + 1);
    if (rest.startsWith('{')) {
      let parsed;
      try {
        parsed = JSON.parse(rest);
      } catch {
        return null;
      }
      if (!isRecord(parsed)) return null;
      level = typeof parsed.level === 'string' ? parsed.level : typeof parsed.severity === 'string' ? parsed.severity : '';
      message = typeof parsed.message === 'string' ? parsed.message : '';
    } else {
      message = rest;
    }
  } else {
    return null;
  }
  const time = stampToUtc(stamp);
  if (time === null) return null;
  return { time, level, message };
}

/** Collect the candidate case directories in a deterministic order. */
function listCases(dir) {
  const benchmark = join(dir, 'benchmark');
  if (!existsSync(benchmark) || !statSync(benchmark).isDirectory()) {
    fail(`'${benchmark}' does not exist; is --tree the Cloud-OpsBench root?`);
  }
  const out = [];
  for (const system of readdirSync(benchmark).sort()) {
    const sysDir = join(benchmark, system);
    if (!statSync(sysDir).isDirectory()) continue;
    for (const category of readdirSync(sysDir).sort()) {
      const catDir = join(sysDir, category);
      if (!statSync(catDir).isDirectory()) continue;
      for (const caseId of readdirSync(catDir).sort()) {
        const caseDir = join(catDir, caseId);
        if (statSync(caseDir).isDirectory() && existsSync(join(caseDir, 'metadata.json'))) {
          out.push({ system, category, caseId, dir: caseDir });
        }
      }
    }
  }
  if (out.length === 0) fail(`'${benchmark}' holds no case directory with a metadata.json`);
  return out;
}

/** One case's telemetry as JSONL lines, plus the accounting of what did not become a line. */
function adaptCase(entry) {
  const files = { [METRIC_FILE]: [], [LOG_FILE]: [] };
  let expectedSignals = 0;
  let missingRows = 0;
  let droppedLines = 0;
  let first = null;
  let last = null;

  const note = (time) => {
    if (first === null || time < first) first = time;
    if (last === null || time > last) last = time;
  };

  const rawDir = join(entry.dir, 'raw_data');
  const metricPath = join(rawDir, 'metrics.csv');
  if (existsSync(metricPath) && statSync(metricPath).isFile()) {
    const body = readFileSync(metricPath, 'utf8').replace(/^\uFEFF/, '');
    const lines = body.split(/\r?\n/).filter((line) => line.trim() !== '');
    if (lines.length < 2) fail(`${entry.system}/${entry.category}/${entry.caseId}: metrics.csv has no data row`);
    const header = lines[0].split(',');
    const columns = header.slice(1).map((name, index) => {
      const dash = name.indexOf('-');
      if (dash <= 0 || dash === name.length - 1) {
        fail(`${entry.system}/${entry.category}/${entry.caseId}: metrics.csv column ${String(index + 1)} '${name}' is not <service>-<metric>`);
      }
      return { service: name.slice(0, dash), metric: name.slice(dash + 1) };
    });
    for (const line of lines.slice(1)) {
      const cells = line.split(',');
      if (cells.length !== header.length) {
        fail(
          `${entry.system}/${entry.category}/${entry.caseId}: metrics.csv row has ${String(cells.length)} cells, the header ${String(header.length)}`,
        );
      }
      const time = naiveToUtc(cells[0]);
      if (time === null) fail(`${entry.system}/${entry.category}/${entry.caseId}: metrics.csv time '${cells[0]}' is unreadable`);
      note(time);
      for (let index = 0; index < columns.length; index += 1) {
        const column = columns[index];
        const raw = cells[index + 1];
        const present = raw !== '' && Number.isFinite(Number(raw));
        const value = present ? Number(raw) : 'NaN';
        files[METRIC_FILE].push(
          `${JSON.stringify({ time, service: column.service, metric: column.metric, value })}\n`,
        );
        if (present) expectedSignals += 1;
        else missingRows += 1;
      }
    }
  }

  const logPath = join(rawDir, 'logs.json');
  if (existsSync(logPath) && statSync(logPath).isFile()) {
    const logs = readJsonFile(logPath, 'logs.json');
    if (!isRecord(logs)) fail(`${entry.system}/${entry.category}/${entry.caseId}: logs.json is not an object`);
    for (const service of Object.keys(logs).sort()) {
      const entries = logs[service];
      // Two shapes: the boutique snapshot stores one array of lines per
      // service, the trainticket snapshot one newline-joined String of the
      // same lines. Both are read line by line, and a blank line is nothing to
      // read rather than a dropped record.
      const lines = Array.isArray(entries)
        ? entries
        : typeof entries === 'string'
          ? entries.split('\n')
          : fail(`${entry.system}/${entry.category}/${entry.caseId}: logs.json['${service}'] is neither an array nor a string`);
      for (const raw of lines) {
        if (typeof raw !== 'string') {
          droppedLines += 1;
          continue;
        }
        if (raw.trim() === '') continue;
        const parsed = readLogLine(raw);
        if (parsed === null) {
          droppedLines += 1;
          continue;
        }
        note(parsed.time);
        files[LOG_FILE].push(
          `${JSON.stringify({ time: parsed.time, service, message: parsed.message, level: parsed.level })}\n`,
        );
        expectedSignals += 1;
      }
    }
  }

  let injectTime = null;
  const alertPath = join(rawDir, 'alert.json');
  if (existsSync(alertPath) && statSync(alertPath).isFile()) {
    const alert = readJsonFile(alertPath, 'alert.json');
    const alerts = isRecord(alert) && Array.isArray(alert.alerts) ? alert.alerts : [];
    const starts = [];
    for (const one of alerts) {
      if (!isRecord(one) || typeof one.time_range !== 'string') continue;
      const startText = one.time_range.split('~')[0].trim();
      const start = naiveToUtc(startText);
      if (start !== null) starts.push(start);
    }
    if (starts.length > 0) {
      starts.sort();
      if (first !== null && starts[0] >= first && starts[0] <= last) injectTime = starts[0];
    }
  }
  if (injectTime === null && first !== null) injectTime = first;

  return { files, expectedSignals, missingRows, droppedLines, window: first === null ? null : { start: first, end: last }, injectTime };
}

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

const cases = listCases(treeDir);
const results = [];
let peakMb = 0;
let totalMs = 0;
let totalSignals = 0;
let droppedLines = 0;
let missingRows = 0;

function emitReport() {
  const scored = results.filter((one) => one.status === 'scored');
  const report = {
    schema: 'rca-bench-cloudopsbench-scores/1',
    corpus: treeDir,
    targets: [TARGET],
    summary: {
      declared: cases.length,
      scored: scored.length,
      failed: results.filter((one) => one.status === 'failed').length,
      oracle: oracleSummary(scored),
      signals: totalSignals,
      droppedLines,
      missingRows,
      cost: {
        peakMb: Math.round(peakMb),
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

console.log(`CLOUDOPS corpus ${treeDir} cases=${cases.length} heap=${heapLimitMb}MB budget=${heapBudgetMb}MB`);

/**
 * Round-trip one case: adapt its telemetry, ingest, export, verify and score.
 *
 * A function of its own so the per-case log arrays and bundle are unreachable
 * when it returns; Cloud-OpsBench's largest `logs.json` is tens of megabytes and
 * 754 cases in one frame would hold the whole corpus in memory at once.
 */
function roundTripCase(entry) {
  const started = performance.now();
  const caseId = `${entry.system}/${entry.category}/${entry.caseId}`;
  const metadata = readJsonFile(join(entry.dir, 'metadata.json'), 'metadata.json');
  if (!isRecord(metadata) || !isRecord(metadata.result)) {
    results.push({ caseId, status: 'failed', reason: 'metadata.json carries no result object' });
    emitReport();
    return;
  }
  const { namespace, query, difficulty } = metadata;
  const { fault_taxonomy: taxonomy, fault_object: faultObject, root_cause: rootCause } = metadata.result;
  if (
    typeof namespace !== 'string' ||
    typeof query !== 'string' ||
    typeof difficulty !== 'string' ||
    typeof taxonomy !== 'string' ||
    typeof faultObject !== 'string' ||
    typeof rootCause !== 'string'
  ) {
    results.push({ caseId, status: 'failed', reason: 'metadata.json is missing a required string field' });
    emitReport();
    return;
  }
  const category = CATEGORY_BY_TAXONOMY.get(taxonomy);
  if (category === undefined) {
    results.push({ caseId, status: 'failed', reason: `taxonomy '${taxonomy}' is not a word the exporter publishes` });
    emitReport();
    return;
  }
  const level = LEVEL_BY_DIFFICULTY.get(difficulty);
  if (level === undefined) {
    results.push({ caseId, status: 'failed', reason: `difficulty '${difficulty}' is not a word the contract publishes` });
    emitReport();
    return;
  }

  const adapted = adaptCase(entry);
  if (adapted.window === null) {
    results.push({ caseId, status: 'failed', reason: 'the case carries no timestamped telemetry reading' });
    emitReport();
    return;
  }
  droppedLines += adapted.droppedLines;
  missingRows += adapted.missingRows;

  const rootEntityId = `service:${namespace}/${faultObject}`;
  const ingested = ingestPrimeDataset(adapted.files, {
    dataset: 'cloud-opsbench',
    system: namespace,
    cases: [
      {
        caseId,
        component: faultObject,
        faultType: rootCause,
        faultCategory: category,
        injectTime: adapted.injectTime,
        window: adapted.window,
        query,
        difficulty: level,
        // The corpus states no causal chain, so the structure's floor is the
        // bare root cause (`L1`); a higher claim is the benchmark's own label
        // and needs the sentence the IR asks for beside it.
        ...(level === 'L1'
          ? {}
          : {
              difficultyNote:
                `The corpus labels this case ${difficulty}; its metadata states no causal chain, ` +
                'so the floor is the bare root cause and the claim is the benchmark label.',
            }),
        files: FILE_SPECS,
      },
    ],
    extraEntities: [
      { entityId: rootEntityId, kind: 'service', name: faultObject, system: namespace, aliases: [] },
    ],
  });
  if (!ingested.ok) {
    results.push({ caseId, status: 'failed', reason: `ingest refused the case: ${ingested.error}` });
    emitReport();
    return;
  }
  const caseReport = ingested.report[0];
  const signals = caseReport === undefined ? 0 : caseReport.signals;
  const quarantine = caseReport === undefined ? [] : caseReport.quarantine;
  if (quarantine.length > 0) {
    results.push({
      caseId,
      status: 'failed',
      signals,
      reason: `${quarantine.length} row(s) quarantined, first at ${quarantine[0].file} line ${quarantine[0].line}: ${quarantine[0].reason}`,
    });
    emitReport();
    return;
  }
  if (signals !== adapted.expectedSignals) {
    results.push({
      caseId,
      status: 'failed',
      signals,
      reason: `the ingest read ${signals} signal(s) and the adapter emitted ${adapted.expectedSignals} reading(s)`,
    });
    emitReport();
    return;
  }

  const exported = exportForScoreTarget(ingested.bundle, TARGET);
  if (exported.skipped.length > 0) {
    results.push({ caseId, status: 'failed', signals, reason: `the exporter skipped the case: ${exported.skipped[0].reason}` });
    emitReport();
    return;
  }
  const shape = scoreExport(TARGET, exported.files);
  if (!shape.passed) {
    const failing = shape.checks.filter((check) => !check.passed).map((check) => `${check.id} (${check.detail})`);
    results.push({
      caseId,
      status: 'failed',
      signals,
      reason: `the export does not match cloud-opsbench's field contract - ${failing.join('; ')}`,
    });
    emitReport();
    return;
  }

  // Compare the fields the corpus states with the fields the exporter wrote.
  const written = JSON.parse(exported.files[`cases/${caseId}/metadata.json`]);
  const mismatched = [];
  if (written.namespace !== namespace) mismatched.push('namespace');
  if (written.query !== query) mismatched.push('query');
  if (written.difficulty !== difficulty) mismatched.push('difficulty');
  if (!isRecord(written.result) || written.result.fault_taxonomy !== taxonomy) mismatched.push('result.fault_taxonomy');
  if (!isRecord(written.result) || written.result.fault_object !== faultObject) mismatched.push('result.fault_object');
  if (!isRecord(written.result) || written.result.root_cause !== rootCause) mismatched.push('result.root_cause');
  if (mismatched.length > 0) {
    results.push({
      caseId,
      status: 'failed',
      signals,
      reason: `the export disagrees with the corpus on ${mismatched.join(', ')}`,
    });
    emitReport();
    return;
  }

  const report = runAllOfficialRegressions(
    Object.fromEntries(SCORE_TARGET_IDS.map((target) => [target, target === TARGET ? exported.files : {}])),
  ).find((one) => one.target === TARGET);
  const caseScore = report === undefined || report.cases.length === 0 ? undefined : report.cases[0].oracleScore;
  if (caseScore !== 1) {
    results.push({
      caseId,
      status: 'failed',
      signals,
      ...(caseScore === undefined ? {} : { score: caseScore }),
      reason: `the export does not score 1.00 under cloud-opsbench's published rule (got ${String(caseScore)})`,
    });
    emitReport();
    return;
  }

  const elapsedMs = performance.now() - started;
  const heapMb = process.memoryUsage().heapUsed / 1048576;
  if (heapMb > peakMb) peakMb = heapMb;
  totalMs += elapsedMs;
  totalSignals += signals;
  results.push({
    caseId,
    status: 'scored',
    score: caseScore,
    signals,
    dropped: adapted.droppedLines,
    missing: adapted.missingRows,
    taxonomy,
    difficulty,
  });
  console.log(
    `CLOUDOPS PASS ${caseId} signals=${signals} dropped=${adapted.droppedLines} missing=${adapted.missingRows} ` +
      `oracle=1.00 heap=${Math.round(heapMb)}MB ms=${Math.round(elapsedMs)}`,
  );
  emitReport();
}

for (const entry of cases) {
  roundTripCase(entry);
}

const scored = results.filter((one) => one.status === 'scored');
const failed = results.filter((one) => one.status === 'failed');
const summary = oracleSummary(scored);
console.log(
  `CLOUDOPS ${scored.length} of ${cases.length} case(s) round-tripped at oracle=` +
    `${summary.mean === null ? 'n/a' : Number(summary.mean).toFixed(2)}; ${failed.length} failed`,
);
for (const one of failed) console.log(`CLOUDOPS FAIL ${one.caseId}: ${one.reason}`);
process.exit(failed.length > 0 || scored.length !== cases.length ? 1 : 0);
