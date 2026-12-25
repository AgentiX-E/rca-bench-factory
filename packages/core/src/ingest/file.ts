import {
  IR_VERSION,
  MISSING_VALUE_TOKENS,
  SPAN_STATUSES,
  isVocabularyMember,
  normaliseLogSeverity,
  type LogSeverity,
  type SpanStatus,
  type MetricPayload,
  type SignalKind,
  type SignalPayload,
  type TelemetrySignal,
} from '../ir/types.js';
import { telemetrySignalSchema } from '../ir/schema.js';
import { parseTimestamp, TimeParseError, type ParsedTime, type TimeLayout } from '../util/time.js';

/**
 * File ingest: turn flat files (CSV / TSV / JSONL / JSON arrays) into IR signals.
 *
 * Two invariants are enforced, not by convention:
 *   1. Zero silent loss - every non-blank source record is either a validated
 *      `TelemetrySignal` or a quarantine entry with a reason; nothing is dropped.
 *   2. Data problems become quarantine entries, never thrown exceptions. Only a
 *      programmer error (e.g. an unknown format) throws.
 *
 * Timestamps are parsed through `util/time.ts`, so an offset is never guessed:
 * an offset-less value without `assumeOffsetMinutes` is quarantined.
 */

/**
 * The file formats this module can read, declared once.
 *
 * `FileFormat` is derived from this tuple rather than written beside it, for the
 * same reason as `TIME_LAYOUTS` in `util/time.js`: `parseByFormat` below already
 * switches exhaustively over the union and ends in a `never`, so the union cannot
 * drift unobserved -- but the CLI kept its own `readonly string[]` of the same
 * four names, outside that guard, and an addition there was completely silent.
 * Exporting the tuple lets the CLI read it, so the exhaustiveness covers both.
 */
export const FILE_FORMATS = ['csv', 'tsv', 'jsonl', 'json'] as const;

/** File formats this module can read. Derived from `FILE_FORMATS`. */
export type FileFormat = (typeof FILE_FORMATS)[number];

/**
 * The signal kinds a flat file can carry: a deliberate subset of the IR's
 * vocabulary, because a file holds one modality at a time.
 *
 * Written as a narrowing of `SignalKind` rather than as three more string
 * literals, so it cannot keep a member the IR has already dropped.
 */
export type FileSignalKind = Extract<SignalKind, 'metric' | 'log' | 'trace'>;

/**
 * The units a duration column can be in, declared once.
 *
 * A duration column's unit is not inferable from its name: RCAEval's `traces.csv`
 * names its column `duration` and writes microseconds, while the IR -- and every
 * column this project writes -- counts milliseconds. Reading it as milliseconds is
 * a factor of a thousand, which no reader can notice from a plausible-looking
 * number, so the unit is stated by whoever knows it rather than assumed here.
 *
 * Two members is the whole of what the archives in this repository use. A third
 * would be a compile error rather than a silent fallback, because
 * `durationInMilliseconds` switches exhaustively over this union.
 */
export const DURATION_UNITS = ['ms', 'us'] as const;

/** A duration column's unit. Derived from `DURATION_UNITS`. */
export type DurationUnit = (typeof DURATION_UNITS)[number];

/** Column mapping from source column names to IR fields. */
export interface FileLayout {
  timestamp?: string;
  service?: string;
  /**
   * The pod and the node a signal came from, when the file names them.
   *
   * These are resource attributes rather than payload fields, and they are read
   * here for the same reason `service` is: a log table that says which pod
   * emitted a line has said something a per-service table cannot, and the
   * RCAEval RE3 export has two columns for exactly that. Until this layout could
   * name them, those two columns were written empty on every export fed from a
   * file -- in a table whose declared unfilled columns were none, so the export
   * claimed to fill them.
   */
  podName?: string;
  nodeName?: string;
  // metric
  metricName?: string;
  metricValue?: string;
  metricUnit?: string;
  semanticType?: MetricPayload['semanticType'];
  // log
  logBody?: string;
  severity?: string;
  // trace
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  spanName?: string;
  durationMs?: string;
  /** The unit of the column `durationMs` names. Defaults to `ms`. */
  durationUnit?: DurationUnit;
  status?: string;
}

