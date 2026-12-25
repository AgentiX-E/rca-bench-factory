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

import { closeSync, createReadStream, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, renameSync, writeFileSync, writeSync } from 'node:fs';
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

/**
 * The header every adapted metric table is written with.
 *
 * All three systems' metric tables -- wide or long, whatever their own columns
 * are called -- become this one long table, so the ingest reads one layout for
 * every system (finding 763). `node` carries the node a long table names
 * (`bomc_id` in Telecom); it is empty when the table names none.
 */
const APP_HEADER = 'timestamp,service,metric,value,node';
const TRACE_HEADER = 'timestamp,trace_id,span_id,parent_span_id,service,span_name,duration_ms,status';
const LOG_HEADER = 'timestamp,service,message';

/**
 * How each OpenRCA 1.0 system spells its tables.
 *
 * The three systems do not share a telemetry schema (finding 762): Telecom's
 * metric tables are `serviceName,startTime,...` wide and
 * `itemid,name,bomc_id,timestamp,value,cmdb_id` long; Market's are
 * `service,timestamp,...` wide and `timestamp,cmdb_id,kpi_name,value` long;
 * Bank's wide `metric_app` is `timestamp,rr,sr,cnt,mrt,tc` with the service in
 * `tc`, and its long table is Market's shape. Traces differ too: Bank's carries
 * no span name and no status column, and its 2021_03_12 date writes epoch
 * milliseconds where every other Bank table writes seconds.
 *
 * A wide row has one reading per numeric column, so it is written out as that
 * many long rows; the zero-loss check counts the rows of the adapted files --
 * which is why it does not divide by anything.
 *
 * The span name Bank's trace does not publish is the literal `unknown`, not a
 * name derived from an id: the corpus says nothing about the operation, and
 * `unknown` is the vocabulary this repository already uses for an absent type.
 */
const SCHEMAS = {
  Telecom: {
    wideMetrics: {
      'metric_app.csv': {
        time: 'startTime',
        service: 'serviceName',
        readings: ['avg_time', 'num', 'succee_num', 'succee_rate'],
      },
    },
    longMetric: { time: 'timestamp', service: 'cmdb_id', metric: 'name', value: 'value', node: 'bomc_id' },
    log: null,
    trace: {
      time: 'startTime',
      traceId: 'traceId',
      spanId: 'id',
      parentSpanId: 'pid',
      service: 'cmdb_id',
      durationMs: 'elapsedTime',
      spanName: (row, at) => {
        const callType = at('callType') ?? '';
        const dsName = at('dsName') ?? '';
        return dsName === '' ? callType : `${callType}:${dsName}`;
      },
      status: (row, at) => (at('success') === 'True' ? 'OK' : 'ERROR'),
    },
  },
  Market: {
    wideMetrics: {
      'metric_service.csv': { time: 'timestamp', service: 'service', readings: ['rr', 'sr', 'mrt', 'count'] },
    },
    longMetric: { time: 'timestamp', service: 'cmdb_id', metric: 'kpi_name', value: 'value' },
    log: { time: 'timestamp', service: 'cmdb_id', body: 'value' },
    trace: {
      time: 'timestamp',
      traceId: 'trace_id',
      spanId: 'span_id',
      parentSpanId: 'parent_span',
      service: 'cmdb_id',
      durationMs: 'duration',
      spanName: (_row, at) => at('operation_name') ?? '',
      status: (_row, at) => marketStatus(at('status_code')),
    },
  },
  Bank: {
    wideMetrics: {
      'metric_app.csv': { time: 'timestamp', service: 'tc', readings: ['rr', 'sr', 'cnt', 'mrt'] },
    },
    longMetric: { time: 'timestamp', service: 'cmdb_id', metric: 'kpi_name', value: 'value' },
    log: { time: 'timestamp', service: 'cmdb_id', body: 'value' },
    trace: {
      time: 'timestamp',
      traceId: 'trace_id',
      spanId: 'span_id',
      parentSpanId: 'parent_id',
      service: 'cmdb_id',
      durationMs: 'duration',
      spanName: () => 'unknown',
      status: () => '',
    },
  },
};

