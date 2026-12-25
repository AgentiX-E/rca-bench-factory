#!/usr/bin/env node
/**
 * Round-trip an OpenRCA 2.0 instance: read its parquet telemetry, ingest it into
 * the IR with the labels the descriptor supplies, export the PAVE causal-path
 * contract, and score the export with the published rule.
 *
 * ## Why this exists beside the OpenRCA 1.0 round trip
 *
 * The two corpora share a contract and share no layout. An OpenRCA 1.0 slice is
 * long CSV tables per date per modality and a descriptor derived by joining two
 * label tables; an OpenRCA 2.0 instance is a directory per injection campaign
 * holding ten parquet tables (normal and abnormal, traces, metrics, metric sums,
 * histograms, logs) and an answer key that is process-level. The consumer is
 * the same -- `ingestPrimeDataset`, `exportForScoreTarget`, `scoreExport`,
 * `runAllOfficialRegressions` -- and the descriptor that reaches them is the
 * one `scripts/gen-openrca2-cases.mjs` derives.
 *
 * ## What is read from the parquet tables
 *
 * Every row goes to one place and the arithmetic closes per table: a metric or
 * log row with no `service_name` is dropped and counted (the IR's signal
 * requires a service, and inventing one from a pod name would be a guess); a
 * metric row becomes one long reading; a histogram snapshot becomes one reading
 * per statistic (`<metric>.count`, `.sum`, `.min`, `.max`); a span keeps its
 * trace, span and parent ids, its name, its duration in milliseconds
 * (`duration` is nanoseconds upstream) and its status (`Error` -> `ERROR`,
 * `Ok` -> `OK`, anything else -- `Unset` on every normal span -- is empty).
 * The emitted JSONL is what the ingest reads, so a row the ingest refuses is a
 * quarantine entry and fails the case rather than disappearing.
 *
 * ## Evidence
 *
 * Each chain step is annotated with one checkpoint computed from the telemetry
 * the case ingested: the mean span duration of the downstream service in the
 * normal window and in the window after injection, as a `<` or `>` reading in
 * milliseconds on the downstream entity. When the downstream service has no
 * spans on either side of the injection the step carries no checkpoint, the
 * export states `statistical: false` for it, and the report counts it -- the
 * exporter's contract is that an unverified edge stays visible.
 *
 *   node scripts/openrca2-roundtrip.mjs --tree /tmp/ops-lite --cases /tmp/openrca2-cases.json \
 *     --report /tmp/openrca2-scores.json
 *
 * ## Memory
 *
 * A `ts` instance of the full tree holds up to 1.5 million parquet rows and
 * expands to several million readings, so every copy of it was a measured
 * budget. Five things keep a single process inside its heap: each table is
 * decoded with only the columns the adapter reads (`attr.*` columns are dropped
 * at read time), a JSONL body is collected into chunks of whole lines rather
 * than joined into one string (the largest `ts` body exceeds the engine's
 * string ceiling), the ingest scans those chunks line by line rather than
 * parsing into one array, trace durations are folded into per-service sums as
 * they are read rather than kept as points, and the per-instance and per-case
 * work sit in their own functions so the previous case's texts and bundle are
 * unreachable before the next begins. The 192 descriptors of `hs` and
 * `otel-demo` round-trip in 408 MB of a 2,096 MB budget; the largest `ts`
 * instance (4,512,799 readings) needs a 6 GB heap:
 *
 *   NODE_OPTIONS=--max-old-space-size=6144 node scripts/openrca2-roundtrip.mjs ...
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHeapStatistics } from 'node:v8';

import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';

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
const TARGET = 'openrca-2.0';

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
if (treeArg === undefined) fail('--tree is required: the fetched ops-lite tree');
const casesArg = argValue('--cases');
if (casesArg === undefined) fail('--cases is required: the descriptor file gen-openrca2-cases.mjs wrote');
const reportArg = argValue('--report');
if (reportArg === undefined) fail('--report is required: the JSON report to write');
const heapBudgetArg = argValue('--heap-budget', (value) => countRefusal('--heap-budget', value, 'megabytes'));

const treeDir = resolve(treeArg);
const casesPath = resolve(casesArg);
const reportPath = resolve(reportArg);
const heapLimitMb = Math.round(getHeapStatistics().heap_size_limit / 1048576);
const heapBudgetMb = heapBudgetArg === undefined ? heapLimitMb : Number(heapBudgetArg);

if (!existsSync(treeDir) || !statSync(treeDir).isDirectory()) fail(`--tree '${treeDir}' does not exist`);
if (!existsSync(casesPath)) fail(`--cases '${casesPath}' does not exist`);

const document = JSON.parse(readFileSync(casesPath, 'utf8'));
if (document.schema !== 'rca-bench-openrca2-cases/1') {
  fail(`'${casesPath}' says schema '${String(document.schema)}', not 'rca-bench-openrca2-cases/1'`);
}
const descriptors = Array.isArray(document.cases) ? document.cases : [];
if (descriptors.length === 0) fail(`'${casesPath}' lists no cases, so the round trip would score nothing`);

const workDir = argValue('--work') ?? mkdtempSync(join(tmpdir(), 'rca-bench-openrca2-'));
mkdirSync(workDir, { recursive: true });

/**
 * Each parquet table, the signal kind it carries, how its rows are read and the
 * columns the adapter needs.
 *
 * The projection is not an optimisation detail: a table carries a dozen
 * `attr.*` columns beside the four the IR reads, and reading every column of
 * every row of a large instance -- 1.5 million rows across its ten tables --
 * exhausted a 2 GB heap before the first reading was ingested. Only the named
 * columns are decoded, and the row objects therefore hold nothing the adapter
 * does not use.
 */