/**
 * The fields a layout must map for its signal kind to be readable at all.
 *
 * One writer, imported by both readers. It used to be two identical tables -- one in `prime.ts`
 * deciding whether `ingestFile` may be called, one in `llm/rulegen.ts` deciding whether a model's
 * answer is accepted -- with nothing holding them together. The two answer different questions
 * about the same fact: "this file cannot be read" and "this mapping is incomplete". A divergence
 * would make a layout the model-side validator accepted refused by ingestion, and the sentence it
 * would print would name a missing column rather than the disagreement between the two tables.
 *
 * The order is the order the messages name them in, so a file missing two required columns reports
 * them in a stable sequence rather than in whatever order the object happened to hold.
 */
export const LAYOUT_REQUIRED_FIELDS: Record<FileSignalKind, readonly (keyof FileLayout)[]> = {
  metric: ['timestamp', 'metricName', 'metricValue'],
  log: ['timestamp', 'logBody'],
  trace: ['timestamp', 'traceId', 'spanId', 'spanName', 'durationMs'],
};

export interface FileIngestOptions {
  format: FileFormat;
  signalKind: FileSignalKind;
  layout: FileLayout;
  /** Defaults to `iso8601`. */
  timeLayout?: TimeLayout;
  /** Required when the source timestamp carries no UTC offset. */
  assumeOffsetMinutes?: number;
  /** Defaults to `,` for csv and `\t` for tsv. */
  delimiter?: string;
  /** Whether the first delimited row is a header. Defaults to `true`. */
  hasHeader?: boolean;
  /** Fallback `service.name` when no service column maps. */
  serviceName?: string;
  /**
   * Spellings the corpus uses for one service, mapped to the name the IR holds.
   *
   * RE2-OB writes `frontendservice` in `traces.csv` and `frontend` in `logs.csv`
   * and in the metric columns of the same case. Three tables, one service, two
   * spellings -- and a reader that passes both through makes two entities, so the
   * attribution that joins a span to the log lines beside it joins nothing. The
   * measured shape: `frontend` is in `container_name` and in every metric column
   * name of `RE2-OB/checkoutservice_cpu/1`, and `frontendservice` is in its spans
   * and nowhere else.
   *
   * It sits here rather than in `FileLayout` because the layout says which column
   * holds a fact and this says what one of the fact's values means. Putting it in
   * the layout made `rulegen`'s `layout[field]` read the map as a column name --
   * a type error, which is the compiler saying the same thing.
   *
   * The map is exact-match and one-way. A name it does not mention is carried
   * unchanged, because which spellings exist is a fact about one corpus: it
   * belongs in the reading plan that corpus declares, not in a rule this module
   * applies to every file it opens.
   */
  serviceAliases?: Readonly<Record<string, string>>;
}

export interface FileParseError {
  /** 1-based source line (or array index for JSON arrays). */
  line: number;
  reason: string;
}

export interface FileQuarantineRecord {
  line: number;
  reason: string;
  record: string;
}

export interface FileIngestResult {
  signals: TelemetrySignal[];
  quarantine: FileQuarantineRecord[];
  /**
   * Records that were read and carried a declared absence instead of a reading.
   *
   * Counted rather than listed because there is nothing to report: the row was
   * understood, its timestamp parsed, its other columns were fine, and one cell
   * said "no reading". Naming them would duplicate the source file, and dropping
   * them into `quarantine` would report a parse failure that did not happen.
   *
   * The count exists so the arithmetic still closes: every non-blank record
   * becomes a signal, a quarantine entry, or one of these. Without it the
   * invariant would read "nothing is lost" while a third of a file's rows left
   * no trace at all.
   */
  missing: number;
}

export interface DelimitedParseResult {
  rows: string[][];
  errors: FileParseError[];
}

export interface JsonlParseResult {
  records: Record<string, unknown>[];
  errors: FileParseError[];
}

/** Internal record carrying its 1-based source line. */
interface ParsedRecord {
  line: number;
  data: Record<string, unknown>;
}

/**
 * Parse CSV/TSV text into rows of cells, honouring quoted fields, escaped quotes
 * (`""`) and multi-line quoted fields. Blank lines are skipped without being
 * counted. An unterminated quote is reported as an error, not thrown.
 */
