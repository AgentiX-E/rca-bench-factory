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
const DRIVES = ['scripts/itbench-roundtrip.mjs'];

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'itbench-roundtrip.mjs');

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

/** A bare ground-truth key, shaped like the corpus's unwrapped spelling. */
const TRUTH_ONE = [
  '---',
  'metadata:',
  '  version: "v1"',
  'fault:',
  '  - entity:',
  '      name: ad',
  '      kind: Service',
  '    condition: High error rate',
  '    category: Resource Unavailable',
  '    fault_mechanism: custom(flagd)',
  'alerts:',
  '  - id: RequestErrorRate',
  '    group_id: ad-service-1',
  '    metadata:',
  '      description: Error rate is Above Threshold',
  'groups:',
  '  - id: ad-service-1',
  '    kind: Service',
  '    namespace: otel-demo',
  '    root_cause: true',
  '  - id: ad-pod-1',
  '    kind: Pod',
  '    namespace: otel-demo',
  '    filter:',
  '      - ad-.*',
  'propagations:',
  '  - source: ad-service-1',
  '    target: ad-pod-1',
  '    condition: ad service overloaded',
  '    effect: ad pod restarts',
  '',
].join('\n');

/** The `apiVersion` / `kind: GroundTruth` / `spec` spelling, with the corpus's other shapes. */
const TRUTH_TWO = [
  '---',
  'apiVersion: itbench.io/v1',
  'kind: GroundTruth',
  'metadata:',
  '  name: scenario-2',
  'spec:',
  '  fault:',
  '    - entity:',
  '        name: flagd-config',
  '        kind: ConfigMap',
  '      condition: "Feature flag \\"prod\\" enabled"',
  '      category: Configuration Setting',
  '      fault_mechanism: custom(flagd)',
  '  alerts:',
  '    - id: RequestLatency',
  '      group_id: svc-1',
  '      text: Latency is above threshold',
  '    - id: RequestLatency',
  '      group_id: svc-1',
  '      text: Latency is above threshold',
  '  groups:',
  '    - id: cfg-1',
  '      kind: ConfigMap',
  '      namespace: otel-demo',
  '      root_cause: true',
  '    - id: svc-1',
  '      kind: Service',
  '      namespace: otel-demo',
  '  aliases:',
  '    - - cfg-1',
  '      - svc-1',
  '  propagations:',
  '    - source: cfg-1',
  '      target: svc-1',
  '      condition: flag on',
  '      effect: latency rises',
  '    - source: svc-1',
  '      target: ghost-pod-1',
  '      condition: latency rises',
  "      effect: ''",
  '',
].join('\n');

const POD_METRICS = [
  'metric_name\ttimestamp\tvalue\tpod_name\tnamespace\ttags',
  "container_cpu_usage_seconds_total\t2025-12-15 17:24:12.127\t0.059627\tad-1\totel-demo\t{'cpu': 'total'}",
  "container_cpu_usage_seconds_total\t2025-12-15 17:24:22.127\t0.066\tad-1\totel-demo\t{'cpu': 'total'}",
  '',
].join('\n');

const SERVICE_METRICS = [
  'metric_name\ttimestamp\tvalue\tservice_name\tnamespace\tbucket_le\ttags\tmetric_type\tstatus_code',
  'traces_span_metrics_duration_milliseconds_bucket\t2025-12-15 17:24:30.680\t50.0\tfrontend\totel-demo\t8.0\t{}\thistogram\t200',
  '',
].join('\n');

const SCENARIO_TWO_METRICS = [
  'metric_name\ttimestamp\tvalue\tpod_name\tnamespace\ttags',
  "container_memory_usage_bytes\t2025-12-15 17:24:12.127\t4096\tflagd-1\totel-demo\t{'cpu': 'total'}",
  "container_memory_usage_bytes\t2025-12-15 17:24:22.127\tNaN\tflagd-1\totel-demo\t{'cpu': 'total'}",
  '',
].join('\n');

interface ScenarioFixture {
  truth?: string;
  metrics?: Record<string, string>;
  omitMetricsDir?: boolean;
}

const temps: string[] = [];