const TABLES = [
  ['normal_metrics.parquet', 'metric', 'gauge', ['time', 'service_name', 'metric', 'value']],
  ['abnormal_metrics.parquet', 'metric', 'gauge', ['time', 'service_name', 'metric', 'value']],
  ['normal_metrics_sum.parquet', 'metric', 'gauge', ['time', 'service_name', 'metric', 'value']],
  ['abnormal_metrics_sum.parquet', 'metric', 'gauge', ['time', 'service_name', 'metric', 'value']],
  [
    'normal_metrics_histogram.parquet',
    'metric',
    'histogram',
    ['time', 'service_name', 'metric', 'count', 'sum', 'min', 'max'],
  ],
  [
    'abnormal_metrics_histogram.parquet',
    'metric',
    'histogram',
    ['time', 'service_name', 'metric', 'count', 'sum', 'min', 'max'],
  ],
  [
    'normal_traces.parquet',
    'trace',
    'row',
    ['time', 'service_name', 'duration', 'trace_id', 'span_id', 'parent_span_id', 'span_name', 'attr.status_code'],
  ],
  [
    'abnormal_traces.parquet',
    'trace',
    'row',
    ['time', 'service_name', 'duration', 'trace_id', 'span_id', 'parent_span_id', 'span_name', 'attr.status_code'],
  ],
  ['normal_logs.parquet', 'log', 'row', ['time', 'service_name', 'message', 'level']],
  ['abnormal_logs.parquet', 'log', 'row', ['time', 'service_name', 'message', 'level']],
];

const METRIC_FILE = 'metric/metrics.jsonl';
const TRACE_FILE = 'trace/traces.jsonl';
const LOG_FILE = 'log/logs.jsonl';

const FILE_SPECS = [
  {
    path: METRIC_FILE,
    format: 'jsonl',
    signalKind: 'metric',
    layout: { timestamp: 'time', service: 'service', metricName: 'metric', metricValue: 'value' },
  },
  {
    path: TRACE_FILE,
    format: 'jsonl',
    signalKind: 'trace',
    layout: {
      timestamp: 'time',
      traceId: 'trace_id',
      spanId: 'span_id',
      parentSpanId: 'parent_span_id',
      service: 'service',
      spanName: 'span_name',
      durationMs: 'duration_ms',
      status: 'status',
    },
  },
  {
    path: LOG_FILE,
    format: 'jsonl',
    signalKind: 'log',
    layout: { timestamp: 'time', service: 'service', logBody: 'message', severity: 'level' },
  },
];

/** The OTel span status tokens this corpus writes, mapped onto the IR's vocabulary. */
const STATUS = new Map([
  ['ERROR', 'ERROR'],
  ['OK', 'OK'],
  ['UNSET', 'UNSET'],
]);

/**
 * How many JSONL lines one chunk carries.
 *
 * A `ts` instance of the full tree expands past six million readings, and the
 * joined JSONL would be ~550 MB -- beyond the 512-million-character ceiling on
 * a JS string, which is why `body.join('\n')` raised `RangeError: Invalid
 * string length` on the first whole-`ts` attempt. Chunks end at a line boundary
 * and are consumed as one stream by `ingestPrimeDataset`, so the largest
 * string built here is a hundred thousand lines (~9 MB), and the buffer of
 * pending lines is the same size.
 */
const SHARD_LINES = 100_000;

