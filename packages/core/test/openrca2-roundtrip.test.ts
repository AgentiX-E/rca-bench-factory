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
const DRIVES = ['scripts/openrca2-roundtrip.mjs'];

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'openrca2-roundtrip.mjs');

/**
 * Ten tiny ZSTD parquet tables plus variants, encoded as base64.
 *
 * A parquet file is written by pyarrow, not by this suite: the point of the
 * fixture is that the reader meets real parquet bytes -- ZSTD pages, a timestamp
 * column, a uint64 duration, a nullable double -- rather than a stub that
 * happens to satisfy the reader's assumptions.
 */
const FIXTURE = JSON.parse(
  readFileSync(join(ROOT, 'packages', 'core', 'test', 'fixtures', 'openrca2-tables.json'), 'utf8'),
) as Record<string, string>;

const TABLE_FILES = Object.keys(FIXTURE)
  .filter((name) => !name.startsWith('variant_'))
  .sort();

/** Suite budget: every test spawns the script over parquet fixtures. */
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

interface CaseDescriptor {
  caseId: string;
  instance: string;
  system: string;
  faultIndex: number;
  component: string;
  faultType: string;
  role: string;
  containers: string[];
  processApplicable: boolean;
  injectTime: string;
  window: { start: string; end: string };
  chain: { step: number; from: string; to: string }[];
  serviceEdges: string[][];
}

function descriptor(overrides: Partial<CaseDescriptor> = {}): CaseDescriptor {
  return {
    caseId: 'inst-a-f0',
    instance: 'inst-a',
    system: 'hs',
    faultIndex: 0,
    component: 'order',
    faultType: 'PodFailure',
    role: 'required',
    containers: [],
    processApplicable: true,
    injectTime: '2026-05-01T09:19:07.000Z',
    window: { start: '2026-05-01T09:14:07.000Z', end: '2026-05-01T09:24:07.000Z' },
    chain: [{ step: 1, from: 'order', to: 'cart' }],
    serviceEdges: [['order', 'cart']],
    ...overrides,
  };
}

const temps: string[] = [];

interface RunFixture {
  tree: string;
  casesFile: string;
  report: string;
  outcome: Outcome;
  reportJson: () => Record<string, unknown>;
}

function fixture(
  options: {
    cases?: CaseDescriptor[];
    replace?: Record<string, string>;
    instances?: string[];
    descriptors?: { write?: boolean; text?: string };
  } = {},
): RunFixture {
  const dir = mkdtempSync(join(tmpdir(), 'openrca2-roundtrip-'));
  temps.push(dir);
  const tree = join(dir, 'ops-lite');
  for (const instance of options.instances ?? ['inst-a']) {
    const caseDir = join(tree, 'cases', instance);
    mkdirSync(caseDir, { recursive: true });
    for (const file of TABLE_FILES) {
      writeFileSync(join(caseDir, file), Buffer.from(FIXTURE[file]!, 'base64'));
    }
    for (const [name, variant] of Object.entries(options.replace ?? {})) {
      writeFileSync(join(caseDir, name), Buffer.from(FIXTURE[variant]!, 'base64'));
    }
  }
  const casesFile = join(dir, 'cases.json');
  const report = join(dir, 'report.json');
  if (options.descriptors?.write !== false) {
    const document = {
      schema: 'rca-bench-openrca2-cases/1',
      cases: options.cases ?? [descriptor()],
    };
    writeFileSync(casesFile, options.descriptors?.text ?? `${JSON.stringify(document, null, 2)}\n`);
  }
  const outcome = run(['--tree', tree, '--cases', casesFile, '--report', report]);
  return {
    tree,
    casesFile,
    report,
    outcome,
    reportJson: () => JSON.parse(readFileSync(report, 'utf8')) as Record<string, unknown>,
  };
}

afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('openrca2-roundtrip', { timeout: FILE_TIMEOUT_MS }, () => {
  it('round-trips a fixture instance at oracle 1.00 and reports what it counted', () => {
    const { outcome, reportJson } = fixture();
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain('OPENRCA2 PASS inst-a-f0 signals=21 steps=1 evidence=1 oracle=1.00');
    const report = reportJson();
    expect(report.schema).toBe('rca-bench-openrca2-scores/1');
    expect(report.targets).toEqual(['openrca-2.0']);
    const summary = report.summary as Record<string, unknown>;
    expect(summary).toMatchObject({
      declared: 1,
      scored: 1,
      skipped: 0,
      failed: 0,
      droppedRows: 3,
      missingRows: 0,
    });
    expect(summary.oracle).toEqual({ min: 1, max: 1, mean: 1, distribution: { '1': 1 } });
    expect(summary.steps).toEqual({ total: 1, withEvidence: 1, withoutEvidence: 0 });
    const cases = report.cases as Record<string, unknown>[];
    expect(cases).toHaveLength(1);
    expect(cases[0]).toMatchObject({
      caseId: 'inst-a-f0',
      status: 'scored',
      score: 1,
      signals: 21,
      steps: 1,
      stepsWithEvidence: 1,
    });
  });

  it('annotates the step with the downstream mean span duration before and after injection', () => {
    const { reportJson } = fixture();
    const cases = reportJson().cases as { evidence: unknown }[];
    // normal cart spans are 10 ms and 20 ms; abnormal are 30 ms and 50 ms.
    expect(cases[0]!.evidence).toEqual([
      { step: 1, service: 'cart', comparator: '>', baselineMs: 15, afterMs: 40 },
    ]);
  });

  it('writes a null metric value as the declared-missing token and counts it as missing, not as a signal', () => {
    const { outcome, reportJson } = fixture({ replace: { 'abnormal_metrics.parquet': 'variant_null_metrics.parquet' } });
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(outcome.stdout).toContain('OPENRCA2 PASS inst-a-f0 signals=20 steps=1 evidence=1 oracle=1.00');
    const summary = reportJson().summary as Record<string, unknown>;
    expect(summary).toMatchObject({ scored: 1, missingRows: 1, droppedRows: 3 });
  });

  it('reads the java.util.logging spellings INFORMATION and SEVERE in the real tables', () => {
    const { outcome, reportJson } = fixture({ replace: { 'abnormal_logs.parquet': 'variant_java_severe_logs.parquet' } });
    expect(outcome.status, outcome.stderr).toBe(0);
    expect((reportJson().summary as Record<string, unknown>).scored).toBe(1);
  });

  it('leaves a step without a checkpoint when the downstream service has no span after injection', () => {
    const { outcome, reportJson } = fixture({ replace: { 'abnormal_traces.parquet': 'variant_no_traces.parquet' } });
    expect(outcome.status, outcome.stderr).toBe(0);
    const report = reportJson();
    expect((report.summary as Record<string, unknown>).steps).toEqual({
      total: 1,
      withEvidence: 0,
      withoutEvidence: 1,
    });
    const cases = report.cases as { evidence: unknown[] }[];
    expect(cases[0]!.evidence).toEqual([]);
  });

  it('fails the case when the ingest quarantines a row, and exits non-zero', () => {
    const { outcome, reportJson } = fixture({ replace: { 'abnormal_logs.parquet': 'variant_bad_severity_logs.parquet' } });
    expect(outcome.status).toBe(1);
    expect(outcome.stdout).toContain('OPENRCA2 FAIL inst-a-f0: 1 row(s) quarantined');
    expect(outcome.stdout).toContain("invalid severity 'CRITICAL'");
    const cases = reportJson().cases as Record<string, unknown>[];
    expect(cases[0]).toMatchObject({ status: 'failed' });
    expect(String(cases[0]!.reason)).toContain('quarantined');
  });

  it('round-trips two required faults of one instance from one read of its tables', () => {
    const { outcome, reportJson } = fixture({
      cases: [
        descriptor(),
        descriptor({
          caseId: 'inst-a-f1',
          faultIndex: 1,
          component: 'cart',
          faultType: 'NetworkDelay',
          chain: [],
        }),
      ],
    });
    expect(outcome.status, outcome.stderr).toBe(0);
    const report = reportJson();
    expect((report.summary as Record<string, unknown>).declared).toBe(2);
    expect((report.summary as Record<string, unknown>).scored).toBe(2);
    const cases = report.cases as Record<string, unknown>[];
    expect(cases.map((one) => one.caseId)).toEqual(['inst-a-f0', 'inst-a-f1']);
    expect(cases.every((one) => one.signals === 21)).toBe(true);
    expect(cases[1]).toMatchObject({ steps: 0, stepsWithEvidence: 0, evidence: [] });
  });

  it('round-trips an instance whose answer key has no edge', () => {
    const { outcome, reportJson } = fixture({
      cases: [descriptor({ chain: [], serviceEdges: [], processApplicable: false })],
    });
    expect(outcome.status, outcome.stderr).toBe(0);
    const report = reportJson();
    expect((report.summary as Record<string, unknown>).steps).toEqual({
      total: 0,
      withEvidence: 0,
      withoutEvidence: 0,
    });
  });

  it('fails cleanly when the descriptor names an instance the tree does not hold', () => {
    const { outcome } = fixture({ cases: [descriptor({ caseId: 'inst-b-f0', instance: 'inst-b' })] });
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("case directory '");
    expect(outcome.stderr).toContain('does not exist; is --tree the ops-lite root?');
  });

  it('fails cleanly when an instance is missing one of its ten tables', () => {
    const dir = mkdtempSync(join(tmpdir(), 'openrca2-roundtrip-'));
    temps.push(dir);
    const tree = join(dir, 'ops-lite');
    mkdirSync(join(tree, 'cases', 'inst-a'), { recursive: true });
    for (const file of TABLE_FILES.filter((name) => name !== 'abnormal_logs.parquet')) {
      writeFileSync(join(tree, 'cases', 'inst-a', file), Buffer.from(FIXTURE[file]!, 'base64'));
    }
    const casesFile = join(dir, 'cases.json');
    writeFileSync(
      casesFile,
      JSON.stringify({ schema: 'rca-bench-openrca2-cases/1', cases: [descriptor()] }),
    );
    const outcome = run(['--tree', tree, '--cases', casesFile, '--report', join(dir, 'report.json')]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('abnormal_logs.parquet');
    expect(outcome.stderr).toContain('does not exist; the instance is incomplete');
  });

  it('refuses a descriptor file with another schema, no cases, or a missing one', () => {
    const wrongSchema = fixture({ descriptors: { text: '{"schema":"other/1","cases":[{}]}' } });
    expect(wrongSchema.outcome.status).toBe(1);
    expect(wrongSchema.outcome.stderr).toContain("says schema 'other/1'");

    const empty = fixture({ descriptors: { text: '{"schema":"rca-bench-openrca2-cases/1","cases":[]}' } });
    expect(empty.outcome.status).toBe(1);
    expect(empty.outcome.stderr).toContain('lists no cases');

    const dir = mkdtempSync(join(tmpdir(), 'openrca2-roundtrip-'));
    temps.push(dir);
    const missing = run([
      '--tree',
      dir,
      '--cases',
      join(dir, 'absent.json'),
      '--report',
      join(dir, 'report.json'),
    ]);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("error: --cases '");
    expect(missing.stderr).toContain("' does not exist");
  });

  it('refuses missing arguments, a missing tree, and an unreadable heap budget', () => {
    const dir = mkdtempSync(join(tmpdir(), 'openrca2-roundtrip-'));
    temps.push(dir);
    expect(run([]).stderr).toContain('--tree is required');
    expect(run(['--tree', dir]).stderr).toContain('--cases is required');
    expect(run(['--tree', dir, '--cases', join(dir, 'c.json')]).stderr).toContain('--report is required');
    expect(run(['--tree', join(dir, 'none'), '--cases', join(dir, 'c.json'), '--report', join(dir, 'r.json')]).stderr).toContain(
      '--tree',
    );
    const casesFile = join(dir, 'cases.json');
    writeFileSync(casesFile, JSON.stringify({ schema: 'rca-bench-openrca2-cases/1', cases: [descriptor()] }));
    const badBudget = run([
      '--tree',
      dir,
      '--cases',
      casesFile,
      '--report',
      join(dir, 'r.json'),
      '--heap-budget',
      'lots',
    ]);
    expect(badBudget.status).toBe(1);
    expect(badBudget.stderr).toContain('--heap-budget');
  });
});
