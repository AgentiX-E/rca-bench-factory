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

interface FixtureOptions {
  appRows?: string[];
  serviceRows?: string[];
  traceRows?: string[];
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
    writeFileSync(
      join(base, 'metric', 'metric_app.csv'),
      `${APP_HEADER}\n${(options.appRows ?? [`adservice,${AT},12.5,100,99,0.99`]).join('\n')}\n`,
    );
    writeFileSync(
      join(base, 'metric', 'metric_service.csv'),
      `${SERVICE_HEADER}\n${(options.serviceRows ?? [`1,service_metric,node1,${AT},42.0,adservice`]).join('\n')}\n`,
    );
    writeFileSync(
      join(base, 'trace', 'trace_span.csv'),
      `${TRACE_HEADER}\n${(options.traceRows ?? [
        `http,${AT},15,True,trace1,span1,span0,adservice,,adservice`,
      ]).join('\n')}\n`,
    );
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
    const { slice, cases, report, dir } = fixture({
      root: 'Market/cloudbed-1',
      system: 'Market',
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

  it('declares the script it drives', () => {
    expect(DRIVES).toEqual(['scripts/openrca-roundtrip.mjs']);
  });
});