export function parseDelimited(text: string, delimiter: string): DelimitedParseResult {
  const rows: string[][] = [];
  const walk = delimitedRows(text, delimiter);
  let step = walk.next();
  while (!step.done) {
    rows.push(step.value);
    step = walk.next();
  }
  return { rows, errors: step.value };
}

/**
 * Walk the same table one row at a time, without ever holding it.
 *
 * ## Why a second entry point rather than a second parser
 *
 * The comparison in `score/modalities.ts` reads a corpus table and the export of
 * the same case. On a TrainTicket case that is two tables of ~1.4 million rows,
 * and holding both as arrays of arrays of cells costs **2.1 KB per row** --
 * measured, 809.8 MB for 400,000 rows -- which is about 3 GB for the pair. The
 * round trip's heap budget is 12,288 MB and V8 died at 12,005: the ingest peak
 * (4.1 GB) plus this comparison is what leaves the budget, and the run has never
 * carried one TrainTicket case to the end of a comparison (finding 511).
 *
 * The state machine is here, once, and both entry points are it: a second parser
 * would be a second answer to what a quoted field is, and this repository has
 * paid for that shape twice (findings 204, 316).
 *
 * ## Why a generator and not a callback
 *
 * The comparison walks **two** tables at once -- a `derived` column is checked
 * against the instant on the same row of the other side -- so the caller needs to
 * advance each independently. The `return` value is the error list, because an
 * unterminated quote is only known once the text runs out: a walker that reaches
 * the end reads it back from the final `IteratorReturnResult`, and
 * `parseDelimited` is exactly that walker.
 */
export function* delimitedRows(text: string, delimiter: string): Generator<string[], FileParseError[], void> {
  const errors: FileParseError[] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  let line = 1;
  let rowStartLine = 1;
  let i = 0;
  const n = text.length;

  const isBlankRow = (r: readonly string[]): boolean => r.every((c) => c.trim() === '');

  while (i < n) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      if (ch === '\n' || ch === '\r') {
        cell += '\n';
        line += 1;
        i += 1;
        continue;
      }
      cell += ch;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === delimiter) {
      row.push(cell);
      cell = '';
      i += 1;
      continue;
    }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      cell = '';
      // The row is handed out and then dropped by this frame: the only reference a
      // walker keeps is the one it chooses to keep.
      if (!isBlankRow(row)) yield row;
      row = [];
      line += 1;
      rowStartLine = line;
      i += 1;
      continue;
    }
    cell += ch;
    i += 1;
  }

  if (inQuotes) {
    errors.push({ line: rowStartLine, reason: 'unterminated quoted field' });
  } else if (cell !== '' || row.length > 0) {
    row.push(cell);
    if (!isBlankRow(row)) yield row;
  }

  return errors;
}

/**
 * A file body as the caller holds it: one string, or consecutive chunks of it.
 *
 * Chunks exist because a body can be larger than the longest string a JS engine
 * will build. V8 caps a string at about 512 million characters, and an OpenRCA
 * 2.0 `ts` instance expands to more than six million metric readings -- roughly
 * 550 MB of JSONL, which no single string can hold and no `join` can produce.
 * Chunk boundaries carry no meaning of their own: a record may be split across
 * them, and the JSONL scanner below carries the unfinished line forward.
 */
export type FileBody = string | readonly string[];

/** One scanned JSONL line: either the parsed object or the reason the line was refused. */
type ScannedJsonLine =
  | { line: number; data: Record<string, unknown> }
  | { line: number; reason: string };

/**
 * Scan a JSONL body one line at a time.
 *
 * This is a generator so that reading a body never needs every parsed record at
 * once. The previous form split the whole text into lines and held every parsed
 * object in an array before converting any of them to a signal: a three-million
 * line OpenRCA 2.0 metric table then carried the text, the line slices, the
 * record array and the signals together and exhausted a 2 GB heap before the
 * first reading was built. Streaming keeps one record alive at a time, and the
 * caller may still collect the whole result when it wants to (as `parseJsonl`
 * does).
 *
 * Chunks are scanned in place. Only the tail after the last newline is carried
 * across a seam, so a chunked body costs the chunks themselves and one partial
 * line, never a concatenation of the whole body.
 */
