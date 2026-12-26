import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
  delimitedRows,
  detectFileLayout,
  ingestFile,
  parseDelimited,
  parseJsonArray,
  parseJsonl,
} from '../src/ingest/file.js';
import type { FileIngestOptions, FileLayout } from '../src/ingest/file.js';

/**
 * File ingest tests.
 *
 * Every fixture is a real, hand-written source string (no mocks, no generated
 * stubs). The suite asserts the two non-negotiable ingest invariants:
 *   1. zero silent loss - every source record is either a signal or a quarantine
 *      entry, never dropped;
 *   2. data problems become quarantine entries, never thrown exceptions.
 */

describe('parseDelimited', () => {
  it('splits a simple CSV into rows of cells', () => {
    const { rows, errors } = parseDelimited('a,b\n1,2\n3,4\n', ',');
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
  });

  it('keeps commas and escaped quotes inside quoted cells', () => {
    const { rows, errors } = parseDelimited('name,msg\norder,"a, b"\ncart,"say ""hi"""\n', ',');
    expect(errors).toEqual([]);
    expect(rows[1]).toEqual(['order', 'a, b']);
    expect(rows[2]).toEqual(['cart', 'say "hi"']);
  });

  it('supports a multi-line quoted cell', () => {
    const { rows, errors } = parseDelimited('id,msg\n1,"line1\nline2"\n2,ok\n', ',');
    expect(errors).toEqual([]);
    expect(rows[1]).toEqual(['1', 'line1\nline2']);
    expect(rows[2]).toEqual(['2', 'ok']);
  });

  it('uses the tab delimiter for TSV', () => {
    const { rows } = parseDelimited('a\tb\n1\t2\n', '\t');
    expect(rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('skips entirely blank lines without counting them', () => {
    const { rows, errors } = parseDelimited('a,b\n\n1,2\n   \n', ',');
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('skips a whitespace-only last line that carries no trailing newline', () => {
    // The tail of the text is flushed through its own branch: a last line of spaces
    // with no newline still reaches the yield point, and it is blank all the same.
    const { rows, errors } = parseDelimited('a,b\n1,2\n   ', ',');
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('reports an unterminated quote as a parse error with its line number', () => {
    const { rows, errors } = parseDelimited('a,b\n1,"unterminated\n', ',');
    expect(rows).toEqual([['a', 'b']]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ line: 2 });
    expect(errors[0]?.reason).toMatch(/unterminated/i);
  });

  it('returns no rows and no errors for empty input', () => {
    expect(parseDelimited('', ',')).toEqual({ rows: [], errors: [] });
  });
});

describe('delimitedRows', () => {
  /** Everything one fixture says, read through both entry points. */
  const throughBoth = (text: string, delimiter = ','): { rows: string[][]; errors: unknown[] } => {
    const collected = parseDelimited(text, delimiter);
    const walked: string[][] = [];
    const walk = delimitedRows(text, delimiter);
    let step = walk.next();
    while (!step.done) {
      walked.push(step.value);
      step = walk.next();
    }
    // The two entry points are one state machine, so they must not be able to
    // disagree about a single fixture -- which is the only thing that makes the
    // second one a repair rather than a second parser.
    expect(walked).toEqual(collected.rows);
    expect(step.value).toEqual(collected.errors);
    return collected;
  };

  it('reads a simple CSV exactly as the collecting entry point does', () => {
    expect(throughBoth('a,b\n1,2\n3,4\n').rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
  });

  it('agrees on quoted commas, escaped quotes and a multi-line cell', () => {
    const read = throughBoth('name,msg\norder,"a, b"\ncart,"say ""hi"""\nid,"line1\nline2"\n');
    expect(read.rows[1]).toEqual(['order', 'a, b']);
    expect(read.rows[2]).toEqual(['cart', 'say "hi"']);
    expect(read.rows[3]).toEqual(['id', 'line1\nline2']);
  });

  it('agrees on blank lines, a tab delimiter and a CRLF pair', () => {
    expect(throughBoth('a,b\n\n1,2\n   \n').rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(throughBoth('a\tb\n1\t2\n', '\t').rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(throughBoth('a,b\r\n1,2\r\n').rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('yields the rows of an unterminated quote and returns the error at the end', () => {
    // The error arrives with the last `next()`, not before it: the walker cannot
    // know the text ran out until it has.
    const read = throughBoth('a,b\n1,"unterminated\n');
    expect(read.rows).toEqual([['a', 'b']]);
    expect(read.errors).toHaveLength(1);
  });

  it('walks empty text to nothing, and says so through the same two channels', () => {
    expect(throughBoth('')).toEqual({ rows: [], errors: [] });
  });

  it('keeps two walks over one string independent', () => {
    // The state machine holds no module state: a second walk of the same text must
    // see the same rows, which a shared cursor would break.
    const text = 'a,b\n1,2\n';
    const first = delimitedRows(text, ',');
    const second = delimitedRows(text, ',');
    expect(first.next().value).toEqual(['a', 'b']);
    expect(second.next().value).toEqual(['a', 'b']);
    expect(first.next().value).toEqual(['1', '2']);
    expect(second.next().value).toEqual(['1', '2']);
  });
});

describe('parseJsonl', () => {
  it('parses one object per non-blank line', () => {
    const { records, errors } = parseJsonl('{"a":1}\n{"a":2}\n\n');
    expect(errors).toEqual([]);
    expect(records).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('reports a malformed line with its 1-based line number', () => {
    const { records, errors } = parseJsonl('{"a":1}\nnot-json\n{"a":3}\n');
    expect(records).toHaveLength(2);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ line: 2 });
  });

  it('rejects a line whose JSON value is not an object', () => {
    const { records, errors } = parseJsonl('{"a":1}\n[1,2]\n');
    expect(records).toEqual([{ a: 1 }]);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.reason).toMatch(/object/i);
  });
});

describe('parseJsonArray', () => {
  it('parses a top-level array of objects', () => {
    const { records, errors } = parseJsonArray('[{"a":1},{"a":2}]');
    expect(errors).toEqual([]);
    expect(records).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('reports a non-array document as an error', () => {
    const { records, errors } = parseJsonArray('{"a":1}');
    expect(records).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.reason).toMatch(/array/i);
  });

  it('accepts an empty array', () => {
    expect(parseJsonArray('[]')).toEqual({ records: [], errors: [] });
  });
});

describe('detectFileLayout', () => {
  it('detects a metric layout from common column names', () => {
    const layout = detectFileLayout(['timestamp', 'service', 'metric_name', 'value'], 'metric');
    expect(layout).toMatchObject({ timestamp: 'timestamp', service: 'service', metricName: 'metric_name', metricValue: 'value' });
  });

  it('detects a log layout from common column names', () => {
    const layout = detectFileLayout(['@timestamp', 'level', 'message'], 'log');
    expect(layout).toMatchObject({ timestamp: '@timestamp', severity: 'level', logBody: 'message' });
  });

  it('detects a trace layout from common column names', () => {
    const layout = detectFileLayout(['time', 'trace_id', 'span_id', 'span_name', 'duration_ms'], 'trace');
    expect(layout).toMatchObject({ timestamp: 'time', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' });
  });

  it('omits a field when no matching column exists', () => {
    const layout = detectFileLayout(['timestamp', 'metric', 'value'], 'metric');
    expect(layout.service).toBeUndefined();
    expect(layout.timestamp).toBe('timestamp');
  });

  it('omits the log fields when the headers name neither a message nor a severity', () => {
    const layout = detectFileLayout(['@timestamp'], 'log');
    expect(layout.logBody).toBeUndefined();
    expect(layout.severity).toBeUndefined();
  });

  it('omits the trace identifiers and span name when the headers do not carry them', () => {
    const layout = detectFileLayout(['time', 'duration_ms', 'status'], 'trace');
    expect(layout.traceId).toBeUndefined();
    expect(layout.spanId).toBeUndefined();
    expect(layout.spanName).toBeUndefined();
    expect(layout.durationMs).toBe('duration_ms');
  });
});

describe('ingestFile - metric CSV', () => {
  const csv = [
    'timestamp,cmdb_id,kpi_name,value',
    '2026-09-06T00:00:00Z,order-pod-1,cpu_usage,20',
    '2026-09-06T00:01:00Z,order-pod-1,cpu_usage,95',
  ].join('\n');

  const layout: FileLayout = {
    timestamp: 'timestamp',
    service: 'cmdb_id',
    metricName: 'kpi_name',
    metricValue: 'value',
  };

  it('ingests every valid row into an IR signal', () => {
    const { signals, quarantine } = ingestFile(csv, { format: 'csv', signalKind: 'metric', layout });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(2);
    expect(signals[0]).toMatchObject({
      irVersion: '2.0',
      signal: 'metric',
      timestamp: '2026-09-06T00:00:00.000Z',
      resource: { 'service.name': 'order-pod-1' },
      payload: { kind: 'metric', name: 'cpu_usage', value: 20 },
    });
    expect(signals[1]?.payload).toMatchObject({ value: 95 });
  });

  it('enforces zero silent loss across signals and quarantine', () => {
    const bad = 'timestamp,cmdb_id,kpi_name,value\n2026-09-06T00:00:00Z,order-pod-1,cpu_usage,20\nbad-time,order-pod-1,cpu_usage,95\n';
    const { signals, quarantine } = ingestFile(bad, { format: 'csv', signalKind: 'metric', layout });
    expect(signals).toHaveLength(1);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]).toMatchObject({ line: 3, reason: expect.stringMatching(/timestamp/i) });
  });

  it('quarantines a non-numeric metric value instead of throwing', () => {
    const bad = 'timestamp,cmdb_id,kpi_name,value\n2026-09-06T00:00:00Z,order-pod-1,cpu_usage,abc\n';
    const { signals, quarantine } = ingestFile(bad, { format: 'csv', signalKind: 'metric', layout });
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]?.reason).toMatch(/value/i);
  });

  it('quarantines a row missing a required column', () => {
    const bad = 'timestamp,kpi_name,value\n2026-09-06T00:00:00Z,cpu_usage,20\n';
    const { signals, quarantine } = ingestFile(bad, { format: 'csv', signalKind: 'metric', layout });
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]?.reason).toMatch(/cmdb_id|service/i);
  });

  it('quarantines an offset-less timestamp when no assumeOffsetMinutes is given', () => {
    const bad = 'timestamp,cmdb_id,kpi_name,value\n2026-09-06 00:00:00,order-pod-1,cpu_usage,20\n';
    const opts: FileIngestOptions = { format: 'csv', signalKind: 'metric', layout };
    const { signals, quarantine } = ingestFile(bad, opts);
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]?.reason).toMatch(/offset/i);
  });

  it('applies assumeOffsetMinutes to an offset-less timestamp', () => {
    const src = 'timestamp,cmdb_id,kpi_name,value\n2026-09-06 00:00:00,order-pod-1,cpu_usage,20\n';
    const opts: FileIngestOptions = { format: 'csv', signalKind: 'metric', layout, assumeOffsetMinutes: 480 };
    const { signals, quarantine } = ingestFile(src, opts);
    expect(quarantine).toEqual([]);
    expect(signals[0]?.timestamp).toBe('2026-09-05T16:00:00.000Z');
    expect(signals[0]?.rawOffsetMinutes).toBe(480);
  });

  it('falls back to the configured service name when no service column maps', () => {
    const src = 'timestamp,kpi_name,value\n2026-09-06T00:00:00Z,cpu_usage,20\n';
    const l: FileLayout = { timestamp: 'timestamp', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l, serviceName: 'order' });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.resource['service.name']).toBe('order');
  });

  it('supports a header-less CSV via generated column names', () => {
    const src = '2026-09-06T00:00:00Z,order-pod-1,cpu_usage,20\n';
    const l: FileLayout = { timestamp: 'col_0', service: 'col_1', metricName: 'col_2', metricValue: 'col_3' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l, hasHeader: false });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.payload).toMatchObject({ kind: 'metric', name: 'cpu_usage', value: 20 });
  });
});

describe('ingestFile - log CSV', () => {
  const layout: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', logBody: 'message', severity: 'level' };

  it('ingests log rows with a valid severity', () => {
    const src = 'timestamp,cmdb_id,level,message\n2026-09-06T00:00:00Z,order,ERROR,connection refused\n';
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.payload).toMatchObject({ kind: 'log', body: 'connection refused', severityText: 'ERROR' });
  });

  it('quarantines an unknown severity instead of accepting it silently', () => {
    const src = 'timestamp,cmdb_id,level,message\n2026-09-06T00:00:00Z,order,CRITICAL,boom\n';
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout });
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]?.reason).toMatch(/severity/i);
  });

  it('reads the spelling a corpus uses for a level the vocabulary already has', () => {
    // RE2-OB writes `warning` 4 742 times across its 91 log tables, out of
    // 15 224 545 rows. `LOG_SEVERITIES` is OpenTelemetry's and says `WARN`, so
    // upper-casing alone turns a good row into a quarantine entry.
    const src = 'timestamp,cmdb_id,level,message\n2026-09-06T00:00:00Z,order,warning,slow\n';
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.payload).toMatchObject({ severityText: 'WARN' });
  });

  it('reads the two java.util.logging spellings OpenRCA 2.0 writes', () => {
    // Java's java.util.logging spells `INFO` as `INFORMATION` and `ERROR` as
    // `SEVERE`. Measured in the first OpenRCA 2.0 round trip over four
    // instances: 170 `INFORMATION` rows in one otel-demo instance and one
    // `SEVERE` row in a TrainTicket instance.
    const src =
      'timestamp,cmdb_id,level,message\n' +
      '2026-09-06T00:00:00Z,order,INFORMATION,started\n' +
      '2026-09-06T00:00:01Z,order,SEVERE,failed\n';
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout });
    expect(quarantine).toEqual([]);
    expect(signals.map((s) => s.payload.severityText)).toEqual(['INFO', 'ERROR']);
  });

  it('reads one severity written in two cases as one severity', () => {
    // The same archive writes `info` 6 202 823 times and `INFO` 2 138 278 times, in
    // one column, because two services use two log libraries. Two spellings, one
    // level: the reduction counts what the corpus means.
    const src = 'timestamp,cmdb_id,level,message\n2026-09-06T00:00:00Z,a,info,x\n2026-09-06T00:00:00Z,b,INFO,y\n';
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout });
    expect(quarantine).toEqual([]);
    expect(signals.map((s) => s.payload.severityText)).toEqual(['INFO', 'INFO']);
  });

  it('still refuses a level that is in neither the vocabulary nor the table', () => {
    // The table is a measurement, not a synonym list: `notice` was in no archive
    // this repository has opened, so it stays visible as a rejection rather than
    // being folded into `INFO`.
    const src = 'timestamp,cmdb_id,level,message\n2026-09-06T00:00:00Z,order,notice,hm\n';
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/invalid severity 'notice'/);
  });

  it('treats an empty level as no declaration, not as an invalid one', () => {
    // 1 768 661 rows of that archive have an empty `level`, and their bodies are as
    // good as any other row's. `severityText` is optional for exactly this case.
    const src = 'timestamp,cmdb_id,level,message\n2026-09-06T00:00:00Z,order,,fine\n';
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(1);
    expect(signals[0]?.payload).toMatchObject({ kind: 'log', body: 'fine' });
    expect('severityText' in (signals[0]!.payload as object)).toBe(false);
  });
});

