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
const DRIVES = ['scripts/cloudopsbench-roundtrip.mjs'];

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'cloudopsbench-roundtrip.mjs');

/** Suite budget: every test spawns the script over a small fixture tree. */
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

const METADATA_ADMISSION = {
  namespace: 'boutique',
  query: 'Service Availability Disruption.',
  difficulty: 'medium',
  result: {
    fault_taxonomy: 'Admission_Fault',
    fault_object: 'app/adservice',
    root_cause: 'missing_service_account',
  },
};

const METADATA_PERFORMANCE = {
  namespace: 'boutique',
  query: 'Service quality degradation.',
  difficulty: 'easy',
  result: {
    fault_taxonomy: 'Performance_Fault',
    fault_object: 'app/adservice',
    root_cause: 'pod_cpu_overload',
  },
};

/** The log shapes the corpus writes: ISO prefix + log4j object, ISO prefix + text, bare JSON object, and a .NET continuation line with no stamp. */
const LOGS_ADMISSION = {
  adservice: [
    '2026-05-18T21:54:34.027884427+08:00 {"level":"INFO","message":"AdService starting."}',
    'info: Microsoft.Hosting.Lifetime[14]',
  ],
  cartservice: [
    '{"severity":"info","timestamp":"2026-05-18T11:08:16.114239432Z","message":"Tracing enabled"}',
    '2026-05-18T21:54:35.000000000+08:00 Now listening on: http://[::]:7070',
  ],
};

const METRICS_PERFORMANCE = [
  'time,adservice-cpu,adservice-rps',
  '2025-12-25 15:42:15,0.035,11.8',
  '2025-12-25 15:42:20,0.036,',
  '',
].join('\n');

const LOGS_PERFORMANCE = {
  adservice: ['2025-12-25T15:42:16.000000000+08:00 {"level":"INFO","message":"hello"}'],
};

const ALERT_PERFORMANCE = {
  status: 'has_anomalies',
  alerts: [
    {
      type: 'Service',
      name: 'adservice',
      time_range: '2025-12-25 15:42:17 ~ 2025-12-25 15:42:18',
      status: 'ABNORMAL',
      evidence: [],
    },
  ],
};

interface CaseFixture {
  metadata?: unknown;
  metadataText?: string;
  logs?: unknown;
  logsText?: string;
  metrics?: string;
  alert?: unknown;
  omitLogs?: boolean;
  omitMetrics?: boolean;
}

const temps: string[] = [];

interface RunFixture {
  tree: string;
  report: string;
  outcome: Outcome;
  reportJson: () => Record<string, unknown>;
}

/**
 * Write a fixture tree with the two default cases, overridden by `patch`.
 *
 * `patch` replaces a case entirely (or removes it with `null`), so a test that
 * wants one malformed file keeps every other file the round trip reads intact.
 */
function fixture(patch: Record<string, CaseFixture | null> = {}): RunFixture {
  const dir = mkdtempSync(join(tmpdir(), 'cloudopsbench-roundtrip-'));
  temps.push(dir);
  const tree = join(dir, 'cloud-opsbench');
  const cases: Record<string, CaseFixture> = {
    'boutique/admission/1': {
      metadata: METADATA_ADMISSION,
      logs: LOGS_ADMISSION,
      alert: {},
    },
    'boutique/performance/1': {
      metadata: METADATA_PERFORMANCE,
      metrics: METRICS_PERFORMANCE,
      logs: LOGS_PERFORMANCE,
      alert: ALERT_PERFORMANCE,
    },
    ...patch,
  };
  for (const [key, content] of Object.entries(cases)) {
    if (content === null) continue;
    const [system, category, caseId] = key.split('/');
    const base = join(tree, 'benchmark', system!, category!, caseId!);
    const raw = join(base, 'raw_data');
    mkdirSync(raw, { recursive: true });
    writeFileSync(
      join(base, 'metadata.json'),
      content.metadataText ?? `${JSON.stringify(content.metadata, null, 2)}\n`,
    );
    if (content.logsText !== undefined) writeFileSync(join(raw, 'logs.json'), content.logsText);
    else if (!content.omitLogs && content.logs !== undefined) {
      writeFileSync(join(raw, 'logs.json'), `${JSON.stringify(content.logs)}\n`);
    }
    if (content.metrics !== undefined) writeFileSync(join(raw, 'metrics.csv'), content.metrics);
    if (content.alert !== undefined) writeFileSync(join(raw, 'alert.json'), `${JSON.stringify(content.alert)}\n`);
  }
  const report = join(dir, 'report.json');
  const outcome = run(['--tree', tree, '--report', report]);
  return {
    tree,
    report,
    outcome,
    reportJson: () => JSON.parse(readFileSync(report, 'utf8')) as Record<string, unknown>,
  };
}

afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('cloudopsbench-roundtrip', { timeout: FILE_TIMEOUT_MS }, () => {
  it('round-trips both fixture cases at oracle 1.00 and reports what it counted', () => {
    const { outcome, reportJson } = fixture();
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain('CLOUDOPS PASS boutique/admission/1 signals=3 dropped=1 missing=0 oracle=1.00');
    expect(outcome.stdout).toContain('CLOUDOPS PASS boutique/performance/1 signals=4 dropped=0 missing=1 oracle=1.00');
    expect(outcome.stdout).toContain('CLOUDOPS 2 of 2 case(s) round-tripped at oracle=1.00; 0 failed');
    const report = reportJson();
    expect(report.schema).toBe('rca-bench-cloudopsbench-scores/1');
    expect(report.targets).toEqual(['cloud-opsbench']);
    const summary = report.summary as Record<string, unknown>;
    expect(summary).toMatchObject({
      declared: 2,
      scored: 2,
      failed: 0,
      signals: 7,
      droppedLines: 1,
      missingRows: 1,
    });
    expect(summary.oracle).toEqual({ min: 1, max: 1, mean: 1, distribution: { '1': 2 } });
    const cases = report.cases as Record<string, unknown>[];
    expect(cases.map((one) => one.caseId)).toEqual(['boutique/admission/1', 'boutique/performance/1']);
    expect(cases[0]).toMatchObject({
      status: 'scored',
      score: 1,
      signals: 3,
      dropped: 1,
      missing: 0,
      taxonomy: 'Admission_Fault',
      difficulty: 'medium',
    });
    expect(cases[1]).toMatchObject({
      status: 'scored',
      score: 1,
      signals: 4,
      dropped: 0,
      missing: 1,
      taxonomy: 'Performance_Fault',
      difficulty: 'easy',
    });
  });

  it('reports the peak heap and the configured heap budget', () => {
    const { outcome, reportJson } = fixture();
    expect(outcome.status, outcome.stderr).toBe(0);
    const cost = (reportJson().summary as { cost: Record<string, number> }).cost;
    expect(cost.heapLimitMb).toBeGreaterThan(0);
    expect(cost.heapBudgetMb).toBe(cost.heapLimitMb);
    expect(cost.peakMb).toBeGreaterThan(0);
    expect(cost.totalMs).toBeGreaterThan(0);
  });

  it('accepts an explicit --heap-budget and reports it beside the limit', () => {
    const { tree } = fixture();
    const dir = mkdtempSync(join(tmpdir(), 'cloudopsbench-roundtrip-budget-'));
    temps.push(dir);
    const report = join(dir, 'report.json');
    const outcome = run(['--tree', tree, '--report', report, '--heap-budget', '3072']);
    expect(outcome.status, outcome.stderr).toBe(0);
    const summary = (JSON.parse(readFileSync(report, 'utf8')) as { summary: { cost: Record<string, number> } })
      .summary;
    expect(summary.cost.heapBudgetMb).toBe(3072);
  });

  it('refuses a missing --tree and a missing --report, naming the flag', () => {
    const noTree = run(['--report', '/tmp/unused.json']);
    expect(noTree.status).toBe(1);
    expect(noTree.stderr).toContain('--tree is required');
    const noReport = run(['--tree', '/tmp']);
    expect(noReport.status).toBe(1);
    expect(noReport.stderr).toContain('--report is required');
  });

  it('refuses a --heap-budget that is not a positive whole number of megabytes', () => {
    const outcome = run(['--tree', '/tmp', '--report', '/tmp/unused.json', '--heap-budget', 'abc']);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('--heap-budget');
  });

  it('refuses a tree directory that does not exist', () => {
    const outcome = run(['--tree', '/tmp/cloud-opsbench-does-not-exist', '--report', '/tmp/unused.json']);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('does not exist');
  });

  it('refuses a directory without a benchmark tree and one whose benchmark holds no case', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cloudopsbench-roundtrip-empty-'));
    temps.push(dir);
    const notATree = run(['--tree', dir, '--report', join(dir, 'r.json')]);
    expect(notATree.status).toBe(1);
    expect(notATree.stderr).toContain('is --tree the Cloud-OpsBench root?');
    mkdirSync(join(dir, 'benchmark', 'boutique'), { recursive: true });
    const empty = run(['--tree', dir, '--report', join(dir, 'r.json')]);
    expect(empty.status).toBe(1);
    expect(empty.stderr).toContain('holds no case directory');
  });

  it('refuses a logs.json that is not valid JSON', () => {
    const { outcome } = fixture({ 'boutique/admission/1': { metadata: METADATA_ADMISSION, logsText: '{broken' } });
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('is not valid JSON');
  });

  it('refuses a logs.json that is not an object and one whose service value is neither an array nor a string', () => {
    const arrayLogs = fixture({ 'boutique/admission/1': { metadata: METADATA_ADMISSION, logs: ['not', 'a', 'map'] } });
    expect(arrayLogs.outcome.status).toBe(1);
    expect(arrayLogs.outcome.stderr).toContain('logs.json is not an object');
    const badService = fixture({
      'boutique/admission/1': { metadata: METADATA_ADMISSION, logs: { adservice: { lines: [] } } },
    });
    expect(badService.outcome.status).toBe(1);
    expect(badService.outcome.stderr).toContain("logs.json['adservice'] is neither an array nor a string");
  });

  it('reads a trainticket-style logs.json whose services map to newline-joined strings', () => {
    const text = [
      '2026-03-16T14:20:00.245741365+08:00 2026-03-16 06:20:00.245  INFO 1 --- [io-12031-exec-6] OrderController : [queryOrders]',
      '',
      'continuation line without a timestamp',
      '2026-03-16T14:20:00.255003440+08:00 2026-03-16 06:20:00.254  WARN 1 --- [io-12031-exec-7] OrderServiceImpl : [queryOrders]',
    ].join('\n');
    const { outcome, reportJson } = fixture({
      'boutique/admission/1': {
        metadata: METADATA_ADMISSION,
        logs: { 'ts-order-service': text, nacos: '' },
      },
    });
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain('CLOUDOPS PASS boutique/admission/1 signals=2 dropped=1 missing=0 oracle=1.00');
    const summary = reportJson().summary as Record<string, unknown>;
    expect(summary).toMatchObject({ scored: 2, signals: 6, droppedLines: 1 });
  });

  it('refuses a metrics.csv with no data row, a column without <service>-<metric>, a short row and an unreadable time', () => {
    const headerOnly = fixture({
      'boutique/performance/1': {
        metadata: METADATA_PERFORMANCE,
        logs: LOGS_PERFORMANCE,
        metrics: 'time,adservice-cpu\n',
      },
    });
    expect(headerOnly.outcome.status).toBe(1);
    expect(headerOnly.outcome.stderr).toContain('has no data row');
    const badColumn = fixture({
      'boutique/performance/1': {
        metadata: METADATA_PERFORMANCE,
        logs: LOGS_PERFORMANCE,
        metrics: 'time,cpu\n2025-12-25 15:42:15,1\n',
      },
    });
    expect(badColumn.outcome.status).toBe(1);
    expect(badColumn.outcome.stderr).toContain('is not <service>-<metric>');
    const shortRow = fixture({
      'boutique/performance/1': {
        metadata: METADATA_PERFORMANCE,
        logs: LOGS_PERFORMANCE,
        metrics: 'time,adservice-cpu,adservice-rps\n2025-12-25 15:42:15,1\n',
      },
    });
    expect(shortRow.outcome.status).toBe(1);
    expect(shortRow.outcome.stderr).toContain('row has 2 cells, the header 3');
    const badTime = fixture({
      'boutique/performance/1': {
        metadata: METADATA_PERFORMANCE,
        logs: LOGS_PERFORMANCE,
        metrics: 'time,adservice-cpu\nnot-a-time,1\n',
      },
    });
    expect(badTime.outcome.status).toBe(1);
    expect(badTime.outcome.stderr).toContain("metrics.csv time 'not-a-time' is unreadable");
  });

  it('fails a case whose metadata is missing a required string, naming the case and exiting non-zero', () => {
    const { outcome, reportJson } = fixture({
      'boutique/admission/1': {
        metadata: { namespace: 'boutique', query: 'q', difficulty: 'easy', result: { fault_taxonomy: 'Admission_Fault' } },
        logs: LOGS_ADMISSION,
      },
    });
    expect(outcome.status).toBe(1);
    expect(outcome.stdout).toContain('CLOUDOPS FAIL boutique/admission/1:');
    const report = reportJson();
    expect((report.summary as Record<string, unknown>).failed).toBe(1);
    expect((report.summary as Record<string, unknown>).scored).toBe(1);
  });

  it('fails a case whose metadata has no result object, an unknown taxonomy, an unknown difficulty or no timestamped telemetry', () => {
    const noResult = fixture({
      'boutique/admission/1': { metadata: { namespace: 'boutique', query: 'q', difficulty: 'easy' }, logs: LOGS_ADMISSION },
    });
    expect(noResult.outcome.status).toBe(1);
    expect(noResult.outcome.stdout).toContain('carries no result object');
    const badTaxonomy = fixture({
      'boutique/admission/1': {
        metadata: {
          ...METADATA_ADMISSION,
          result: { ...METADATA_ADMISSION.result, fault_taxonomy: 'Not_A_Word' },
        },
        logs: LOGS_ADMISSION,
      },
    });
    expect(badTaxonomy.outcome.status).toBe(1);
    expect(badTaxonomy.outcome.stdout).toContain("taxonomy 'Not_A_Word' is not a word the exporter publishes");
    const badDifficulty = fixture({
      'boutique/admission/1': { metadata: { ...METADATA_ADMISSION, difficulty: 'trivial' }, logs: LOGS_ADMISSION },
    });
    expect(badDifficulty.outcome.status).toBe(1);
    expect(badDifficulty.outcome.stdout).toContain("difficulty 'trivial' is not a word the contract publishes");
    const noTelemetry = fixture({
      'boutique/admission/1': { metadata: METADATA_ADMISSION, logs: { adservice: ['no timestamp here'] } },
    });
    expect(noTelemetry.outcome.status).toBe(1);
    expect(noTelemetry.outcome.stdout).toContain('carries no timestamped telemetry reading');
  });
});