const schema = SCHEMAS[system];
if (schema === undefined) {
  fail(`no telemetry schema for system '${system}'; OpenRCA 1.0 publishes Telecom, Market and Bank`);
}

/**
 * Split one CSV line into cells, honouring RFC 4180 quoting.
 *
 * Market's `metric_mesh.csv` and Bank's `metric_container.csv` quote a metric
 * name that contains a comma (`"istio_tcp_sent_bytes.UF,URX"`), so a plain
 * `split(',')` shifts every later column by one. Quoted fields in the tables
 * read here never span a line; a log table's quoted body can, and is one more
 * reason the adapter does not read them yet (O-150).
 */
function cells(line) {
  const text = line.endsWith('\r') ? line.slice(0, -1) : line;
  if (!text.includes('"')) return text.split(',');
  const out = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
          continue;
        }
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === '') {
      quoted = true;
    } else if (ch === ',') {
      out.push(cell);
      cell = '';
    } else {
      cell += ch;
    }
  }
  out.push(cell);
  return out;
}

/** One cell as a CSV field, quoted when it would otherwise split the row. */
function cellText(value) {
  const text = value === undefined ? '' : String(value);
  if (!/[",\n\r]/.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * A streaming RFC 4180 record parser.
 *
 * `cells` splits one physical line and is enough for the metric and trace
 * tables, whose fields never span a line. A log table's quoted body can: the
 * `value` column carries multi-line text and doubled quotes, so a line-at-a-time
 * reader splits one record into several and reads the rest as garbage. This
 * state machine yields records as their terminating newline arrives, across
 * arbitrary read chunks, so a log table whose day is 3 GB is never held in
 * memory. `push` consumes a chunk and yields the records it completed; `end`
 * yields the last record and refuses an unterminated quote.
 *
 * A CR or CRLF inside a quoted field becomes one LF: the IR reader normalises
 * both to `\n`, and writing a CRLF pair through would be read back as two
 * breaks instead of one.
 */
function csvRecordParser() {
  let field = '';
  let fields = [];
  let inQuotes = false;
  let afterQuote = false;
  let pendingCR = false;
  let quotedCR = false;

  return {
    *push(chunk) {
      for (let i = 0; i < chunk.length; i += 1) {
        const ch = chunk[i];
        if (inQuotes) {
          if (afterQuote) {
            afterQuote = false;
            if (ch === '"') {
              field += '"';
              continue;
            }
            inQuotes = false;
            i -= 1;
            continue;
          }
          if (quotedCR) {
            quotedCR = false;
            field += '\n';
            if (ch === '\n') continue;
            i -= 1;
            continue;
          }
          if (ch === '"') {
            afterQuote = true;
            continue;
          }
          if (ch === '\r') {
            quotedCR = true;
            continue;
          }
          if (ch === '\n') {
            field += '\n';
            continue;
          }
          field += ch;
          continue;
        }
        if (pendingCR) {
          pendingCR = false;
          if (ch === '\n') continue;
        }
        if (ch === '"' && field === '') {
          inQuotes = true;
          continue;
        }
        if (ch === ',') {
          fields.push(field);
          field = '';
          continue;
        }
        if (ch === '\r' || ch === '\n') {
          if (ch === '\r') pendingCR = true;
          fields.push(field);
          field = '';
          yield fields;
          fields = [];
          continue;
        }
        field += ch;
      }
    },
    *end() {
      if (inQuotes || afterQuote) throw new Error('unterminated quoted field');
      if (quotedCR) {
        quotedCR = false;
        field += '\n';
      }
      if (field !== '' || fields.length > 0) {
        fields.push(field);
        yield fields;
        fields = [];
        field = '';
      }
    },
  };
}

/** True for a record that holds only empty or whitespace-only cells. */
function blankRecord(record) {
  return record.every((cell) => cell.trim() === '');
}

/**
 * Yield the non-blank records of a CSV file without reading the file whole.
 *
 * Reads 64 KiB at a time: large enough that a per-character state machine is
 * not dominated by syscalls, small enough that a 3 GB table costs no more than
 * the chunk. A record whose quoted body crosses a chunk boundary is completed
 * from the parser's carried state.
 */
async function* csvRecords(path) {
  const parser = csvRecordParser();
  const stream = createReadStream(path, { encoding: 'utf8', highWaterMark: 64 * 1024 });
  for await (const chunk of stream) {
    for (const record of parser.push(chunk)) {
      if (!blankRecord(record)) yield record;
    }
  }
  for (const record of parser.end()) {
    if (!blankRecord(record)) yield record;
  }
}

/** Count the data records in an adapted CSV text, header excluded. */
function countCsvRecords(text) {
  const parser = csvRecordParser();
  let seenHeader = false;
  let count = 0;
  const visit = (record) => {
    if (blankRecord(record)) return;
    if (!seenHeader) {
      seenHeader = true;
      return;
    }
    count += 1;
  };
  for (const record of parser.push(text)) visit(record);
  for (const record of parser.end()) visit(record);
  return count;
}

/**
 * Epoch milliseconds from a cell that may hold seconds or milliseconds.
 *
 * Bank's `2021_03_12` trace table writes milliseconds (13 digits) while its
 * other dates and its metric tables write seconds (10 digits). The magnitude
 * separates them: 10^11 ms is 1973, so a reading below it cannot be a
 * millisecond epoch these tables could be writing.
 */
function epochMs(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return NaN;
  return value < 1e11 ? value * 1000 : value;
}

/**
 * The IR status a Market trace `status_code` means.
 *
 * Market mixes rpc, http and db spans in one table, so the column holds `0`
 * (rpc success), `200` (http success), `Ok`/`OK` (db), and gRPC error codes
 * (`1`, `13`, `14`). Zero and 200 are OK, any other integer is ERROR, and a
 * cell this rule does not recognise is left unset rather than guessed.
 */
function marketStatus(raw) {
  const text = (raw ?? '').trim();
  if (text === '') return '';
  if (text.toLowerCase() === 'ok') return 'OK';
  if (/^\d+$/.test(text)) return text === '0' || text === '200' ? 'OK' : 'ERROR';
  return '';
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
  const writers = new Map();
  const tableRows = {};
  /** The header each table's adapted file opens with. */
  const headers = new Map();
  /** Flush a writer's accumulated lines in one system call. */
  const flush = (writer) => {
    if (writer.pending.length > 0) {
      writeSync(writer.fd, writer.pending.join(''));
      writer.pending.length = 0;
      writer.size = 0;
    }
  };

  // One buffered append per byte, not one write per row: a day's log tables
  // keep a hundred thousand rows and more per case, and a per-row write on
  // thirty open files spent most of the pass in the thread pool.
  const writerFor = (caseId, table) => {
    const key = `${caseId}\u0000${table}`;
    let writer = writers.get(key);
    if (writer === undefined) {
      const caseDir = join(workDir, caseId);
      mkdirSync(caseDir, { recursive: true });
      writer = { fd: openSync(join(caseDir, table), 'w'), pending: [], size: 0 };
      const header = headers.get(table);
      if (header !== undefined) {
        writer.pending.push(`${header}\n`);
        writer.size += header.length + 1;
      }
      writers.set(key, writer);
    }
    return writer;
  };

  const writeLine = (caseId, table, line) => {
    const writer = writerFor(caseId, table);
    writer.pending.push(`${line}\n`);
    writer.size += line.length + 1;
    if (writer.size >= 1 << 20) flush(writer);
  };

  const metricDir = join(dateDir, 'metric');
  const metricFiles = existsSync(metricDir) ? readdirSync(metricDir).filter((name) => name.endsWith('.csv')).sort() : [];

  for (const file of metricFiles) {
    const wide = Object.prototype.hasOwnProperty.call(schema.wideMetrics, file);
    const spec = wide ? schema.wideMetrics[file] : schema.longMetric;
    const rows = { total: 0, kept: 0, dropped: 0 };
    const rl = createInterface({ input: createReadStream(join(metricDir, file)), crlfDelay: Infinity });
    let index = null;
    let timeIndex = -1;
    for await (const line of rl) {
      if (line.trim() === '') continue;
      if (index === null) {
        index = headerIndex(line);
        timeIndex = indexOf(index, spec.time);
        if (timeIndex === -1) fail(`${date}/${file}: no '${spec.time}' column`);
        const required = wide ? [spec.service, ...spec.readings] : [spec.service, spec.metric, spec.value];
        for (const column of required) {
          if (indexOf(index, column) === -1) fail(`${date}/${file}: no '${column}' column`);
        }
        headers.set(file, APP_HEADER);
        continue;
      }
      rows.total += 1;
      const row = cells(line);
      const ts = epochMs(row[timeIndex]);
      if (!Number.isFinite(ts)) continue;
      // Every case whose window covers the row gets it: two faults can fall in
      // the same half-hour (Market's task_3 asks about two failures in one
      // window), and `find` would hand every row to the first of them and leave
      // the rest with an empty slice.
      const hits = windows.filter((one) => ts >= one.startMs && ts < one.endMs);
      if (hits.length === 0) continue;
      rows.kept += 1;
      if (wide) {
        const service = row[indexOf(index, spec.service)];
        for (const metric of spec.readings) {
          const written = [ts, cellText(service), cellText(metric), cellText(row[indexOf(index, metric)]), ''].join(',');
          for (const hit of hits) writeLine(hit.caseId, file, written);
        }
      } else {
        const written = [
          ts,
          cellText(row[indexOf(index, spec.service)]),
          cellText(row[indexOf(index, spec.metric)]),
          cellText(row[indexOf(index, spec.value)]),
          spec.node === undefined ? '' : cellText(row[indexOf(index, spec.node)]),
        ].join(',');
        for (const hit of hits) writeLine(hit.caseId, file, written);
      }
    }
    tableRows[file] = rows;
  }

  const traceDir = join(dateDir, 'trace');
  const traceFiles = existsSync(traceDir) ? readdirSync(traceDir).filter((name) => name.endsWith('.csv')).sort() : [];
  const traceSpec = schema.trace;
  for (const file of traceFiles) {
    const rows = { total: 0, kept: 0, dropped: 0 };
    const rl = createInterface({ input: createReadStream(join(traceDir, file)), crlfDelay: Infinity });
    let index = null;
    let timeIndex = -1;
    for await (const line of rl) {
      if (line.trim() === '') continue;
      if (index === null) {
        index = headerIndex(line);
        timeIndex = indexOf(index, traceSpec.time);
        if (timeIndex === -1) fail(`${date}/${file}: no '${traceSpec.time}' column`);
        for (const column of [traceSpec.traceId, traceSpec.spanId, traceSpec.service, traceSpec.durationMs]) {
          if (indexOf(index, column) === -1) fail(`${date}/${file}: no '${column}' column`);
        }
        headers.set(file, TRACE_HEADER);
        continue;
      }
      rows.total += 1;
      const row = cells(line);
      const ts = epochMs(row[timeIndex]);
      if (!Number.isFinite(ts)) continue;
      const hits = windows.filter((one) => ts >= one.startMs && ts < one.endMs);
      if (hits.length === 0) continue;
      const at = (name) => row[indexOf(index, name)];
      // A span without a source component has no entity to attribute it to: the
      // IR's trace signal requires a service, and the ingest quarantines the row
      // that has none. The corpus has such spans -- Telecom's `CSF` and
      // `FlyRemote` rows carry an empty `cmdb_id` and no `dsName` -- so they are
      // dropped here and counted, rather than written and quarantined later
      // (finding 761). Naming them after a placeholder would invent an entity.
      if ((at(traceSpec.service) ?? '') === '') {
        rows.dropped += 1;
        continue;
      }
      rows.kept += 1;
      const written = [
        ts,
        cellText(at(traceSpec.traceId)),
        cellText(at(traceSpec.spanId)),
        traceSpec.parentSpanId === undefined ? '' : cellText(at(traceSpec.parentSpanId)),
        cellText(at(traceSpec.service)),
        cellText(traceSpec.spanName(row, at)),
        cellText(at(traceSpec.durationMs)),
        cellText(traceSpec.status(row, at)),
      ].join(',');
      for (const hit of hits) writeLine(hit.caseId, file, written);
    }
    tableRows[file] = rows;
  }

  const logDir = join(dateDir, 'log');
  const logFiles = existsSync(logDir) ? readdirSync(logDir).filter((name) => name.endsWith('.csv')).sort() : [];
  const logSpec = schema.log;
  for (const file of logFiles) {
    if (logSpec === null) fail(`${date}/${file}: system '${system}' declares no log schema`);
    const rows = { total: 0, kept: 0, dropped: 0 };
    let index = null;
    let timeIndex = -1;
    try {
      for await (const record of csvRecords(join(logDir, file))) {
        if (index === null) {
          index = new Map(record.map((name, column) => [name.trim(), column]));
          timeIndex = indexOf(index, logSpec.time);
          for (const column of [logSpec.time, logSpec.service, logSpec.body]) {
            if (indexOf(index, column) === -1) fail(`${date}/${file}: no '${column}' column`);
          }
          headers.set(file, LOG_HEADER);
          continue;
        }
        rows.total += 1;
        const ts = epochMs(record[timeIndex]);
        if (!Number.isFinite(ts)) continue;
        const hits = windows.filter((one) => ts >= one.startMs && ts < one.endMs);
        if (hits.length === 0) continue;
        const service = record[indexOf(index, logSpec.service)] ?? '';
        // A log line with no source component has no entity to attribute it to,
        // exactly as a span without one: the ingest would quarantine it, so it is
        // counted here rather than written and refused later.
        if (service === '') {
          rows.dropped += 1;
          continue;
        }
        rows.kept += 1;
        const written = [ts, cellText(service), cellText(record[indexOf(index, logSpec.body)])].join(',');
        for (const hit of hits) writeLine(hit.caseId, file, written);
      }
    } catch (error) {
      fail(`${date}/${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
    tableRows[file] = rows;
  }

  for (const writer of writers.values()) {
    flush(writer);
    closeSync(writer.fd);
  }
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
    if (name.startsWith('log_')) {
      return {
        path,
        format: 'csv',
        signalKind: 'log',
        layout: {
          timestamp: 'timestamp',
          service: 'service',
          logBody: 'message',
        },
        timeLayout: 'unix_ms',
      };
    }
    return {
      path,
      format: 'csv',
      signalKind: 'metric',
      layout: {
        timestamp: 'timestamp',
        service: 'service',
        metricName: 'metric',
        metricValue: 'value',
        nodeName: 'node',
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
    const kind = name.startsWith('trace_') ? 'trace' : name.startsWith('log_') ? 'log' : 'metric';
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
    // files are already long tables, so every data row is one signal. Counted
    // with the record parser, not by newlines: an adapted log row may carry a
    // quoted body with newlines inside it.
    let expectedSignals = 0;
    for (const path of paths) {
      expectedSignals += countCsvRecords(files[path]);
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