describe('ingestFile - trace CSV', () => {
  const layout: FileLayout = {
    timestamp: 'timestamp',
    service: 'cmdb_id',
    traceId: 'trace_id',
    spanId: 'span_id',
    parentSpanId: 'parent_span_id',
    spanName: 'span_name',
    durationMs: 'duration_ms',
    status: 'status',
  };

  it('ingests a trace row including an optional parent span', () => {
    const src = [
      'timestamp,cmdb_id,trace_id,span_id,parent_span_id,span_name,duration_ms,status',
      '2026-09-06T00:00:00Z,order,tr-1,sp-1,,GET /checkout,120,OK',
      '2026-09-06T00:00:01Z,order,tr-1,sp-2,sp-1,GET /checkout,15,OK',
    ].join('\n');
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.payload).toMatchObject({ kind: 'trace', traceId: 'tr-1', spanId: 'sp-1', durationMs: 120, status: 'OK' });
    expect((signals[0]?.payload as { parentSpanId?: string }).parentSpanId).toBeUndefined();
    expect((signals[1]?.payload as { parentSpanId?: string }).parentSpanId).toBe('sp-1');
  });

  it('quarantines a negative span duration', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_id,span_name,duration_ms\n2026-09-06T00:00:00Z,order,tr-1,sp-1,GET /x,-5\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
  });
});