function* scanJsonlChunks(chunks: readonly string[]): Generator<ScannedJsonLine> {
  let line = 0;
  let carry = '';
  const scan = (rawLine: string): ScannedJsonLine | null => {
    line += 1;
    const raw = rawLine.trim();
    if (raw === '') return null;
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      return { line, reason: 'malformed JSON line' };
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return { line, reason: 'JSONL line is not an object' };
    }
    return { line, data: value as Record<string, unknown> };
  };
  for (const chunk of chunks) {
    let start = 0;
    if (carry !== '') {
      const next = chunk.indexOf('\n');
      if (next === -1) {
        carry += chunk;
        continue;
      }
      const scanned = scan(carry + chunk.slice(0, next));
      carry = '';
      if (scanned !== null) yield scanned;
      start = next + 1;
    }
    while (true) {
      const next = chunk.indexOf('\n', start);
      if (next === -1) break;
      const scanned = scan(chunk.slice(start, next));
      if (scanned !== null) yield scanned;
      start = next + 1;
    }
    if (start < chunk.length) carry = chunk.slice(start);
  }
  if (carry !== '') {
    const scanned = scan(carry);
    if (scanned !== null) yield scanned;
  }
}

function scanJsonlLines(text: string): Generator<ScannedJsonLine> {
  return scanJsonlChunks([text]);
}

function parseJsonlLines(text: string): { records: ParsedRecord[]; errors: FileParseError[] } {
  const records: ParsedRecord[] = [];
  const errors: FileParseError[] = [];
  for (const scanned of scanJsonlLines(text)) {
    if ('reason' in scanned) errors.push({ line: scanned.line, reason: scanned.reason });
    else records.push({ line: scanned.line, data: scanned.data });
  }
  return { records, errors };
}

function parseJsonArrayLines(text: string): { records: ParsedRecord[]; errors: FileParseError[] } {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { records: [], errors: [{ line: 1, reason: 'malformed JSON document' }] };
  }
  if (!Array.isArray(value)) {
    return { records: [], errors: [{ line: 1, reason: 'top-level JSON value is not an array' }] };
  }
  const records: ParsedRecord[] = [];
  const errors: FileParseError[] = [];
  value.forEach((item, index) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      errors.push({ line: index + 1, reason: 'array element is not an object' });
      return;
    }
    records.push({ line: index + 1, data: item as Record<string, unknown> });
  });
  return { records, errors };
}

/** Parse one JSON object per non-blank line. */
export function parseJsonl(text: string): JsonlParseResult {
  const { records, errors } = parseJsonlLines(text);
  return { records: records.map((r) => r.data), errors };
}

/** Parse a top-level JSON array of objects. */
export function parseJsonArray(text: string): JsonlParseResult {
  const { records, errors } = parseJsonArrayLines(text);
  return { records: records.map((r) => r.data), errors };
}

function normalizeColumn(name: string): string {
  return name.toLowerCase().replace(/[_\-.@\s]/g, '');
}

const COLUMN_ALIASES = {
  timestamp: ['time', 'timestamp', 'ts', 'datetime', 'time_stamp', '@timestamp', 'date'],
  service: ['service', 'service.name', 'service_name', 'svc', 'cmdb_id', 'app', 'application', 'pod', 'host'],
  podName: ['pod_name', 'podname', 'k8s_pod_name', 'k8s.pod.name'],
  nodeName: ['node_name', 'nodename', 'k8s_node_name', 'k8s.node.name'],
  metricName: ['metric', 'metric_name', 'kpi_name', 'name', 'metricname', 'indicator'],
  metricValue: ['value', 'val', 'metric_value'],
  logBody: ['message', 'msg', 'body', 'log', 'content', 'line', 'text'],
  severity: ['severity', 'level', 'sev', 'log_level', 'loglevel'],
  traceId: ['trace_id', 'traceid', 'trace'],
  spanId: ['span_id', 'spanid', 'span'],
  parentSpanId: ['parent_span_id', 'parentspanid', 'parent_span', 'parentspan'],
  spanName: ['span_name', 'spanname', 'operation', 'operation_name'],
  durationMs: ['duration_ms', 'durationms', 'duration', 'latency_ms', 'latency'],
  status: ['status', 'status_code', 'statuscode'],
} as const;