/**
 * Collect JSONL lines into chunks of whole lines.
 *
 * The writer never holds more than one chunk's worth of lines, so an instance's
 * readings are streamed from the parquet loop into chunk strings instead of
 * accumulating in a multi-million-element array first.
 */
function shardWriter() {
  const shards = [];
  let buffer = [];
  return {
    push(line) {
      buffer.push(line);
      if (buffer.length === SHARD_LINES) {
        shards.push(`${buffer.join('\n')}\n`);
        buffer = [];
      }
    },
    done() {
      if (buffer.length > 0) shards.push(`${buffer.join('\n')}\n`);
      // An empty file used to be joined to '\n'; keep that shape so a case
      // whose only signal is a missing-value row still routes the same way.
      return shards.length === 0 ? ['\n'] : shards;
    },
  };
}

async function readParquet(path, columns) {
  const buffer = readFileSync(path);
  return parquetReadObjects({
    file: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
    columns,
    compressors,
  });
}

function isoOf(value) {
  return value instanceof Date ? value.toISOString() : null;
}

/**
 * Read one instance's ten tables into the three JSONL bodies the ingest reads.
 *
 * The tables are shared by every descriptor of an instance (a two-fault
 * campaign has two), so the caller caches the result per instance.
 */
async function adaptInstance(instance, system, injectMs) {
  const dir = join(treeDir, 'cases', instance);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    fail(`case directory '${dir}' does not exist; is --tree the ops-lite root?`);
  }
  const tables = {};
  const lines = { [METRIC_FILE]: shardWriter(), [TRACE_FILE]: shardWriter(), [LOG_FILE]: shardWriter() };
  // Trace durations are folded into per-service sums as they are read rather
  // than kept as points: the evidence needs two means per service, and a large
  // instance's 260,000 spans are a third of its heap if they survive the loop.
  const traceStats = new Map();
  let expectedSignals = 0;
  let droppedRows = 0;
  let missingRows = 0;

  for (const [file, kind, shape, columns] of TABLES) {
    const path = join(dir, file);
    if (!existsSync(path)) fail(`'${path}' does not exist; the instance is incomplete`);
    const rows = await readParquet(path, columns);
    const counts = { total: rows.length, kept: 0, dropped: 0, signals: 0, missing: 0 };
    for (const row of rows) {
      const time = isoOf(row.time);
      if (time === null) fail(`${instance}/${file}: a row carries no timestamp`);
      const service = typeof row.service_name === 'string' ? row.service_name : '';
      if (service === '') {
        // No service to attribute the reading to. Counted, never given a
        // placeholder: the IR's signal requires an entity and the cluster-level
        // metrics carry none.
        counts.dropped += 1;
        droppedRows += 1;
        continue;
      }
      const emitMetric = (name, raw) => {
        // A null or NaN cell is the parquet form of the source's declared
        // absence, not a malformed row: it is written as the IR's missing
        // token and counted as missing rather than as a signal.
        const present = typeof raw === 'number' && Number.isFinite(raw);
        lines[METRIC_FILE].push(
          JSON.stringify({ time, service, metric: name, value: present ? raw : 'NaN' }),
        );
        if (present) counts.signals += 1;
        else counts.missing += 1;
      };
      if (kind === 'metric' && shape === 'histogram') {
        for (const stat of ['count', 'sum', 'min', 'max']) emitMetric(`${row.metric}.${stat}`, row[stat]);
        counts.kept += 1;
        continue;
      }
      if (kind === 'metric') {
        emitMetric(row.metric, row.value);
      } else if (kind === 'trace') {
        const duration = Number(row.duration) / 1e6;
        const point = {
          time,
          service,
          duration_ms: duration,
          trace_id: typeof row.trace_id === 'string' ? row.trace_id : '',
          span_id: typeof row.span_id === 'string' ? row.span_id : '',
          parent_span_id: typeof row.parent_span_id === 'string' ? row.parent_span_id : '',
          span_name: typeof row.span_name === 'string' ? row.span_name : '',
          status: STATUS.get(String(row['attr.status_code'] ?? '').toUpperCase()) ?? '',
        };
        lines[TRACE_FILE].push(JSON.stringify(point));
        const bucket = traceStats.get(service) ?? { normal: [0, 0], abnormal: [0, 0] };
        const side = Date.parse(time) < injectMs ? 'normal' : 'abnormal';
        bucket[side][0] += point.duration_ms;
        bucket[side][1] += 1;
        traceStats.set(service, bucket);
      } else {
        lines[LOG_FILE].push(
          JSON.stringify({
            time,
            service,
            message: typeof row.message === 'string' ? row.message : '',
            level: typeof row.level === 'string' ? row.level : '',
          }),
        );
      }
      counts.kept += 1;
      if (kind !== 'metric') counts.signals += 1;
    }
    expectedSignals += counts.signals;
    missingRows += counts.missing;
    tables[file] = counts;
  }

  return {
    files: Object.fromEntries(Object.entries(lines).map(([name, body]) => [name, body.done()])),
    tables,
    expectedSignals,
    droppedRows,
    missingRows,
    traceStats,
    system,
  };
}