describe('ingestFile - JSONL and JSON', () => {
  it('ingests a JSONL metric stream', () => {
    const src = [
      '{"timestamp":"2026-09-06T00:00:00Z","service":"order","metric":"cpu_usage","value":20}',
      '{"timestamp":"2026-09-06T00:01:00Z","service":"order","metric":"cpu_usage","value":95}',
    ].join('\n');
    const layout: FileLayout = { timestamp: 'timestamp', service: 'service', metricName: 'metric', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'jsonl', signalKind: 'metric', layout });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(2);
    expect(signals[1]?.payload).toMatchObject({ value: 95 });
  });

  it('ingests a JSON array of metric objects', () => {
    const src = JSON.stringify([
      { timestamp: '2026-09-06T00:00:00Z', service: 'order', metric: 'cpu_usage', value: 20 },
      { timestamp: '2026-09-06T00:01:00Z', service: 'order', metric: 'cpu_usage', value: 95 },
    ]);
    const layout: FileLayout = { timestamp: 'timestamp', service: 'service', metricName: 'metric', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'json', signalKind: 'metric', layout });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(2);
  });

  it('keeps JSONL zero-loss by quarantining malformed lines with their line numbers', () => {
    const src = '{"timestamp":"2026-09-06T00:00:00Z","service":"order","metric":"cpu_usage","value":20}\nnot-json\n';
    const layout: FileLayout = { timestamp: 'timestamp', service: 'service', metricName: 'metric', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'jsonl', signalKind: 'metric', layout });
    expect(signals).toHaveLength(1);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]).toMatchObject({ line: 2 });
  });

  it('streams a missing value, a rejection and two parse errors through the JSONL path in quarantine order', () => {
    // The streaming branch has to keep three outcomes apart while scanning: a
    // success becomes a signal, a declared-absent cell is counted as missing
    // rather than quarantined, and a rejected record joins the quarantine after
    // every parse error, both lists in line order.
    const src = [
      '{"timestamp":"2026-09-06T00:00:00Z","service":"order","metric":"cpu_usage","value":20}',
      'not-json',
      '{"timestamp":"2026-09-06T00:01:00Z","service":"order","metric":"cpu_usage","value":"high"}',
      '[1,2]',
      '{"timestamp":"2026-09-06T00:02:00Z","service":"order","metric":"cpu_usage","value":"NaN"}',
    ].join('\n');
    const layout: FileLayout = { timestamp: 'timestamp', service: 'service', metricName: 'metric', metricValue: 'value' };
    const { signals, quarantine, missing } = ingestFile(src, { format: 'jsonl', signalKind: 'metric', layout });
    expect(signals).toHaveLength(1);
    expect(missing).toBe(1);
    expect(quarantine).toEqual([
      { line: 2, reason: 'malformed JSON line', record: '' },
      { line: 4, reason: 'JSONL line is not an object', record: '' },
      expect.objectContaining({ line: 3, reason: expect.stringContaining("metric value 'high'") }),
    ]);
  });
});