/**
 * Deterministically infer a column layout from header names. No LLM involved.
 * Returns only the fields whose columns are present; absent fields are omitted.
 *
 * ## What detection cannot decide, and must not try to
 *
 * `time` comes first in the timestamp alias list, and RCAEval's own log and trace
 * tables open with a `time` column that holds `HH:MM` and carry the instant in a
 * *later* column named `timestamp` (ns) or `startTime` (us). Detection picks
 * `time`, `parseTimestamp` refuses `06:22`, and every row of both tables is
 * quarantined -- measured on `RE3-OB/emailservice_f1/1`, 70 076 log rows and
 * 164 920 spans, 0 signals.
 *
 * The aliases are not reordered in response. `time` really is the instant in
 * plenty of files, and putting `timestamp` ahead of it would only move which
 * corpus gets misread. A corpus whose schema is known states its mapping with
 * `FileLayout`; detection is for files whose schema nobody has stated. What the
 * aliases can decide, they decide the same way twice.
 */
export function detectFileLayout(headers: string[], signalKind: FileSignalKind): FileLayout {
  const normalized = headers.map((raw) => ({ raw, norm: normalizeColumn(raw) }));
  const find = (aliases: readonly string[]): string | undefined => {
    const set = new Set(aliases.map(normalizeColumn));
    for (const h of normalized) {
      if (set.has(h.norm)) return h.raw;
    }
    return undefined;
  };

  const layout: FileLayout = {};
  const timestamp = find(COLUMN_ALIASES.timestamp);
  if (timestamp !== undefined) layout.timestamp = timestamp;
  const service = find(COLUMN_ALIASES.service);
  if (service !== undefined) layout.service = service;
  // Resource attributes, so they are found for every kind rather than inside one
  // branch: a pod name is part of where a signal came from, not of what modality
  // it is.
  const podName = find(COLUMN_ALIASES.podName);
  if (podName !== undefined) layout.podName = podName;
  const nodeName = find(COLUMN_ALIASES.nodeName);
  if (nodeName !== undefined) layout.nodeName = nodeName;

  if (signalKind === 'metric') {
    const metricName = find(COLUMN_ALIASES.metricName);
    if (metricName !== undefined) layout.metricName = metricName;
    const metricValue = find(COLUMN_ALIASES.metricValue);
    if (metricValue !== undefined) layout.metricValue = metricValue;
  } else if (signalKind === 'log') {
    const logBody = find(COLUMN_ALIASES.logBody);
    if (logBody !== undefined) layout.logBody = logBody;
    const severity = find(COLUMN_ALIASES.severity);
    if (severity !== undefined) layout.severity = severity;
  } else {
    const traceId = find(COLUMN_ALIASES.traceId);
    if (traceId !== undefined) layout.traceId = traceId;
    const spanId = find(COLUMN_ALIASES.spanId);
    if (spanId !== undefined) layout.spanId = spanId;
    const parentSpanId = find(COLUMN_ALIASES.parentSpanId);
    if (parentSpanId !== undefined) layout.parentSpanId = parentSpanId;
    const spanName = find(COLUMN_ALIASES.spanName);
    if (spanName !== undefined) layout.spanName = spanName;
    const durationMs = find(COLUMN_ALIASES.durationMs);
    if (durationMs !== undefined) layout.durationMs = durationMs;
    const status = find(COLUMN_ALIASES.status);
    if (status !== undefined) layout.status = status;
  }

  return layout;
}

function zip(headers: string[], row: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  headers.forEach((h, i) => {
    out[h] = row[i];
  });
  return out;
}

/**
 * The formats read as one in-memory batch. `jsonl` is not one of them: it is
 * scanned line by line by `scanJsonlLines` inside `ingestFile`, and leaving a
 * `jsonl` arm here would be a branch nothing can reach.
 */
type BatchFileFormat = Exclude<FileFormat, 'jsonl'>;