const roundOf = (value) => Math.round(value * 1000) / 1000;

/**
 * One evidence checkpoint per chain step, computed from the traces.
 *
 * The baseline is the mean span duration of the downstream service over the
 * rows before the injection instant; the reading is the same mean over the rows
 * at or after it. Both numbers are stated in the description, so a reader can
 * recompute them from the tables the case ingested. A downstream service with
 * no spans on one side yields no checkpoint: there is no comparison to state,
 * and the export then marks the step unverified rather than inventing one.
 */
function evidenceFor(chain, stats, system) {
  const checkpoints = [];
  const summary = [];
  let annotated = 0;
  const refsByStep = new Map();
  for (const step of chain) {
    const bucket = stats.get(step.to);
    if (bucket === undefined || bucket.normal[1] === 0 || bucket.abnormal[1] === 0) continue;
    const baseline = bucket.normal[0] / bucket.normal[1];
    const after = bucket.abnormal[0] / bucket.abnormal[1];
    if (baseline === after) continue;
    const checkpointId = `cp-${String(step.step)}-${step.to}`;
    annotated += 1;
    summary.push({
      step: step.step,
      service: step.to,
      comparator: after > baseline ? '>' : '<',
      baselineMs: roundOf(baseline),
      afterMs: roundOf(after),
    });
    checkpoints.push({
      checkpointId,
      entityRef: `service:${system}/${step.to}`,
      signalRef: 'span_duration_ms',
      comparator: after > baseline ? '>' : '<',
      value: roundOf(baseline),
      unit: 'ms',
      description:
        `mean span duration on '${step.to}' was ${roundOf(baseline)} ms over the normal window ` +
        `and ${roundOf(after)} ms from injection`,
    });
    refsByStep.set(step.step, [checkpointId]);
  }
  return { checkpoints, refsByStep, annotated, summary };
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

const results = [];
const byInstance = new Map();
for (const descriptor of descriptors) {
  const list = byInstance.get(descriptor.instance) ?? [];
  list.push(descriptor);
  byInstance.set(descriptor.instance, list);
}
let peakMb = 0;
let totalMs = 0;
let stepsTotal = 0;
let stepsWithEvidence = 0;
let droppedRows = 0;
let missingRows = 0;

function emitReport() {
  const scored = results.filter((one) => one.status === 'scored');
  const report = {
    schema: 'rca-bench-openrca2-scores/1',
    corpus: treeDir,
    casesFile: casesPath,
    targets: [TARGET],
    summary: {
      declared: descriptors.length,
      scored: scored.length,
      skipped: results.filter((one) => one.status === 'skipped').length,
      failed: results.filter((one) => one.status === 'failed').length,
      oracle: oracleSummary(scored),
      steps: {
        total: stepsTotal,
        withEvidence: stepsWithEvidence,
        withoutEvidence: stepsTotal - stepsWithEvidence,
      },
      droppedRows,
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

console.log(
  `OPENRCA2 corpus ${treeDir} instances=${byInstance.size} cases=${descriptors.length} ` +
    `heap=${heapLimitMb}MB budget=${heapBudgetMb}MB`,
);

/**
 * Score one descriptor against its instance's already adapted tables.
 *
 * A function of its own so that the large per-case values -- the ingest result
 * and its bundle -- go out of scope when it returns. Left inline, the loop frame
 * kept the previous case's bundle reachable across the next await long enough
 * that a full-corpus run died on the case after the largest one: the garbage was
 * collectable only after the next instance had already allocated. A return makes
 * it unreachable immediately.
 */
function roundTripCase(entry, adapted) {
  const started = performance.now();
  const evidence = evidenceFor(entry.chain ?? [], adapted.traceStats, entry.system);
  const causalChain = (entry.chain ?? []).map((step) => ({
    step: step.step,
    fromEntityId: `service:${entry.system}/${step.from}`,
    toEntityId: `service:${entry.system}/${step.to}`,
    mechanism: `service-level edge ${step.from} -> ${step.to} of the verified causal graph`,
    evidenceRefs: evidence.refsByStep.get(step.step) ?? [],
  }));
  stepsTotal += causalChain.length;
  stepsWithEvidence += evidence.annotated;

  const names = new Set([entry.component]);
  for (const step of entry.chain ?? []) {
    names.add(step.from);
    names.add(step.to);
  }
  const extraEntities = [...names].sort().map((name) => ({
    entityId: `service:${entry.system}/${name}`,
    kind: 'service',
    name,
    system: entry.system,
    aliases: [],
  }));

  const ingested = ingestPrimeDataset(adapted.files, {
    dataset: TARGET,
    system: entry.system,
    cases: [
      {
        caseId: entry.caseId,
        component: entry.component,
        faultType: entry.faultType,
        injectTime: entry.injectTime,
        window: entry.window,
        files: FILE_SPECS,
        causalChain,
        ...(evidence.checkpoints.length > 0 ? { evidenceCheckpoints: evidence.checkpoints } : {}),
      },
    ],
    extraEntities,
  });
  if (!ingested.ok) {
    results.push({ caseId: entry.caseId, status: 'failed', reason: `ingest refused the case: ${ingested.error}` });
    emitReport();
    return;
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
    return;
  }
  if (signals !== adapted.expectedSignals) {
    results.push({
      caseId: entry.caseId,
      status: 'failed',
      signals,
      reason: `the ingest read ${signals} signal(s) and the adapter emitted ${adapted.expectedSignals} reading(s)`,
    });
    emitReport();
    return;
  }

  const exported = exportForScoreTarget(ingested.bundle, TARGET);
  if (exported.skipped.length > 0) {
    results.push({
      caseId: entry.caseId,
      status: 'failed',
      signals,
      reason: `the exporter skipped the case: ${exported.skipped[0].reason}`,
    });
    emitReport();
    return;
  }
  const shape = scoreExport(TARGET, exported.files);
  if (!shape.passed) {
    const failing = shape.checks.filter((check) => !check.passed).map((check) => `${check.id} (${check.detail})`);
    results.push({
      caseId: entry.caseId,
      status: 'failed',
      signals,
      reason: `the export does not match openrca-2.0's field contract - ${failing.join('; ')}`,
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
      caseId: entry.caseId,
      status: 'failed',
      signals,
      ...(caseScore === undefined ? {} : { score: caseScore }),
      reason: `the export does not score 1.00 under openrca-2.0's published rule (got ${String(caseScore)})`,
    });
    emitReport();
    return;
  }

  const elapsedMs = performance.now() - started;
  const heapMb = process.memoryUsage().heapUsed / 1048576;
  if (heapMb > peakMb) peakMb = heapMb;
  totalMs += elapsedMs;
  results.push({
    caseId: entry.caseId,
    status: 'scored',
    score: caseScore,
    signals,
    steps: causalChain.length,
    stepsWithEvidence: evidence.annotated,
    evidence: evidence.summary,
  });
  console.log(
    `OPENRCA2 PASS ${entry.caseId} signals=${signals} steps=${causalChain.length} ` +
      `evidence=${evidence.annotated} oracle=1.00 heap=${Math.round(heapMb)}MB ms=${Math.round(elapsedMs)}`,
  );
  emitReport();
}

/**
 * Adapt one instance's tables once and score every descriptor that names it.
 *
 * Its own function for the same reason as `roundTripCase`: the adapted texts are
 * hundreds of megabytes on a large instance and must not outlive the instance.
 */
async function roundTripInstance(instance, group) {
  const injectMs = Date.parse(group[0].injectTime);
  const adapted = await adaptInstance(instance, group[0].system, injectMs);
  droppedRows += adapted.droppedRows;
  missingRows += adapted.missingRows;
  for (const entry of group) roundTripCase(entry, adapted);
}

for (const [instance, group] of [...byInstance.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
  await roundTripInstance(instance, group);
}

const scored = results.filter((one) => one.status === 'scored');
const failed = results.filter((one) => one.status === 'failed');
const summary = oracleSummary(scored);
console.log(
  `OPENRCA2 ${scored.length} of ${descriptors.length} case(s) round-tripped at oracle=` +
    `${summary.mean === null ? 'n/a' : Number(summary.mean).toFixed(2)}; ${failed.length} failed`,
);
for (const one of failed) console.log(`OPENRCA2 FAIL ${one.caseId}: ${one.reason}`);
process.exit(failed.length > 0 || scored.length !== descriptors.length ? 1 : 0);