describe('ingestFile - edge cases', () => {
  const layout: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };

  it('handles CRLF line endings in delimited input', () => {
    const { rows, errors } = parseDelimited('a,b\r\n1,2\r\n', ',');
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('keeps a CRLF inside a quoted multi-line field', () => {
    const { rows, errors } = parseDelimited('id,msg\n1,"line1\r\nline2"\n', ',');
    expect(errors).toEqual([]);
    expect(rows[1]?.[1]).toContain('line2');
  });

  it('reports a malformed JSON array document', () => {
    const { records, errors } = parseJsonArray('[{"a":1},');
    expect(records).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.reason).toMatch(/malformed/i);
  });

  it('carries the metric unit through to the IR payload', () => {
    const src = 'timestamp,cmdb_id,kpi_name,value,unit\n2026-09-06T00:00:00Z,order,cpu_usage,20,%\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value', metricUnit: 'unit' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.payload).toMatchObject({ kind: 'metric', unit: '%' });
  });

  it('carries a declared semantic type through to the IR payload', () => {
    const src = 'timestamp,cmdb_id,kpi_name,value\n2026-09-06T00:00:00Z,order,cpu_usage,20\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value', semanticType: 'saturation' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.payload).toMatchObject({ kind: 'metric', semanticType: 'saturation' });
  });

  it('quarantines an invalid span status instead of accepting it', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_id,span_name,duration_ms,status\n2026-09-06T00:00:00Z,order,tr-1,sp-1,GET /x,120,FAILED\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms', status: 'status' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]?.reason).toMatch(/status/i);
  });

  it('quarantines a record whose payload fails schema validation', () => {
    const src = 'timestamp,cmdb_id,kpi_name,value\n2026-09-06T00:00:00Z,order,cpu_usage,20\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value', semanticType: 'bogus' as never };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]?.reason).toMatch(/schema/i);
  });

  it('throws for an unsupported format (programmer error, not data error)', () => {
    expect(() =>
      ingestFile('a,b\n', { format: 'unknown' as never, signalKind: 'metric', layout }),
    ).toThrow(/format/i);
  });
});

describe('ingestFile - missing required columns', () => {
  it('quarantines a metric row missing its timestamp column', () => {
    const src = 'cmdb_id,kpi_name,value\norder,cpu_usage,20\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]?.reason).toMatch(/timestamp/i);
  });

  it('quarantines a metric row missing its name column', () => {
    const src = 'timestamp,cmdb_id,value\n2026-09-06T00:00:00Z,order,20\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/name/i);
  });

  it('quarantines a metric row missing its value column', () => {
    const src = 'timestamp,cmdb_id,kpi_name\n2026-09-06T00:00:00Z,order,cpu_usage\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/value/i);
  });

  it('quarantines a log row missing its body column', () => {
    const src = 'timestamp,cmdb_id,level\n2026-09-06T00:00:00Z,order,ERROR\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', logBody: 'message', severity: 'level' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/body/i);
  });

  it('quarantines a trace row missing its trace id', () => {
    const src = 'timestamp,cmdb_id,span_id,span_name,duration_ms\n2026-09-06T00:00:00Z,order,sp-1,GET /x,120\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/trace id/i);
  });

  it('quarantines a trace row missing its span id', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_name,duration_ms\n2026-09-06T00:00:00Z,order,tr-1,GET /x,120\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/span id/i);
  });

  it('quarantines a trace row missing its span name', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_id,duration_ms\n2026-09-06T00:00:00Z,order,tr-1,sp-1,120\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/span name/i);
  });

  it('quarantines a trace row missing its span duration', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_id,span_name\n2026-09-06T00:00:00Z,order,tr-1,sp-1,GET /x\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/duration/i);
  });
});