function parseByFormat(
  text: string,
  options: FileIngestOptions & { format: BatchFileFormat },
): { records: ParsedRecord[]; errors: FileParseError[] } {
  switch (options.format) {
    case 'csv':
    case 'tsv': {
      const delimiter =
        options.format === 'csv' ? (options.delimiter ?? ',') : (options.delimiter ?? '\t');
      const { rows, errors } = parseDelimited(text, delimiter);
      const hasHeader = options.hasHeader ?? true;
      if (hasHeader) {
        const first = rows[0];
        if (first === undefined) return { records: [], errors };
        const records = rows.slice(1).map((row, i) => ({ line: i + 2, data: zip(first, row) }));
        return { records, errors };
      }
      const first = rows[0];
      const colCount = first === undefined ? 0 : first.length;
      const headers = Array.from({ length: colCount }, (_, i) => `col_${i}`);
      const records = rows.map((row, i) => ({ line: i + 1, data: zip(headers, row) }));
      return { records, errors };
    }
    case 'json':
      return parseJsonArrayLines(text);
    default: {
      const never: never = options.format;
      throw new Error(`unsupported format ${String(never)}`);
    }
  }
}

function summarize(record: Record<string, unknown>): string {
  const s = JSON.stringify(record);
  return s.length > 200 ? `${s.slice(0, 200)}...` : s;
}

/**
 * What building a signal out of one record decided.
 *
 * Three outcomes, not two, because a record can be *unreadable* or it can
 * *declare an absence* and those are not the same thing. A `reject` is a cell
 * this reader could not interpret; a `missing` is a cell that says, in the
 * corpus's own vocabulary, that it holds no reading. The first makes the record
 * untrustworthy and it is quarantined with its reason; the second makes the
 * record shorter and it is counted, because dropping it into quarantine would
 * report a parse failure that never happened -- and silently emitting it would
 * put a fabricated number into a series.
 *
 * `missing` is a third outcome rather than a flavour of `reject` so that the
 * distinct handling cannot be lost by an `if (result.ok) ... else ...` written
 * later: the union makes the third case a type error to ignore.
 */
type BuildResult =
  | { ok: true; signal: TelemetrySignal }
  | { ok: false; kind: 'missing' }
  | { ok: false; kind: 'reject'; reason: string };

function asText(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  return s === '' ? undefined : s;
}

/**
 * A duration in the IR's unit, from a column whose unit the layout stated.
 *
 * Exhaustive over `DurationUnit` and ending in nothing: two members, both
 * handled, so a third would fail to compile rather than fall through. The
 * division is float arithmetic, and the exporter multiplies back -- `4330` us
 * becomes `4.33` ms and `4330` us again, exact for every value under 2^53/1000,
 * which is every span duration that has ever been recorded.
 */
function durationInMilliseconds(value: number, unit: DurationUnit | undefined): number {
  switch (unit ?? 'ms') {
    case 'ms':
      return value;
    case 'us':
      return value / 1000;
  }
}

