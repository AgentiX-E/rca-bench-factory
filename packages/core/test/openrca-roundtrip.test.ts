import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * The scripts this file executes. Rule 7 of `gate-sites-are-proven.test.ts`
 * reconciles this declaration against the spawn calls below.
 */
const DRIVES = ['scripts/openrca-roundtrip.mjs'];

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'openrca-roundtrip.mjs');

/** Suite budget: one test spawns the script over a fixture and reaches 1.2 s. */
const FILE_TIMEOUT_MS = 30_000;

interface Outcome {
  status: number;
  stdout: string;
  stderr: string;
}

function run(args: string[]): Outcome {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', cwd: ROOT });
  return { status: result.status ?? -1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

const APP_HEADER = 'serviceName,startTime,avg_time,num,succee_num,succee_rate';
const SERVICE_HEADER = 'itemid,name,bomc_id,timestamp,value,cmdb_id';
const TRACE_HEADER =
  'callType,startTime,elapsedTime,success,traceId,id,pid,cmdb_id,dsName,serviceName';

const AT = Date.parse('2020-04-11T02:05:00.000Z');

interface CaseOptions {
  caseId?: string;
  date?: string;
  component?: string;
  faultType?: string;
  injectTime?: string;
  windowStart?: string;
  windowEnd?: string;
  query?: string;
}

function descriptor(overrides: CaseOptions = {}): Record<string, unknown> {
  return {
    caseId: overrides.caseId ?? 'telecom-2020_04_11-1005',
    system: 'Telecom',
    date: overrides.date ?? '2020_04_11',
    level: 'service',
    component: overrides.component ?? 'adservice',
    faultType: overrides.faultType ?? 'cpu',
    occurrence: '2020-04-11 10:05:00',
    injectTime: overrides.injectTime ?? '2020-04-11T02:05:00.000Z',
    window: {
      start: overrides.windowStart ?? '2020-04-11T02:00:00.000Z',
      end: overrides.windowEnd ?? '2020-04-11T02:30:00.000Z',
    },
    taskIndex: 'task_7',
    query:
      overrides.query ?? 'Locate the fault from 10:00 to 10:30 on 11, 2020 in the service telemetry.',
    scoringPoints: 'The only predicted root cause component is adservice',
  };
}

const temps: string[] = [];

interface FixtureTable {
  name: string;
  text: string;
}

interface FixtureOptions {
  appRows?: string[];
  serviceRows?: string[];
  traceRows?: string[];
  /** Replaces the default metric tables with these exact files (one per table). */
  metricTables?: FixtureTable[];
  /** Replaces the default trace table with this exact file. */
  traceTable?: FixtureTable;
  /** Writes these files into the date's `log/` directory. */
  logTables?: FixtureTable[];
  cases?: Array<Record<string, unknown>>;
  dateDirs?: string[];
  root?: string;
  system?: string;
  telemetryRoot?: string;
}

function fixture(options: FixtureOptions = {}): { slice: string; cases: string; report: string; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'openrca-roundtrip-'));
  temps.push(dir);
  const slice = join(dir, 'slice');
  const dateDirs = options.dateDirs ?? ['2020_04_11'];
  const root = options.root ?? 'Telecom';
  for (const date of dateDirs) {
    const base = join(slice, ...root.split('/'), 'telemetry', date);
    mkdirSync(join(base, 'metric'), { recursive: true });
    mkdirSync(join(base, 'trace'), { recursive: true });
    if (options.metricTables === undefined) {
      writeFileSync(
        join(base, 'metric', 'metric_app.csv'),
        `${APP_HEADER}\n${(options.appRows ?? [`adservice,${AT},12.5,100,99,0.99`]).join('\n')}\n`,
      );
      writeFileSync(
        join(base, 'metric', 'metric_service.csv'),
        `${SERVICE_HEADER}\n${(options.serviceRows ?? [`1,service_metric,node1,${AT},42.0,adservice`]).join('\n')}\n`,
      );
    } else {
      for (const table of options.metricTables) {
        writeFileSync(join(base, 'metric', table.name), table.text);
      }
    }
    if (options.logTables !== undefined) {
      mkdirSync(join(base, 'log'), { recursive: true });
      for (const table of options.logTables) {
        writeFileSync(join(base, 'log', table.name), table.text);
      }
    }
    if (options.traceTable === undefined) {
      writeFileSync(
        join(base, 'trace', 'trace_span.csv'),
        `${TRACE_HEADER}\n${(options.traceRows ?? [
          `http,${AT},15,True,trace1,span1,span0,adservice,,adservice`,
        ]).join('\n')}\n`,
      );
    } else {
      writeFileSync(join(base, 'trace', options.traceTable.name), options.traceTable.text);
    }
  }
  const cases = join(dir, 'cases.json');
  writeFileSync(
    cases,
    `${JSON.stringify({
      schema: 'rca-bench-openrca-cases/1',
      system: options.system ?? 'Telecom',
      slice: { telemetryRoot: options.telemetryRoot ?? root },
      cases: options.cases ?? [descriptor()],
    })}\n`,
  );
  return { slice, cases, report: join(dir, 'report.json'), dir };
}

afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('openrca-roundtrip', { timeout: FILE_TIMEOUT_MS }, () => {
  it('slices, ingests, exports and scores a small slice at oracle 1.00', () => {
    const { slice, cases, report, dir } = fixture();
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('OPENRCA PASS telecom-2020_04_11-1005 signals=6 files=3 oracle=1.00');
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    expect(payload.schema).toBe('rca-bench-openrca-scores/1');
    expect(payload.summary.declared).toBe(1);
    expect(payload.summary.scored).toBe(1);
    expect(payload.summary.failed).toBe(0);
    expect(payload.summary.oracle).toEqual({ min: 1, max: 1, mean: 1, distribution: { '1': 1 } });
    expect(payload.summary.tables['2020_04_11/metric_app.csv']).toEqual({ total: 1, kept: 1, dropped: 0 });
    expect(payload.summary.tables['2020_04_11/trace_span.csv']).toEqual({ total: 1, kept: 1, dropped: 0 });
    expect(payload.cases[0]).toMatchObject({
      caseId: 'telecom-2020_04_11-1005',
      status: 'scored',
      score: 1,
      signals: 6,
      files: 3,
    });
    // The wide metric_app row became four long readings, one per metric.
    const work = readFileSync(join(dir, 'work', 'telecom-2020_04_11-1005', 'metric_app.csv'), 'utf8');
    expect(work.trim().split('\n')).toHaveLength(5);
  });

  it('slices two cases of one date from a single pass, each keeping only its own window', () => {
    const later = Date.parse('2020-04-11T02:35:00.000Z');
    const { slice, cases, report, dir } = fixture({
      appRows: [`adservice,${AT},12.5,100,99,0.99`, `adservice,${later},11.0,100,99,0.99`],
      serviceRows: [`1,service_metric,node1,${AT},42.0,adservice`, `2,service_metric,node1,${later},43.0,adservice`],
      traceRows: [
        `http,${AT},15,True,trace1,span1,span0,adservice,,adservice`,
        `http,${later},16,True,trace2,span2,span0,adservice,,adservice`,
      ],
      cases: [
        descriptor(),
        descriptor({
          caseId: 'telecom-2020_04_11-1035',
          injectTime: '2020-04-11T02:35:00.000Z',
          windowStart: '2020-04-11T02:30:00.000Z',
          windowEnd: '2020-04-11T03:00:00.000Z',
        }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    expect(payload.summary.scored).toBe(2);
    expect(payload.summary.tables['2020_04_11/metric_app.csv']).toEqual({ total: 2, kept: 2, dropped: 0 });
    const first = readFileSync(join(dir, 'work', 'telecom-2020_04_11-1005', 'metric_app.csv'), 'utf8');
    const second = readFileSync(join(dir, 'work', 'telecom-2020_04_11-1035', 'metric_app.csv'), 'utf8');
    expect(first).not.toContain(String(later));
    expect(second).not.toContain(`${AT},`);
  });

  it('writes a row to every case whose window covers it, so two cases share a half-hour', () => {
    const { slice, cases, report, dir } = fixture({
      cases: [
        descriptor(),
        descriptor({ caseId: 'telecom-2020_04_11-1010', injectTime: '2020-04-11T02:10:00.000Z' }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    expect(payload.summary.scored).toBe(2);
    expect(payload.cases.map((one: { signals: number }) => one.signals)).toEqual([6, 6]);
    expect(payload.summary.tables['2020_04_11/metric_app.csv']).toEqual({ total: 1, kept: 1, dropped: 0 });
    const first = readFileSync(join(dir, 'work', 'telecom-2020_04_11-1005', 'trace_span.csv'), 'utf8');
    const second = readFileSync(join(dir, 'work', 'telecom-2020_04_11-1010', 'trace_span.csv'), 'utf8');
    expect(first.trim().split('\n')).toHaveLength(2);
    expect(second.trim().split('\n')).toHaveLength(2);
  });

  it('drops a trace row that names no source component, counts it, and still scores the case', () => {
    const { slice, cases, report, dir } = fixture({
      traceRows: [
        `http,${AT},15,True,trace1,span1,span0,adservice,,adservice`,
        `CSF,${AT},25,True,trace1,span2,span0,,,`,
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    expect(payload.summary.tables['2020_04_11/trace_span.csv']).toEqual({ total: 2, kept: 1, dropped: 1 });
    expect(payload.summary.scored).toBe(1);
    expect(payload.cases[0].signals).toBe(6);
    const work = readFileSync(join(dir, 'work', 'telecom-2020_04_11-1005', 'trace_span.csv'), 'utf8');
    expect(work.trim().split('\n')).toHaveLength(2);
  });

  it('fails a case when the slice holds no directory for its date', () => {
    const { slice, cases, report, dir } = fixture({
      cases: [descriptor({ date: '2020_04_13', caseId: 'telecom-2020_04_13-1005' })],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('the slice holds no 2020_04_13 directory');
  });

  it('fails a case when no row falls inside its window', () => {
    const { slice, cases, report, dir } = fixture({
      cases: [
        descriptor({
          windowStart: '2020-04-11T05:00:00.000Z',
          windowEnd: '2020-04-11T05:30:00.000Z',
        }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('no rows fell inside the window');
  });

  it('fails a case when a row is quarantined and names the file and line', () => {
    const { slice, cases, report, dir } = fixture({
      serviceRows: [`1,service_metric,node1,${AT},abc,adservice`],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('1 row(s) quarantined, first at metric/metric_service.csv line 2');
  });

  it('fails a case when the export leaks the answer key beside the criterion it names', () => {
    const { slice, cases, report, dir } = fixture({
      cases: [descriptor({ query: 'The root cause component is adservice; find it.' })],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('does not match openrca-1.0\'s field contract');
    expect(result.stdout).toContain('answer-key-isolated');
  });

  it('requires --slice, --cases, --report and a valid --heap-budget', () => {
    const { slice, cases, report, dir } = fixture();
    const missingSlice = run(['--cases', cases, '--report', report]);
    expect(missingSlice.status).toBe(1);
    expect(missingSlice.stderr).toContain('--slice is required');
    const missingCases = run(['--slice', slice, '--report', report]);
    expect(missingCases.status).toBe(1);
    expect(missingCases.stderr).toContain('--cases is required');
    const missingReport = run(['--slice', slice, '--cases', cases]);
    expect(missingReport.status).toBe(1);
    expect(missingReport.stderr).toContain('--report is required');
    const badBudget = run(['--slice', slice, '--cases', cases, '--report', report, '--heap-budget', 'abc']);
    expect(badBudget.status).toBe(1);
    expect(badBudget.stderr).toContain('--heap-budget');
    const missingSliceDir = run(['--slice', join(dir, 'absent'), '--cases', cases, '--report', report]);
    expect(missingSliceDir.status).toBe(1);
    expect(missingSliceDir.stderr).toContain('does not exist');
    const missingCasesFile = run(['--slice', slice, '--cases', join(dir, 'absent'), '--report', report]);
    expect(missingCasesFile.status).toBe(1);
    expect(missingCasesFile.stderr).toContain('does not exist');
  });

  it('refuses a cases file with no cases or no system, and a slice without telemetry', () => {
    const empty = fixture({ cases: [] });
    const noCases = run([
      '--slice',
      empty.slice,
      '--cases',
      empty.cases,
      '--report',
      empty.report,
      '--work',
      join(empty.dir, 'work'),
    ]);
    expect(noCases.status).toBe(1);
    expect(noCases.stderr).toContain('lists no cases');

    const noSystem = fixture();
    writeFileSync(noSystem.cases, `${JSON.stringify({ cases: [descriptor()] })}\n`);
    const noSystemRun = run([
      '--slice',
      noSystem.slice,
      '--cases',
      noSystem.cases,
      '--report',
      noSystem.report,
      '--work',
      join(noSystem.dir, 'work'),
    ]);
    expect(noSystemRun.status).toBe(1);
    expect(noSystemRun.stderr).toContain('names no system');

    const noTelemetry = fixture();
    rmSync(join(noTelemetry.slice, 'Telecom', 'telemetry'), { recursive: true, force: true });
    const noTelemetryRun = run([
      '--slice',
      noTelemetry.slice,
      '--cases',
      noTelemetry.cases,
      '--report',
      noTelemetry.report,
      '--work',
      join(noTelemetry.dir, 'work'),
    ]);
    expect(noTelemetryRun.status).toBe(1);
    expect(noTelemetryRun.stderr).toContain('does not exist; is --slice the extracted slice root?');
  });

  it('reads the telemetry of a cluster slice from the root the descriptor names', () => {
    const atSeconds = Math.floor(AT / 1000);
    const { slice, cases, report, dir } = fixture({
      root: 'Market/cloudbed-1',
      system: 'Market',
      metricTables: [
        {
          name: 'metric_mesh.csv',
          text:
            'timestamp,cmdb_id,kpi_name,value\n' +
            `${atSeconds},productcatalogservice-0,istio_tcp_sent_bytes.UF,0.0\n`,
        },
        {
          name: 'metric_service.csv',
          text: 'service,timestamp,rr,sr,mrt,count\n' + `adservice-grpc,${atSeconds},100.0,100.0,2.4,61\n`,
        },
      ],
      traceTable: {
        name: 'trace_span.csv',
        text:
          'timestamp,cmdb_id,span_id,trace_id,duration,type,status_code,operation_name,parent_span\n' +
          `${AT + 1000},frontend-0,span1,tr1,120,rpc,0,GET /cart,parent1\n`,
      },
      cases: [
        descriptor({
          caseId: 'market-cloudbed-1-2020_04_11-1005',
          system: 'Market',
        }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(
      'OPENRCA PASS market-cloudbed-1-2020_04_11-1005 signals=6 files=3 oracle=1.00',
    );
  });

  it('refuses a telemetry root that escapes the slice directory', () => {
    const { slice, cases, report, dir } = fixture({ telemetryRoot: '../outside' });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("telemetry root '../outside' is outside the slice");
  });

  it('reads Market tables: quoted metric names, wide service readings and mixed status codes', () => {
    const AT_S = 1647738000; // 2022-03-20T01:00:00Z
    const AT_MS = AT_S * 1000;
    const { slice, cases, report, dir } = fixture({
      root: 'Market/cloudbed-1',
      system: 'Market',
      dateDirs: ['2022_03_20'],
      metricTables: [
        {
          name: 'metric_mesh.csv',
          text:
            'timestamp,cmdb_id,kpi_name,value\n' +
            `${AT_S},productcatalogservice-0,"istio_tcp_sent_bytes.UF,URX",0.0\n`,
        },
        {
          name: 'metric_service.csv',
          text: 'service,timestamp,rr,sr,mrt,count\n' + `adservice-grpc,${AT_S},100.0,100.0,2.4,61\n`,
        },
      ],
      traceTable: {
        name: 'trace_span.csv',
        text:
          'timestamp,cmdb_id,span_id,trace_id,duration,type,status_code,operation_name,parent_span\n' +
          [
            `${AT_MS + 1000},frontend-0,span1,tr1,120,rpc,0,hipstershop.AdService/GetAds,parent1`,
            `${AT_MS + 2000},frontend-0,span2,tr1,130,db,Ok,select,parent1`,
            `${AT_MS + 3000},frontend-0,span3,tr1,140,http,200,GET /cart,parent1`,
            `${AT_MS + 4000},frontend-0,span4,tr1,150,rpc,13,hipstershop.Cart/Add,parent1`,
            `${AT_MS + 5000},,span5,tr1,160,rpc,0,orphan,parent1`,
          ].join('\n') +
          '\n',
      },
      cases: [
        descriptor({
          caseId: 'market-cloudbed-1-2022_03_20-0900',
          system: 'Market',
          date: '2022_03_20',
          component: 'frontend-0',
          injectTime: '2022-03-20T01:00:00.000Z',
          windowStart: '2022-03-20T01:00:00.000Z',
          windowEnd: '2022-03-20T01:30:00.000Z',
        }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    expect(payload.cases[0]).toMatchObject({ status: 'scored', score: 1, signals: 9, files: 3 });
    expect(payload.summary.tables['2022_03_20/metric_mesh.csv']).toEqual({ total: 1, kept: 1, dropped: 0 });
    expect(payload.summary.tables['2022_03_20/metric_service.csv']).toEqual({ total: 1, kept: 1, dropped: 0 });
    expect(payload.summary.tables['2022_03_20/trace_span.csv']).toEqual({ total: 5, kept: 4, dropped: 1 });
    // The wide service row became four readings and kept the metric table's columns quoted.
    const metric = readFileSync(join(dir, 'work', 'market-cloudbed-1-2022_03_20-0900', 'metric_service.csv'), 'utf8');
    expect(metric.trim().split('\n')).toHaveLength(5);
    const mesh = readFileSync(join(dir, 'work', 'market-cloudbed-1-2022_03_20-0900', 'metric_mesh.csv'), 'utf8');
    expect(mesh).toContain('"istio_tcp_sent_bytes.UF,URX"');
    const trace = readFileSync(join(dir, 'work', 'market-cloudbed-1-2022_03_20-0900', 'trace_span.csv'), 'utf8');
    const lines = trace.trim().split('\n');
    expect(lines).toHaveLength(5);
    expect(lines[1]).toContain(',hipstershop.AdService/GetAds,120,OK');
    expect(lines[2]).toContain(',select,130,OK');
    expect(lines[3]).toContain(',GET /cart,140,OK');
    expect(lines[4]).toContain(',hipstershop.Cart/Add,150,ERROR');
  });

  it('reads Market log tables, quoting multi-line bodies and counting unattributable rows', () => {
    const AT_S = 1647738000; // 2022-03-20T01:00:00Z
    const AT_MS = AT_S * 1000;
    const { slice, cases, report, dir } = fixture({
      root: 'Market/cloudbed-1',
      system: 'Market',
      dateDirs: ['2022_03_20'],
      metricTables: [
        { name: 'metric_mesh.csv', text: `timestamp,cmdb_id,kpi_name,value\n${AT_S},frontend-0,cpu,1.0\n` },
      ],
      traceTable: {
        name: 'trace_span.csv',
        text:
          'timestamp,cmdb_id,span_id,trace_id,duration,type,status_code,operation_name,parent_span\n' +
          `${AT_MS + 1000},frontend-0,span1,tr1,120,rpc,0,GET /cart,parent1\n`,
      },
      logTables: [
        {
          name: 'log_proxy.csv',
          text:
            'log_id,timestamp,cmdb_id,log_name,value\n' +
            `id1,${AT_S},frontend-0,log_frontend-envoy_gateway,"""POST /x HTTP/2"" 200"\r\n` +
            '\n' +
            `id2,${AT_S + 1},cartservice-0,log_cart,"line one\r\nline ""two"", with comma"\n` +
            `id3,${AT_S + 3600},frontend-0,log_frontend,outside window\n` +
            `id4,${AT_S + 2},,log_frontend,orphan\n`,
        },
        {
          name: 'log_service.csv',
          text:
            'log_id,timestamp,cmdb_id,log_name,value\n' +
            `id5,${AT_S + 3},currencyservice-0,log_service,"severity: info, message: ""hi"""\n`,
        },
      ],
      cases: [
        descriptor({
          caseId: 'market-cloudbed-1-2022_03_20-0900',
          system: 'Market',
          date: '2022_03_20',
          component: 'frontend-0',
          injectTime: '2022-03-20T01:00:00.000Z',
          windowStart: '2022-03-20T01:00:00.000Z',
          windowEnd: '2022-03-20T01:30:00.000Z',
        }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    // 1 mesh reading + 1 span + 2 proxy rows + 1 service row.
    expect(payload.cases[0]).toMatchObject({ status: 'scored', score: 1, signals: 5, files: 4 });
    expect(payload.summary.tables['2022_03_20/log_proxy.csv']).toEqual({ total: 4, kept: 2, dropped: 1 });
    expect(payload.summary.tables['2022_03_20/log_service.csv']).toEqual({ total: 1, kept: 1, dropped: 0 });
    const logs = readFileSync(join(dir, 'work', 'market-cloudbed-1-2022_03_20-0900', 'log_proxy.csv'), 'utf8');
    expect(logs.startsWith('timestamp,service,message\n')).toBe(true);
    expect(logs).toContain(`${AT_MS},frontend-0,"""POST /x HTTP/2"" 200"\n`);
    expect(logs).toContain(`${AT_MS + 1000},cartservice-0,"line one\nline ""two"", with comma"\n`);
    expect(logs).not.toContain('outside window');
    expect(logs).not.toContain('orphan');
  });

  it('reads Bank log tables: seconds epochs, a multi-line quoted body and an empty body', () => {
    const AT_S = 1615478460; // 2021-03-11T16:01:00Z
    const { slice, cases, report, dir } = fixture({
      root: 'Bank',
      system: 'Bank',
      dateDirs: ['2021_03_12'],
      metricTables: [
        { name: 'metric_app.csv', text: `timestamp,rr,sr,cnt,mrt,tc\n${AT_S},100.0,100.0,99,38.26,ServiceTest5\n` },
        { name: 'metric_container.csv', text: `timestamp,cmdb_id,kpi_name,value\n${AT_S},Tomcat01,CPU,26.4\n` },
      ],
      traceTable: {
        name: 'trace_span.csv',
        text: 'timestamp,cmdb_id,parent_id,span_id,trace_id,duration\n' + `${AT_S * 1000},Tomcat01,parent1,span1,tr1,26\n`,
      },
      logTables: [
        {
          name: 'log_service.csv',
          text:
            'log_id,timestamp,cmdb_id,log_name,value\n' +
            `id1,${AT_S},Tomcat01,gc,"3748789.580: [GC (CMS Initial Mark), 0.19 secs]"\n` +
            `id2,${AT_S + 1},Tomcat02,gc,"line one\nline ""two"" in gc"\n` +
            `id3,${AT_S + 2},Tomcat01,gc,\n`,
        },
      ],
      cases: [
        descriptor({
          caseId: 'bank-2021_03_12-0001',
          system: 'Bank',
          date: '2021_03_12',
          component: 'Tomcat01',
          injectTime: '2021-03-11T16:05:00.000Z',
          windowStart: '2021-03-11T16:00:00.000Z',
          windowEnd: '2021-03-11T16:30:00.000Z',
        }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    // 4 app readings + 1 container reading + 1 span + 3 log rows.
    expect(payload.cases[0]).toMatchObject({ status: 'scored', score: 1, signals: 9, files: 4 });
    expect(payload.summary.tables['2021_03_12/log_service.csv']).toEqual({ total: 3, kept: 3, dropped: 0 });
    const logs = readFileSync(join(dir, 'work', 'bank-2021_03_12-0001', 'log_service.csv'), 'utf8');
    expect(logs).toContain(`${AT_S * 1000},Tomcat01,"3748789.580: [GC (CMS Initial Mark), 0.19 secs]"\n`);
    expect(logs).toContain(`${(AT_S + 1) * 1000},Tomcat02,"line one\nline ""two"" in gc"\n`);
    expect(logs).toContain(`${(AT_S + 2) * 1000},Tomcat01,\n`);
  });

  it('keeps a quoted log body that crosses a read chunk intact', () => {
    const AT_S = 1647738000;
    const body = `${'z'.repeat(65500)}""cut""${'w'.repeat(500)}`;
    const { slice, cases, report, dir } = fixture({
      root: 'Market/cloudbed-1',
      system: 'Market',
      dateDirs: ['2022_03_20'],
      metricTables: [{ name: 'metric_mesh.csv', text: `timestamp,cmdb_id,kpi_name,value\n${AT_S},frontend-0,cpu,1.0\n` }],
      traceTable: {
        name: 'trace_span.csv',
        text:
          'timestamp,cmdb_id,span_id,trace_id,duration,type,status_code,operation_name,parent_span\n' +
          `${AT_S * 1000 + 1000},frontend-0,span1,tr1,120,rpc,0,GET /cart,parent1\n`,
      },
      logTables: [
        {
          name: 'log_proxy.csv',
          text: 'log_id,timestamp,cmdb_id,log_name,value\n' + `id1,${AT_S},frontend-0,log_frontend,"${body}"\n`,
        },
      ],
      cases: [
        descriptor({
          caseId: 'market-cloudbed-1-2022_03_20-0900',
          system: 'Market',
          date: '2022_03_20',
          component: 'frontend-0',
          injectTime: '2022-03-20T01:00:00.000Z',
          windowStart: '2022-03-20T01:00:00.000Z',
          windowEnd: '2022-03-20T01:30:00.000Z',
        }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    expect(payload.cases[0]).toMatchObject({ status: 'scored', signals: 3, files: 3 });
    const logs = readFileSync(join(dir, 'work', 'market-cloudbed-1-2022_03_20-0900', 'log_proxy.csv'), 'utf8');
    expect(logs).toContain(`${'z'.repeat(65500)}""cut""${'w'.repeat(500)}`);
  });

  it('refuses a log table with an unterminated quote, a missing column and a system without a log schema', () => {
    const AT_S = 1647738000;
    const marketCase = descriptor({
      caseId: 'market-cloudbed-1-2022_03_20-0900',
      system: 'Market',
      date: '2022_03_20',
      injectTime: '2022-03-20T01:00:00.000Z',
      windowStart: '2022-03-20T01:00:00.000Z',
      windowEnd: '2022-03-20T01:30:00.000Z',
    });
    const marketBase = {
      root: 'Market/cloudbed-1',
      system: 'Market',
      dateDirs: ['2022_03_20'],
      metricTables: [{ name: 'metric_mesh.csv', text: `timestamp,cmdb_id,kpi_name,value\n${AT_S},frontend-0,cpu,1.0\n` }],
      traceTable: {
        name: 'trace_span.csv',
        text:
          'timestamp,cmdb_id,span_id,trace_id,duration,type,status_code,operation_name,parent_span\n' +
          `${AT_S * 1000 + 1000},frontend-0,span1,tr1,120,rpc,0,GET /cart,parent1\n`,
      },
      cases: [marketCase],
    };
    const unterminated = fixture({
      ...marketBase,
      logTables: [
        {
          name: 'log_proxy.csv',
          text: 'log_id,timestamp,cmdb_id,log_name,value\n' + `id1,${AT_S},frontend-0,log,"unterminated\n`,
        },
      ],
    });
    const unterminatedRun = run([
      '--slice',
      unterminated.slice,
      '--cases',
      unterminated.cases,
      '--report',
      unterminated.report,
      '--work',
      join(unterminated.dir, 'work'),
    ]);
    expect(unterminatedRun.status).toBe(1);
    expect(unterminatedRun.stderr).toContain('2022_03_20/log_proxy.csv: unterminated quoted field');

    const missing = fixture({
      ...marketBase,
      logTables: [
        {
          name: 'log_proxy.csv',
          text: 'log_id,timestamp,cmdb_id,log_name\n' + `id1,${AT_S},frontend-0,log\n`,
        },
      ],
    });
    const missingRun = run([
      '--slice',
      missing.slice,
      '--cases',
      missing.cases,
      '--report',
      missing.report,
      '--work',
      join(missing.dir, 'work'),
    ]);
    expect(missingRun.status).toBe(1);
    expect(missingRun.stderr).toContain("2022_03_20/log_proxy.csv: no 'value' column");

    const telecom = fixture({
      root: 'Telecom',
      system: 'Telecom',
      logTables: [
        {
          name: 'log_proxy.csv',
          text: 'log_id,timestamp,cmdb_id,log_name,value\n' + `id1,${AT_S},frontend-0,log,line\n`,
        },
      ],
    });
    const telecomRun = run([
      '--slice',
      telecom.slice,
      '--cases',
      telecom.cases,
      '--report',
      telecom.report,
      '--work',
      join(telecom.dir, 'work'),
    ]);
    expect(telecomRun.status).toBe(1);
    expect(telecomRun.stderr).toContain("2020_04_11/log_proxy.csv: system 'Telecom' declares no log schema");
  });

  it('reads Bank tables: wide app readings keyed by tc, canonical long metrics and nameless spans', () => {
    const AT_S = 1615478460; // 2021-03-11T16:01:00Z
    const { slice, cases, report, dir } = fixture({
      root: 'Bank',
      system: 'Bank',
      dateDirs: ['2021_03_12'],
      metricTables: [
        {
          name: 'metric_app.csv',
          text:
            'timestamp,rr,sr,cnt,mrt,tc\n' + `${AT_S},100.0,100.0,99,38.26,ServiceTest5\n`,
        },
        {
          name: 'metric_container.csv',
          text:
            'timestamp,cmdb_id,kpi_name,value\n' + `${AT_S},Tomcat01,"OSLinux-CPU,CPUUtil",26.4\n`,
        },
      ],
      traceTable: {
        name: 'trace_span.csv',
        text:
          'timestamp,cmdb_id,parent_id,span_id,trace_id,duration\n' +
          [
            `${AT_S * 1000},Tomcat01,parent1,span1,tr1,26`,
            `1615478520,MG01,parent1,span2,tr2,14`,
          ].join('\n') +
          '\n',
      },
      cases: [
        descriptor({
          caseId: 'bank-2021_03_12-0001',
          system: 'Bank',
          date: '2021_03_12',
          component: 'Tomcat01',
          injectTime: '2021-03-11T16:05:00.000Z',
          windowStart: '2021-03-11T16:00:00.000Z',
          windowEnd: '2021-03-11T16:30:00.000Z',
        }),
      ],
    });
    const result = run(['--slice', slice, '--cases', cases, '--report', report, '--work', join(dir, 'work')]);
    expect(result.status).toBe(0);
    const payload = JSON.parse(readFileSync(report, 'utf8'));
    expect(payload.cases[0]).toMatchObject({ status: 'scored', score: 1, signals: 7, files: 3 });
    expect(payload.summary.tables['2021_03_12/metric_app.csv']).toEqual({ total: 1, kept: 1, dropped: 0 });
    expect(payload.summary.tables['2021_03_12/trace_span.csv']).toEqual({ total: 2, kept: 2, dropped: 0 });
    const app = readFileSync(join(dir, 'work', 'bank-2021_03_12-0001', 'metric_app.csv'), 'utf8');
    expect(app.trim().split('\n')).toHaveLength(5);
    // Seconds and milliseconds both land as epoch milliseconds, and the trace carries the
    // placeholder span name the corpus does not publish.
    const trace = readFileSync(join(dir, 'work', 'bank-2021_03_12-0001', 'trace_span.csv'), 'utf8');
    const lines = trace.trim().split('\n');
    expect(lines[1]).toBe(`${AT_S * 1000},tr1,span1,parent1,Tomcat01,unknown,26,`);
    expect(lines[2]).toBe('1615478520000,tr2,span2,parent1,MG01,unknown,14,');
  });

  it('refuses a system without a telemetry schema and a trace table missing a declared column', () => {
    const unknown = fixture({ system: 'Other', root: 'Other' });
    const unknownRun = run([
      '--slice',
      unknown.slice,
      '--cases',
      unknown.cases,
      '--report',
      unknown.report,
      '--work',
      join(unknown.dir, 'work'),
    ]);
    expect(unknownRun.status).toBe(1);
    expect(unknownRun.stderr).toContain("no telemetry schema for system 'Other'");

    const missing = fixture({
      root: 'Market/cloudbed-1',
      system: 'Market',
      dateDirs: ['2022_03_20'],
      metricTables: [
        { name: 'metric_mesh.csv', text: 'timestamp,cmdb_id,kpi_name,value\n1647738000,a,b,1\n' },
      ],
      traceTable: { name: 'trace_span.csv', text: 'timestamp,cmdb_id,span_id,duration\n1647738000000,a,s,1\n' },
      cases: [
        descriptor({
          caseId: 'market-cloudbed-1-2022_03_20-0900',
          system: 'Market',
          date: '2022_03_20',
          injectTime: '2022-03-20T01:00:00.000Z',
          windowStart: '2022-03-20T01:00:00.000Z',
          windowEnd: '2022-03-20T01:30:00.000Z',
        }),
      ],
    });
    const missingRun = run([
      '--slice',
      missing.slice,
      '--cases',
      missing.cases,
      '--report',
      missing.report,
      '--work',
      join(missing.dir, 'work'),
    ]);
    expect(missingRun.status).toBe(1);
    expect(missingRun.stderr).toContain("2022_03_20/trace_span.csv: no 'trace_id' column");
  });

  it('declares the script it drives', () => {
    expect(DRIVES).toEqual(['scripts/openrca-roundtrip.mjs']);
  });
});