describe('ingestFile - branch completeness', () => {
  it('reports a non-object element inside a JSON array', () => {
    const { records, errors } = parseJsonArray('[{"a":1},42]');
    expect(records).toEqual([{ a: 1 }]);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.reason).toMatch(/object/i);
  });

  it('detects parent span and status columns for trace layout', () => {
    const layout = detectFileLayout(['time', 'trace_id', 'span_id', 'parent_span_id', 'span_name', 'duration_ms', 'status_code'], 'trace');
    expect(layout.parentSpanId).toBe('parent_span_id');
    expect(layout.status).toBe('status_code');
  });

  it('ingests a TSV file using the tab delimiter', () => {
    const src = 'timestamp\tcmdb_id\tkpi_name\tvalue\n2026-09-06T00:00:00Z\torder\tcpu_usage\t20\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'tsv', signalKind: 'metric', layout: l });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(1);
  });

  it('honours an explicit custom delimiter for csv', () => {
    const src = 'timestamp;cmdb_id;kpi_name;value\n2026-09-06T00:00:00Z;order;cpu_usage;20\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l, delimiter: ';' });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(1);
  });

  it('returns empty for an empty header-less CSV', () => {
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile('', { format: 'csv', signalKind: 'metric', layout: l, hasHeader: false });
    expect(signals).toEqual([]);
    expect(quarantine).toEqual([]);
  });

  it('returns empty for an empty CSV with a header', () => {
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile('', { format: 'csv', signalKind: 'metric', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine).toEqual([]);
  });

  it('truncates an oversized quarantine record for readability', () => {
    const longValue = 'x'.repeat(300);
    const src = `timestamp,cmdb_id,kpi_name,value\n2026-09-06T00:00:00Z,order,cpu_usage,${longValue}\n`;
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]?.record.length).toBeLessThanOrEqual(203);
    expect(quarantine[0]?.record).toContain('...');
  });

  it('labels a missing timestamp column as "(none)" when the layout omits it', () => {
    const src = 'cmdb_id,kpi_name,value\norder,cpu_usage,20\n';
    const l: FileLayout = { service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('labels a missing metric name as "(none)" when the layout omits it', () => {
    const src = 'timestamp,cmdb_id,value\n2026-09-06T00:00:00Z,order,20\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricValue: 'value' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('labels a missing metric value as "(none)" when the layout omits it', () => {
    const src = 'timestamp,cmdb_id,kpi_name\n2026-09-06T00:00:00Z,order,cpu_usage\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('labels a missing log body as "(none)" when the layout omits it', () => {
    const src = 'timestamp,cmdb_id\n2026-09-06T00:00:00Z,order\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('reads an empty log body as a line with no text, because the corpus has such lines', () => {
    // 1,572 of `RE2-SS/carts_cpu/1`'s 86,592 log rows have an empty `message`, and
    // this reader refused every one of them -- so the round trip exported 85,020
    // rows of an 86,592-row table and reported the gap as a lost row. The three
    // other log readers in this package (`loki`, `elasticsearch`, `clickhouse`) all
    // emit `body: ''` for an empty line, which is what the IR's `body: string` is
    // for: a line that says nothing is still a line, at an instant, on a service.
    const src = 'timestamp,cmdb_id,message\n2026-09-06T00:00:00Z,order,\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', logBody: 'message' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout: l });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.payload).toEqual({ kind: 'log', body: '' });
  });

  it('still refuses a log whose body column the file does not have', () => {
    // The sentence has to keep naming the *column*, and it can only do that if the
    // two facts stay apart: a file with no `message` column is not a file whose
    // messages are empty. They were one branch, and the branch's sentence named the
    // column while the condition that fired most often was the empty cell.
    const src = 'timestamp,cmdb_id\n2026-09-06T00:00:00Z,order\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', logBody: 'message' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toBe("missing required column 'message' (log body)");
  });

  it('reads a JSON null body as an absent one, while an empty string is a body', () => {
    // Three spellings, three facts, and only one of them is a line. `""` is a line
    // with no text -- a table of the corpus has 1,572 of them -- while `null` is the
    // record saying it holds no body, and an absent key is the same as `null` for a
    // reader that has to decide. They arrive through the same `get`, which is why the
    // branch has to test for the *presence* of the value rather than for emptiness.
    const layout: FileLayout = { timestamp: 'timestamp', service: 'service', logBody: 'message' };
    const src = JSON.stringify([
      { timestamp: '2026-09-06T00:00:00Z', service: 'order', message: '' },
      { timestamp: '2026-09-06T00:01:00Z', service: 'order', message: null },
      { timestamp: '2026-09-06T00:02:00Z', service: 'order' },
    ]);
    const { signals, quarantine } = ingestFile(src, { format: 'json', signalKind: 'log', layout });
    expect(signals.map((one) => one.payload)).toEqual([{ kind: 'log', body: '' }]);
    expect(quarantine.map((one) => one.reason)).toEqual([
      "missing required column 'message' (log body)",
      "missing required column 'message' (log body)",
    ]);
  });

  it('labels a missing service name as "(none)" when no fallback exists', () => {
    const src = 'timestamp,kpi_name,value\n2026-09-06T00:00:00Z,cpu_usage,20\n';
    const l: FileLayout = { timestamp: 'timestamp', metricName: 'kpi_name', metricValue: 'value' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'metric', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('labels a missing trace id as "(none)" when the layout omits it', () => {
    const src = 'timestamp,cmdb_id,span_id,span_name,duration_ms\n2026-09-06T00:00:00Z,order,sp-1,GET /x,120\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('labels a missing span id as "(none)" when the layout omits it', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_name,duration_ms\n2026-09-06T00:00:00Z,order,tr-1,GET /x,120\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('labels a missing span name as "(none)" when the layout omits it', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_id,duration_ms\n2026-09-06T00:00:00Z,order,tr-1,sp-1,120\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', durationMs: 'duration_ms' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('labels a missing span duration as "(none)" when the layout omits it', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_id,span_name\n2026-09-06T00:00:00Z,order,tr-1,sp-1,GET /x\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name' };
    const { quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(quarantine[0]?.reason).toContain('(none)');
  });

  it('quarantines a NaN span duration', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_id,span_name,duration_ms\n2026-09-06T00:00:00Z,order,tr-1,sp-1,GET /x,abc\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/duration/i);
  });

  it('ingests a trace without a status column', () => {
    const src = 'timestamp,cmdb_id,trace_id,span_id,span_name,duration_ms\n2026-09-06T00:00:00Z,order,tr-1,sp-1,GET /x,120\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', traceId: 'trace_id', spanId: 'span_id', spanName: 'span_name', durationMs: 'duration_ms' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.payload).toMatchObject({ kind: 'trace', spanId: 'sp-1', durationMs: 120 });
    expect((signals[0]?.payload as { status?: string }).status).toBeUndefined();
  });

  it('ingests a log without a severity column', () => {
    const src = 'timestamp,cmdb_id,message\n2026-09-06T00:00:00Z,order,connection refused\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'cmdb_id', logBody: 'message' };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout: l });
    expect(quarantine).toEqual([]);
    expect((signals[0]?.payload as { severityText?: string }).severityText).toBeUndefined();
  });
});