function buildSignal(record: Record<string, unknown>, options: FileIngestOptions): BuildResult {
  const { layout, signalKind } = options;
  const get = (col: string | undefined): unknown => (col === undefined ? undefined : record[col]);

  const rawTs = asText(get(layout.timestamp));
  if (rawTs === undefined) {
    return { ok: false, kind: 'reject', reason: `missing required column '${layout.timestamp ?? '(none)'}' (timestamp)` };
  }
  let parsed: ParsedTime;
  try {
    parsed = parseTimestamp(rawTs, options.timeLayout ?? 'iso8601', options.assumeOffsetMinutes);
  } catch (e) {
    // `parseTimestamp` throws `TimeParseError` exclusively (see its contract),
    // so the cast below is safe and avoids an unreachable `instanceof` branch.
    return { ok: false, kind: 'reject', reason: `timestamp parse failed: ${(e as TimeParseError).message}` };
  }

  const rawService = asText(get(layout.service));
  const declaredName = rawService ?? options.serviceName;
  if (declaredName === undefined || declaredName === '') {
    return {
      ok: false,
      kind: 'reject',
      reason: `missing service name (column '${layout.service ?? '(none)'}' or options.serviceName)`,
    };
  }
  // The fallback `options.serviceName` goes through the map too: it is the same
  // kind of claim about the same corpus, and a plan that renamed its spans but not
  // its fallback would split the service again from the other side.
  const serviceName = options.serviceAliases?.[declaredName] ?? declaredName;

  let payload: SignalPayload;
  if (signalKind === 'metric') {
    const name = asText(get(layout.metricName));
    if (name === undefined) {
      return { ok: false, kind: 'reject', reason: `missing required column '${layout.metricName ?? '(none)'}' (metric name)` };
    }
    const rawValue = asText(get(layout.metricValue));
    if (rawValue === undefined) {
      return { ok: false, kind: 'reject', reason: `missing required column '${layout.metricValue ?? '(none)'}' (metric value)` };
    }
    // A declared absence is a statement about the corpus, not a cell we failed to
    // read, so it is separated from the rejection below by the token rather than
    // by `Number.isFinite`. Widening to "anything non-finite" would accept `oops`
    // as well, which is why the vocabulary is consulted first and the numeric
    // check second -- see `MISSING_VALUE_TOKENS`.
    if (isVocabularyMember(MISSING_VALUE_TOKENS, rawValue)) {
      return { ok: false, kind: 'missing' };
    }
    const value = Number(rawValue);
    if (!Number.isFinite(value)) {
      return { ok: false, kind: 'reject', reason: `metric value '${rawValue}' is not a finite number` };
    }
    const unit = asText(get(layout.metricUnit));
    const metric: MetricPayload = {
      kind: 'metric',
      name,
      value,
      ...(unit !== undefined ? { unit } : {}),
      ...(layout.semanticType !== undefined ? { semanticType: layout.semanticType } : {}),
    };
    payload = metric;
  } else if (signalKind === 'log') {
    // An empty cell is a *body*, not an absence, and this branch used to say
    // otherwise: `asText` folds `''` into `undefined`, and the sentence it produced
    // -- `missing required column 'message' (log body)` -- named a column that was
    // there. The cost was measured on the corpus: `RE2-SS/carts_cpu/1` has 86,592
    // log rows of which 1,572 carry an empty message, so the round trip exported
    // 85,020 and reported the difference as rows it had lost. The three other log
    // readers in this package (`loki`, `elasticsearch`, `clickhouse`) all emit
    // `body: ''` for an empty line, which is what `LogPayload.body: string` is for --
    // a line with no text is still a line, at an instant, on a service.
    //
    // What stays a rejection is the two facts that made the sentence true: a layout
    // that names no body column, and a record without one. They are distinguishable
    // here only because the cell is read without `asText`.
    const rawBody = get(layout.logBody);
    if (rawBody === undefined || rawBody === null) {
      return { ok: false, kind: 'reject', reason: `missing required column '${layout.logBody ?? '(none)'}' (log body)` };
    }
    const body = String(rawBody).trim();
    const rawSeverity = asText(get(layout.severity));
    let severityText: LogSeverity | undefined;
    if (rawSeverity !== undefined) {
      const normalised = normaliseLogSeverity(rawSeverity);
      if (normalised === undefined) {
        return { ok: false, kind: 'reject', reason: `invalid severity '${rawSeverity}'` };
      }
      severityText = normalised;
    }
    payload = { kind: 'log', body, ...(severityText !== undefined ? { severityText } : {}) };
  } else {
    const traceId = asText(get(layout.traceId));
    if (traceId === undefined) {
      return { ok: false, kind: 'reject', reason: `missing required column '${layout.traceId ?? '(none)'}' (trace id)` };
    }
    const spanId = asText(get(layout.spanId));
    if (spanId === undefined) {
      return { ok: false, kind: 'reject', reason: `missing required column '${layout.spanId ?? '(none)'}' (span id)` };
    }
    const spanName = asText(get(layout.spanName));
    if (spanName === undefined) {
      return { ok: false, kind: 'reject', reason: `missing required column '${layout.spanName ?? '(none)'}' (span name)` };
    }
    const rawDuration = asText(get(layout.durationMs));
    if (rawDuration === undefined) {
      return { ok: false, kind: 'reject', reason: `missing required column '${layout.durationMs ?? '(none)'}' (span duration)` };
    }
    const rawDurationValue = Number(rawDuration);
    if (!Number.isFinite(rawDurationValue) || rawDurationValue < 0) {
      return { ok: false, kind: 'reject', reason: `span duration '${rawDuration}' is not a non-negative number` };
    }
    const durationMs = durationInMilliseconds(rawDurationValue, layout.durationUnit);
    const parentSpanId = asText(get(layout.parentSpanId));
    const rawStatus = asText(get(layout.status));
    let status: SpanStatus | undefined;
    if (rawStatus !== undefined) {
      const upper = rawStatus.toUpperCase();
      if (!isVocabularyMember(SPAN_STATUSES, upper)) {
        return { ok: false, kind: 'reject', reason: `invalid span status '${rawStatus}'` };
      }
      status = upper;
    }
    payload = {
      kind: 'trace',
      traceId,
      spanId,
      ...(parentSpanId !== undefined ? { parentSpanId } : {}),
      spanName,
      durationMs,
      ...(status !== undefined ? { status } : {}),
    };
  }

  // Where the signal came from, in the IR's own resource vocabulary. The pod and
  // the node are added only when the file names them: an empty string here would
  // be a claim that the source said the pod is nameless.
  const podName = asText(get(layout.podName));
  const nodeName = asText(get(layout.nodeName));
  const signal: TelemetrySignal = {
    irVersion: IR_VERSION,
    resource: {
      'service.name': serviceName,
      ...(podName !== undefined ? { 'k8s.pod.name': podName } : {}),
      ...(nodeName !== undefined ? { 'k8s.node.name': nodeName } : {}),
    },
    timestamp: parsed.isoUtc,
    rawOffsetMinutes: parsed.offsetMinutes,
    signal: signalKind,
    payload,
  };

  const check = telemetrySignalSchema.safeParse(signal);
  if (!check.success) {
    // A failed zod parse always carries at least one issue, so the non-null
    // assertion is guaranteed by the zod contract.
    const issue = check.error.issues[0]!;
    return { ok: false, kind: 'reject', reason: `schema validation failed: ${issue.message}` };
  }
  return { ok: true, signal };
}