interface RunFixture {
  tree: string;
  report: string;
  outcome: Outcome;
  reportJson: () => Record<string, unknown>;
}

/**
 * Write a fixture tree with two default scenarios, overridden by `patch`.
 *
 * `patch` replaces a scenario entirely (or removes it with `null`). The second
 * default scenario carries the spec wrapper, a repeated alert, an unlisted
 * propagation endpoint, the `text` alert spelling, a quoted scalar with an
 * escape and a `NaN` metric value -- every shape the corpus writes.
 */
function fixture(patch: Record<string, ScenarioFixture | null> = {}): RunFixture {
  const dir = mkdtempSync(join(tmpdir(), 'itbench-roundtrip-'));
  temps.push(dir);
  const tree = join(dir, 'itbench');
  const scenarios: Record<string, ScenarioFixture> = {
    'Scenario-1': { truth: TRUTH_ONE, metrics: { 'pod_ad_raw.tsv': POD_METRICS, 'service_frontend_raw.tsv': SERVICE_METRICS } },
    'Scenario-2': { truth: TRUTH_TWO, metrics: { 'pod_flagd_raw.tsv': SCENARIO_TWO_METRICS } },
    ...patch,
  };
  for (const [name, content] of Object.entries(scenarios)) {
    if (content === null) continue;
    const base = join(tree, 'snapshots', 'sre', 'v0.2-TEST', name);
    if (!content.omitMetricsDir) mkdirSync(join(base, 'metrics'), { recursive: true });
    else mkdirSync(base, { recursive: true });
    writeFileSync(join(base, 'ground_truth.yaml'), content.truth ?? '');
    for (const [file, text] of Object.entries(content.metrics ?? {})) writeFileSync(join(base, 'metrics', file), text);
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

describe('itbench-roundtrip', { timeout: FILE_TIMEOUT_MS }, () => {
  it('round-trips both fixture scenarios at oracle 1.00 and reports what it counted', () => {
    const { outcome, reportJson } = fixture();
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain('ITBENCH PASS Scenario-1 signals=3 missing=0 alerts=1 oracle=1.00');
    expect(outcome.stdout).toContain('ITBENCH PASS Scenario-2 signals=1 missing=1 alerts=1 oracle=1.00');
    expect(outcome.stdout).toContain('ITBENCH 2 of 2 scenario(s) round-tripped at oracle=1.00; 0 failed');
    const report = reportJson();
    expect(report.schema).toBe('rca-bench-itbench-scores/1');
    expect(report.targets).toEqual(['itbench']);
    const summary = report.summary as Record<string, unknown>;
    expect(summary).toMatchObject({
      declared: 2,
      scored: 2,
      failed: 0,
      signals: 4,
      missingRows: 1,
      duplicateAlerts: 1,
      danglingEndpoints: 1,
    });
    expect(summary.oracle).toEqual({ min: 1, max: 1, mean: 1, distribution: { '1': 2 } });
    const cases = report.cases as Record<string, unknown>[];
    expect(cases.map((one) => one.caseId)).toEqual(['Scenario-1', 'Scenario-2']);
    expect(cases[0]).toMatchObject({
      status: 'scored',
      score: 1,
      signals: 3,
      missing: 0,
      alerts: 1,
      propagations: 1,
      entities: 2,
      scenarioClass: 'HighCPU',
    });
    expect(cases[0]).not.toHaveProperty('duplicateAlerts');
    expect(cases[0]).not.toHaveProperty('danglingEndpoints');
    expect(cases[1]).toMatchObject({
      status: 'scored',
      score: 1,
      signals: 1,
      missing: 1,
      alerts: 1,
      propagations: 2,
      entities: 3,
      scenarioClass: 'Misconfiguration',
      duplicateAlerts: 1,
      danglingEndpoints: ['ghost-pod-1'],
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
    const dir = mkdtempSync(join(tmpdir(), 'itbench-roundtrip-budget-'));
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

  it('refuses a tree directory that does not exist, one without snapshots/sre and one holding no scenario', () => {
    const missing = run(['--tree', '/tmp/itbench-does-not-exist', '--report', '/tmp/unused.json']);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('does not exist');
    const dir = mkdtempSync(join(tmpdir(), 'itbench-roundtrip-empty-'));
    temps.push(dir);
    const notATree = run(['--tree', dir, '--report', join(dir, 'r.json')]);
    expect(notATree.status).toBe(1);
    expect(notATree.stderr).toContain('is --tree the ITBench-Lite root?');
    mkdirSync(join(dir, 'snapshots', 'sre'), { recursive: true });
    const empty = run(['--tree', dir, '--report', join(dir, 'r.json')]);
    expect(empty.status).toBe(1);
    expect(empty.stderr).toContain('holds no Scenario-* directory with a ground_truth.yaml');
  });

  it('refuses malformed ground-truth documents, naming the defect', () => {
    const bad = (truth: string, wanted: string): void => {
      const { outcome } = fixture({ 'Scenario-1': { truth, metrics: { 'pod_ad_raw.tsv': POD_METRICS } } });
      expect(outcome.status, wanted).toBe(1);
      expect(outcome.stdout, wanted).toContain(wanted);
    };
    bad(TRUTH_ONE.replace('    root_cause: true\n', ''), 'declares 0 root_cause group(s), expected 1');
    bad(TRUTH_ONE.replace('category: Resource Unavailable', 'category: Mystery'), "fault category 'Mystery' is not a word the projection table holds");
    bad(TRUTH_ONE.replace('    fault_mechanism: custom(flagd)\n', ''), 'states no fault_mechanism');
    bad(TRUTH_ONE.replace('    condition: High error rate\n', ''), 'states no fault condition');
    bad(TRUTH_ONE.replace('      description: Error rate is Above Threshold\n', ''), "alert 'RequestErrorRate' carries no description");
    bad(TRUTH_ONE.replace('    group_id: ad-service-1\n', ''), "alert 'RequestErrorRate' names no group_id");
    bad(TRUTH_ONE.replace('  - source: ad-service-1\n    target: ad-pod-1\n', '  - target: ad-pod-1\n'), 'propagation 1 does not name a source and a target');
    bad(TRUTH_ONE.replace('  - id: ad-pod-1', '  - id: ad-service-1'), "names group 'ad-service-1' twice");
    bad(TRUTH_ONE.replace('    condition: High error rate', '    condition: [a, b]'), 'flow collection or block scalar \'[a, b]\' is outside this reader');
    bad('', 'the document is empty');
    bad(TRUTH_ONE.replace('    condition: High error rate', '    condition: "bad \\u12"'), 'bad \\u escape');
    bad(TRUTH_ONE.replace('    condition: High error rate', '    condition: "oops \\q"'), 'bad escape');
    bad(TRUTH_ONE.replace('    condition: High error rate', '    condition: "oops'), 'unterminated quoted scalar');
    bad(TRUTH_ONE.replace('    condition: High error rate', "    condition: 'oops"), 'unterminated single-quoted scalar');
    bad('a: 1\nfoo\n', 'expected a mapping key on line 2');
    bad('a:\n    b: 2\n  c: 3\n', 'unexpected content on line 3');
  });

  it('crashes with the system error when a metrics table cannot be read at all', () => {
    const dir = mkdtempSync(join(tmpdir(), 'itbench-roundtrip-unreadable-'));
    temps.push(dir);
    const tree = join(dir, 'itbench');
    const base = join(tree, 'snapshots', 'sre', 'v0.2-TEST', 'Scenario-1');
    mkdirSync(join(base, 'metrics', 'broken.tsv'), { recursive: true });
    writeFileSync(join(base, 'ground_truth.yaml'), TRUTH_ONE);
    const outcome = run(['--tree', tree, '--report', join(dir, 'r.json')]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('EISDIR');
  });

  it('refuses malformed metrics tables, naming the defect', () => {
    const badMetrics = (metrics: Record<string, string> | undefined, wanted: string, omit?: boolean): void => {
      const { outcome } = fixture({
        'Scenario-1': { truth: TRUTH_ONE, metrics, ...(omit === true ? { omitMetricsDir: true } : {}) },
      });
      expect(outcome.status, wanted).toBe(1);
      expect(outcome.stdout, wanted).toContain(wanted);
    };
    badMetrics(undefined, 'metrics/ does not exist', true);
    badMetrics({}, 'metrics/ holds no .tsv table');
    badMetrics({ 'pod.tsv': 'metric_name\tvalue\nx\t1\n' }, 'header lacks metric_name/timestamp/value and a service column');
    badMetrics({ 'pod.tsv': 'metric_name\ttimestamp\tvalue\tpod_name\ttags\n' }, 'has no data row');
    badMetrics(
      { 'pod.tsv': 'metric_name\ttimestamp\tvalue\tpod_name\ttags\nx\t2025-12-15 17:24:12.127\t1\n' },
      'line 2 has 3 cells, the header 5',
    );
    badMetrics(
      { 'pod.tsv': 'metric_name\ttimestamp\tvalue\tpod_name\ttags\nx\tnot-a-time\t1\tad-1\t{}\n' },
      "time 'not-a-time' is unreadable",
    );
    badMetrics(
      { 'pod.tsv': 'metric_name\ttimestamp\tvalue\tpod_name\ttags\nx\t2025-12-15 17:24:12.127\toops\tad-1\t{}\n' },
      "value 'oops' is neither a number nor a NaN token",
    );
  });

  it('fails a scenario and scores the rest when one answer key is refused', () => {
    const { outcome, reportJson } = fixture({
      'Scenario-1': { truth: TRUTH_ONE.replace('category: Resource Unavailable', 'category: Mystery'), metrics: { 'pod_ad_raw.tsv': POD_METRICS } },
    });
    expect(outcome.status).toBe(1);
    expect(outcome.stdout).toContain('ITBENCH FAIL Scenario-1:');
    const summary = reportJson().summary as Record<string, unknown>;
    expect(summary.failed).toBe(1);
    expect(summary.scored).toBe(1);
  });

  it('reads an unlisted propagation endpoint as an external entity and reports it per case', () => {
    const { outcome, reportJson } = fixture();
    expect(outcome.status, outcome.stderr).toBe(0);
    const cases = reportJson().cases as Record<string, unknown>[];
    expect(cases[1]).toMatchObject({ danglingEndpoints: ['ghost-pod-1'] });
  });

  it('folds a plain scalar that continues on a deeper line', () => {
    // Scenario-17 writes one propagation condition across two lines; YAML folds
    // the line break to a space.
    const folded = TRUTH_ONE.replace(
      '    condition: ad service overloaded',
      '    condition: ad service\n      overloaded under load',
    );
    const { outcome, reportJson } = fixture({
      'Scenario-1': { truth: folded, metrics: { 'pod_ad_raw.tsv': POD_METRICS } },
    });
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain('ITBENCH PASS Scenario-1');
    const cases = reportJson().cases as Record<string, unknown>[];
    expect(cases[0]).toMatchObject({ status: 'scored', score: 1 });
  });

  it('collapses an exactly repeated group declaration and counts it', () => {
    // Scenario-18 declares its Schedule group twice with identical fields.
    const duplicated = TRUTH_ONE.replace(
      '  - id: ad-pod-1\n    kind: Pod\n    namespace: otel-demo\n    filter:\n      - ad-.*\n',
      '  - id: ad-pod-1\n    kind: Pod\n    namespace: otel-demo\n    filter:\n      - ad-.*\n' +
        '  - id: ad-pod-1\n    kind: Pod\n    namespace: otel-demo\n    filter:\n      - ad-.*\n',
    );
    const { outcome, reportJson } = fixture({
      'Scenario-1': { truth: duplicated, metrics: { 'pod_ad_raw.tsv': POD_METRICS } },
    });
    expect(outcome.status, outcome.stderr).toBe(0);
    const report = reportJson();
    const summary = report.summary as Record<string, unknown>;
    expect(summary.duplicateGroups).toBe(1);
    const cases = report.cases as Record<string, unknown>[];
    expect(cases[0]).toMatchObject({ status: 'scored', entities: 2, duplicateGroups: 1 });
  });
});