describe('ingestFile - the columns RCAEval RE3 asks for', () => {
  /**
   * RE3's log table has six columns, and two of them say which pod and which node
   * emitted the line. `RCAEVAL_UNFILLED_COLUMNS['logs/RE3']` is empty -- the export
   * claims to fill all six -- but until the layout could name these two columns no
   * file-fed case could fill them, so the claim held only for a bundle whose
   * signals had been built by a backend rather than read from a table.
   */
  it('carries the pod and the node as resource attributes', () => {
    const src =
      'timestamp,container_name,message,pod_name,node_name\n' +
      '2026-09-06T00:00:00Z,frontend,request started,frontend-588fbcd66b-rzd62,ip-192-168-24-141\n';
    const l: FileLayout = {
      timestamp: 'timestamp',
      service: 'container_name',
      logBody: 'message',
      podName: 'pod_name',
      nodeName: 'node_name',
    };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'log', layout: l });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.resource).toEqual({
      'service.name': 'frontend',
      'k8s.pod.name': 'frontend-588fbcd66b-rzd62',
      'k8s.node.name': 'ip-192-168-24-141',
    });
  });

  it('omits both keys when the file does not name them', () => {
    // Absence and emptiness are different claims: `''` would say the source
    // recorded a pod whose name is the empty string.
    const src = 'timestamp,container_name,message\n2026-09-06T00:00:00Z,frontend,hello\n';
    const l: FileLayout = { timestamp: 'timestamp', service: 'container_name', logBody: 'message' };
    const { signals } = ingestFile(src, { format: 'csv', signalKind: 'log', layout: l });
    expect(signals[0]?.resource).toEqual({ 'service.name': 'frontend' });
    expect('k8s.pod.name' in signals[0]!.resource).toBe(false);
    expect('k8s.node.name' in signals[0]!.resource).toBe(false);
  });

  it('finds both columns without being told, because they are resource attributes', () => {
    const layout = detectFileLayout(['timestamp', 'service', 'message', 'pod_name', 'node_name'], 'log');
    expect(layout.podName).toBe('pod_name');
    expect(layout.nodeName).toBe('node_name');
  });

  it('divides a microsecond duration into the IR’s milliseconds', () => {
    // The corpus's `duration` column is microseconds and its name carries no unit.
    // `4330` read as milliseconds would be a span of four seconds in a system whose
    // p99 is fifty milliseconds; nothing downstream can tell that from a slow span.
    const src = 'startTime,serviceName,traceID,spanID,operationName,duration\n1731910960029548,frontend,tr-1,sp-1,GET /x,4330\n';
    const l: FileLayout = {
      timestamp: 'startTime',
      service: 'serviceName',
      traceId: 'traceID',
      spanId: 'spanID',
      spanName: 'operationName',
      durationMs: 'duration',
      durationUnit: 'us',
    };
    const { signals, quarantine } = ingestFile(src, {
      format: 'csv',
      signalKind: 'trace',
      layout: l,
      timeLayout: 'unix_us',
    });
    expect(quarantine).toEqual([]);
    expect((signals[0]?.payload as { durationMs?: number }).durationMs).toBeCloseTo(4.33, 10);
    // And the value the same file would have produced under the default.
    const asMs = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: { ...l, durationUnit: undefined }, timeLayout: 'unix_us' });
    expect((asMs.signals[0]?.payload as { durationMs?: number }).durationMs).toBe(4330);
  });

  it('still refuses a duration that is not a number, whatever the unit', () => {
    const src = 'startTime,serviceName,traceID,spanID,operationName,duration\n1731910960029548,frontend,tr-1,sp-1,GET /x,fast\n';
    const l: FileLayout = {
      timestamp: 'startTime',
      service: 'serviceName',
      traceId: 'traceID',
      spanId: 'spanID',
      spanName: 'operationName',
      durationMs: 'duration',
      durationUnit: 'us',
    };
    const { signals, quarantine } = ingestFile(src, { format: 'csv', signalKind: 'trace', layout: l, timeLayout: 'unix_us' });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/duration/i);
  });

  it('keeps the hazard that makes a stated layout necessary', () => {
    // Not a wish: a measurement, pinned so it cannot be forgotten. RCAEval's log
    // table opens with `time` (HH:MM) and carries the instant in `timestamp` (ns);
    // detection picks `time`, `parseTimestamp` refuses `06:22`, and every row of
    // both tables is quarantined. Reordering the aliases would only move which
    // corpus is misread, so the answer is for a known schema to state its mapping.
    const layout = detectFileLayout(['time', 'timestamp', 'container_name', 'message'], 'log');
    expect(layout.timestamp).toBe('time');
    const src = 'time,timestamp,container_name,message\n06:22,1731910960181130857,frontend,hello\n';
    const guessed = ingestFile(src, { format: 'csv', signalKind: 'log', layout: { ...layout, service: 'container_name', logBody: 'message' } });
    expect(guessed.signals).toEqual([]);
    expect(guessed.quarantine[0]?.reason).toMatch(/timestamp parse failed/);
    const stated = ingestFile(src, {
      format: 'csv',
      signalKind: 'log',
      layout: { timestamp: 'timestamp', service: 'container_name', logBody: 'message' },
      timeLayout: 'unix_ns',
    });
    expect(stated.quarantine).toEqual([]);
    expect(stated.signals[0]?.timestamp).toBe('2024-11-18T06:22:40.181Z');
  });
});