/** Ingest a flat file into IR signals with zero silent loss. */
export function ingestFile(text: FileBody, options: FileIngestOptions): FileIngestResult {
  const { format } = options;
  if (format === 'jsonl') {
    // Parsed lines become signals as they are scanned. Parse errors are kept
    // apart until the end so the quarantine order does not change: every parse
    // error first, then every rejected record, both in line order.
    const signals: TelemetrySignal[] = [];
    const parseErrors: FileQuarantineRecord[] = [];
    const rejected: FileQuarantineRecord[] = [];
    let missing = 0;
    for (const scanned of scanJsonlChunks(typeof text === 'string' ? [text] : text)) {
      if ('reason' in scanned) {
        parseErrors.push({ line: scanned.line, reason: scanned.reason, record: '' });
        continue;
      }
      const result = buildSignal(scanned.data, options);
      if (result.ok) {
        signals.push(result.signal);
      } else if (result.kind === 'missing') {
        missing += 1;
      } else {
        rejected.push({ line: scanned.line, reason: result.reason, record: summarize(scanned.data) });
      }
    }
    return { signals, quarantine: [...parseErrors, ...rejected], missing };
  }

  // Batch formats are one document or one header-led table, with no line
  // protocol a seam could respect, so chunks are joined back into that document.
  const body = typeof text === 'string' ? text : text.join('');
  const { records, errors } = parseByFormat(body, { ...options, format });
  const signals: TelemetrySignal[] = [];
  const quarantine: FileQuarantineRecord[] = [];
  let missing = 0;

  for (const e of errors) {
    quarantine.push({ line: e.line, reason: e.reason, record: '' });
  }
  for (const rec of records) {
    const result = buildSignal(rec.data, options);
    if (result.ok) {
      signals.push(result.signal);
    } else if (result.kind === 'missing') {
      // Counted, not quarantined. See `FileIngestResult.missing`: the record was
      // read successfully and one cell declared an absence, so reporting it as a
      // rejection would be a false statement about the corpus.
      missing += 1;
    } else {
      quarantine.push({ line: rec.line, reason: result.reason, record: summarize(rec.data) });
    }
  }

  return { signals, quarantine, missing };
}