describe('ingestFile - one service written two ways', () => {
  // RE2-OB calls the front end `frontendservice` in `traces.csv` and `frontend` in
  // `logs.csv` and in every metric column of the same case. A reader that carries
  // both spellings makes two entities out of one service, and the attribution that
  // exists to join a span to the lines it caused then joins nothing.

  const layout: FileLayout = { timestamp: 'timestamp', service: 'serviceName', logBody: 'message' };

  it('renames the spelling the corpus uses for a name the IR already has', () => {
    const src = 'timestamp,serviceName,message\n2026-09-06T00:00:00Z,frontendservice,hello\n';
    const { signals, quarantine } = ingestFile(src, {
      format: 'csv',
      signalKind: 'log',
      layout,
      serviceAliases: { frontendservice: 'frontend' },
    });
    expect(quarantine).toEqual([]);
    expect(signals[0]?.resource['service.name']).toBe('frontend');
  });

  it('carries a name the map does not mention unchanged', () => {
    // The map is a statement about one corpus, not a rule: `currencyservice` is
    // spelled the same way in all three tables of that case and must survive.
    const src = 'timestamp,serviceName,message\n2026-09-06T00:00:00Z,currencyservice,hello\n';
    const { signals } = ingestFile(src, {
      format: 'csv',
      signalKind: 'log',
      layout,
      serviceAliases: { frontendservice: 'frontend' },
    });
    expect(signals[0]?.resource['service.name']).toBe('currencyservice');
  });

  it('matches exactly, so a differently-cased name is a different name', () => {
    // Folding case here would make the alias a guess about intent. The corpus's own
    // spelling is the thing being mapped; a name that is not listed is not mapped.
    const src = 'timestamp,serviceName,message\n2026-09-06T00:00:00Z,FrontEndService,hello\n';
    const { signals } = ingestFile(src, {
      format: 'csv',
      signalKind: 'log',
      layout,
      serviceAliases: { frontendservice: 'frontend' },
    });
    expect(signals[0]?.resource['service.name']).toBe('FrontEndService');
  });

  it('maps the fallback service name too, not only the column', () => {
    // A plan that renamed its spans but left `serviceName` alone would split the
    // service again from the other side: the file has no service column and every
    // row takes the fallback.
    const src = 'timestamp,message\n2026-09-06T00:00:00Z,hello\n';
    const { signals } = ingestFile(src, {
      format: 'csv',
      signalKind: 'log',
      layout: { timestamp: 'timestamp', logBody: 'message' },
      serviceName: 'frontendservice',
      serviceAliases: { frontendservice: 'frontend' },
    });
    expect(signals[0]?.resource['service.name']).toBe('frontend');
  });

  it('refuses the row the same way when no map is given', () => {
    // The rejection above the alias is about a missing name, not a missing map: an
    // empty service column is still a reason to quarantine the record.
    const src = 'timestamp,serviceName,message\n2026-09-06T00:00:00Z,,hello\n';
    const { signals, quarantine } = ingestFile(src, {
      format: 'csv',
      signalKind: 'log',
      layout,
      serviceAliases: { frontendservice: 'frontend' },
    });
    expect(signals).toEqual([]);
    expect(quarantine[0]?.reason).toMatch(/missing service name/);
  });

  it('puts the two tables of one case on one entity', () => {
    // The end result the map exists for: the span and the log line describe the
    // same service, so they must carry the same `service.name`.
    const spans = ingestFile('startTime,serviceName,traceID,spanID,operationName,duration\n1731910960029548,frontendservice,tr-1,sp-1,GET /x,4330\n', {
      format: 'csv',
      signalKind: 'trace',
      timeLayout: 'unix_us',
      layout: {
        timestamp: 'startTime',
        service: 'serviceName',
        traceId: 'traceID',
        spanId: 'spanID',
        spanName: 'operationName',
        durationMs: 'duration',
        durationUnit: 'us',
      },
      serviceAliases: { frontendservice: 'frontend' },
    });
    const lines = ingestFile('timestamp,container_name,message\n1731910960181130857,frontend,hello\n', {
      format: 'csv',
      signalKind: 'log',
      timeLayout: 'unix_ns',
      layout: { timestamp: 'timestamp', service: 'container_name', logBody: 'message' },
      serviceAliases: { frontendservice: 'frontend' },
    });
    const names = [...spans.signals, ...lines.signals].map((s) => s.resource['service.name']);
    expect(names).toEqual(['frontend', 'frontend']);
  });
});


// The probe below spends 1,906 ms standalone building and ingesting 300,000 rows
// in a child process, above the 1,000 ms floor under which vitest's 5,000 ms
// default decides nothing. The stated budget is 60,000 ms: 31x the measured cost,
// and the child's heap is capped independently of this process.
describe('a JSONL body larger than the heap that used to hold its records', { timeout: 60_000 }, () => {
  it('streams records into signals under a 192 MB heap where the array form ran out', () => {
    // The probe builds 300,000 metric rows -- about the size of an OpenRCA 2.0
    // `ts` metrics table -- and ingests them in a child process capped at 192 MB.
    // Holding every parsed record before converting any of them, as the reader
    // did, exhausted that cap on the measured revision; streaming one record at
    // a time passes with the same rows and the same validation. The child runs
    // the built entry point, as the script tests do, and the assertion is the
    // child's own exit and count rather than a heap reading taken in-process.
    const entry = new URL('../dist/index.js', import.meta.url).href;
    const probe = [
      `import { ingestFile } from ${JSON.stringify(entry)};`,
      "let parts = [];",
      'for (let i = 0; i < 300000; i += 1) {',
      "  parts.push(JSON.stringify({ time: new Date(1700000000000 + i * 1000).toISOString(), service: 'svc', metric: 'm', value: i }));",
      '}',
      "const text = parts.join('\\n');",
      "const result = ingestFile(text, { format: 'jsonl', signalKind: 'metric', layout: { timestamp: 'time', service: 'service', metricName: 'metric', metricValue: 'value' } });",
      "if (result.signals.length !== 300000 || result.quarantine.length !== 0) process.exit(2);",
      "console.log('streamed ' + result.signals.length);",
    ].join('\n');
    const outcome = spawnSync(process.execPath, ['--max-old-space-size=192', '--input-type=module', '-e', probe], {
      encoding: 'utf8',
    });
    expect(outcome.stderr).not.toContain('heap out of memory');
    expect(outcome.status).toBe(0);
    expect(outcome.stdout.trim()).toBe('streamed 300000');
  });
});

describe('ingestFile - a JSONL body delivered in chunks', () => {
  const layout: FileLayout = { timestamp: 'timestamp', service: 'service', metricName: 'metric', metricValue: 'value' };

  // One stream holding every outcome the reader distinguishes, so a chunk
  // boundary that lost or merged a line would change the result visibly.
  const lines = [
    '{"timestamp":"2026-09-06T00:00:00Z","service":"order","metric":"cpu_usage","value":20}',
    'not-json',
    '{"timestamp":"2026-09-06T00:01:00Z","service":"order","metric":"cpu_usage","value":95}',
    '',
    '{"timestamp":"2026-09-06T00:02:00Z","service":"order","metric":"cpu_usage","value":"NaN"}',
    '[1,2]',
    '{"timestamp":"2026-09-06T00:03:00Z","service":"order","metric":"cpu_usage","value":12}',
  ];
  const text = lines.join('\n');

  function islice(size: number): string[] {
    const out: string[] = [];
    for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
    return out;
  }

  it('reads chunks cut mid-line exactly as it reads the whole body', () => {
    const chunks = islice(17);
    // The fixture is only useful if a boundary really falls inside a record.
    expect(chunks.some((chunk) => !chunk.endsWith('\n'))).toBe(true);
    const whole = ingestFile(text, { format: 'jsonl', signalKind: 'metric', layout });
    const fromChunks = ingestFile(chunks, { format: 'jsonl', signalKind: 'metric', layout });
    expect(fromChunks).toEqual(whole);
    expect(fromChunks.signals).toHaveLength(3);
    expect(fromChunks.missing).toBe(1);
    expect(fromChunks.quarantine.map((q) => q.line)).toEqual([2, 6]);
  });

  it('treats a CRLF pair split across the seam as one line ending', () => {
    const crlf = [
      '{"timestamp":"2026-09-06T00:00:00Z","service":"order","metric":"cpu_usage","value":20}',
      '{"timestamp":"2026-09-06T00:01:00Z","service":"order","metric":"cpu_usage","value":95}',
    ].join('\r\n');
    const cut = crlf.indexOf('\r') + 1;
    expect(crlf[cut]).toBe('\n');
    const { signals, quarantine } = ingestFile([crlf.slice(0, cut), crlf.slice(cut)], {
      format: 'jsonl',
      signalKind: 'metric',
      layout,
    });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(2);
  });

  it('skips blank lines whose spaces are carried across a seam or left as a tail', () => {
    // Spaces before a newline become the carry; the line completes on the next
    // chunk as blank and yields nothing. A whitespace-only tail at the end of
    // the last chunk is the same blank line, scanned and dropped.
    const row = '{"timestamp":"2026-09-06T00:00:00Z","service":"order","metric":"cpu_usage","value":20}';
    const { signals, quarantine } = ingestFile([`${row}\n   `, '\n   '], {
      format: 'jsonl',
      signalKind: 'metric',
      layout,
    });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(1);
  });

  it('joins chunks for a batch format, which has no line protocol', () => {
    const csv = 'timestamp,service,metric_name,value\n2026-09-06T00:00:00Z,order,cpu_usage,20\n';
    const { signals, quarantine } = ingestFile([csv.slice(0, 12), csv.slice(12)], {
      format: 'csv',
      signalKind: 'metric',
      layout: { timestamp: 'timestamp', service: 'service', metricName: 'metric_name', metricValue: 'value' },
    });
    expect(quarantine).toEqual([]);
    expect(signals).toHaveLength(1);
  });
});
