import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { run } from '../src/run.js';
import { exportOpenRca } from '@agentix-e/rca-bench-factory-core';
import type { IrBundle } from '@agentix-e/rca-bench-factory-core';

/**
 * `rca-bench` runner tests.
 *
 * The runner is exercised end-to-end against a real temporary directory: real
 * files are written and read back, the exported artefacts are real exporter
 * output, and stdout/stderr are captured through the injected sinks. No mocking
 * library is used; the only injection is the working directory and the two
 * output sinks, which keeps the suite hermetic without faking the filesystem.
 */

const dirs: string[] = [];

async function makeDir(): Promise<string> {
  const d = await mkdtemp(join(tmpdir(), 'rca-bench-cli-'));
  dirs.push(d);
  return d;
}

afterEach(async () => {
  await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
  dirs.length = 0;
});

function sha256(content: string): string {
  return createHash('sha256').update(content).digest('hex');
}

function minimalBundle(): IrBundle {
  return {
    irVersion: '2.0',
    graph: {
      entities: [
        { entityId: 'service:default/order', kind: 'service', name: 'order', namespace: 'default', aliases: [] },
      ],
      edges: [],
    },
    cases: [
      {
        caseId: 'case-001',
        system: 'order-prod',
        environment: { system: 'order-prod', version: 'v1.2.3' },
        injectTime: '2026-09-06T00:10:00.000Z',
        window: { start: '2026-09-06T00:00:00.000Z', end: '2026-09-06T00:20:00.000Z' },
        fault: { type: 'cpu', category: 'resource', injectionMethod: 'chaos-mesh' },
        groundTruth: {
          rootCauseEntityId: 'service:default/order',
          rootCauseComponent: 'order',
          rootCauseReason: 'CPU saturation on the order service',
        },
        query: 'The order service became slow. Find the root cause.',
        difficulty: 'L2',
        answerKeyIsolated: true,
      },
    ],
    signals: {
      'case-001': [
        {
          irVersion: '2.0',
          resource: { 'service.name': 'order' },
          timestamp: '2026-09-06T00:10:00.000Z',
          signal: 'metric',
          payload: { kind: 'metric', name: 'cpu_usage', value: 95, unit: '%' },
        },
      ],
    },
  };
}

const METRIC_CSV =
  'timestamp,cmdb_id,kpi_name,value\n2026-09-06T00:00:00Z,order-pod-1,cpu_usage,20\n2026-09-06T00:10:00Z,order-pod-1,cpu_usage,95\n';

function minimalDraft(): Record<string, unknown> {
  return {
    graph: {
      entities: [
        { entityId: 'service:default/order', kind: 'service', name: 'order', namespace: 'default', aliases: [] },
      ],
      edges: [],
    },
    case: {
      caseId: 'case-001',
      system: 'order-prod',
      injectTime: '2026-09-06T00:10:00.000Z',
      window: { start: '2026-09-06T00:00:00.000Z', end: '2026-09-06T00:20:00.000Z' },
      fault: { type: 'cpu' },
      groundTruth: {
        rootCauseEntityId: 'service:default/order',
        rootCauseComponent: 'order',
        rootCauseReason: 'CPU saturation on the order service',
      },
    },
    signals: [
      {
        irVersion: '2.0',
        resource: { 'service.name': 'order' },
        timestamp: '2026-09-06T00:10:00.000Z',
        signal: 'metric',
        payload: { kind: 'metric', name: 'cpu_usage', value: 95, unit: '%' },
      },
    ],
  };
}

async function writeExported(dir: string, files: Record<string, string>): Promise<void> {
  for (const [rel, content] of Object.entries(files)) {
    const full = join(dir, rel);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, content);
  }
}

async function readdirRecursive(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await readdirRecursive(full)));
    else out.push(full);
  }
  return out;
}

describe('run - help, version and errors', () => {
  it('prints help for an empty argv and returns 0', async () => {
    const out: string[] = [];
    const code = await run([], { stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(out.join('')).toContain('rca-bench');
  });

  it('prints the version and returns 0', async () => {
    const out: string[] = [];
    const code = await run(['version'], { stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(out.join('').trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('falls back to the real working directory and sinks when no options are given', async () => {
    expect(await run(['version'])).toBe(0);
  });

  it('writes a parse error to the real stderr when no sink is injected', async () => {
    expect(await run(['frobnicate'])).toBe(1);
  });

  it('reports a parse error and returns 1', async () => {
    const err: string[] = [];
    const code = await run(['frobnicate'], { stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });

  it('prints the top-level help with no topic', async () => {
    const out: string[] = [];
    const code = await run(['--help'], { stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const text = out.join('');
    expect(text).toContain('Commands:');
    expect(text).toContain('Run `rca-bench <command> --help` for command-specific options.');
  });

  it('prints a single command reference when a topic is given', async () => {
    // The flag `formatHelp` advertises. Before this iteration every one of the
    // eleven subcommands rejected it.
    const out: string[] = [];
    const code = await run(['ingest', '--help'], { stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const text = out.join('');
    expect(text).toContain('rca-bench ingest - ');
    expect(text).toContain('--entities');
    // A command reference is not the command list.
    expect(text).not.toContain('version    Print the version');
  });

  it('accepts -h as the short form for a command reference', async () => {
    const out: string[] = [];
    const code = await run(['pack', '-h'], { stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(out.join('')).toContain('rca-bench pack - ');
  });

  it('accepts the help subcommand with a topic', async () => {
    const out: string[] = [];
    const code = await run(['help', 'gate'], { stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(out.join('')).toContain('rca-bench gate - ');
  });

  it('rejects help for an unknown topic rather than printing the command list', async () => {
    const err: string[] = [];
    const code = await run(['help', 'frobnicate'], { stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain("unknown command 'frobnicate'");
  });
});

describe('run - source', () => {
  it('ingests a CSV into signals written to --output', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), METRIC_CSV);
    const code = await run(['source', '--path', 'in.csv', '--signal-kind', 'metric', '--output', 'out.json'], { cwd: dir });
    expect(code).toBe(0);
    const parsed = JSON.parse(await readFile(join(dir, 'out.json'), 'utf8'));
    expect(parsed.signals).toHaveLength(2);
    expect(parsed.quarantine).toEqual([]);
  });

  it('auto-detects the layout when no --layout is given', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), METRIC_CSV);
    const out: string[] = [];
    const code = await run(['source', '--path', 'in.csv', '--signal-kind', 'metric'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const parsed = JSON.parse(out.join(''));
    expect(parsed.signals).toHaveLength(2);
    expect(parsed.signals[0].payload.name).toBe('cpu_usage');
  });

  it('defaults to CSV and metric signal kind when both are omitted', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), METRIC_CSV);
    const out: string[] = [];
    const code = await run(['source', '--path', 'in.csv'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).signals).toHaveLength(2);
  });

  it('passes every source option through to the ingester', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), METRIC_CSV);
    const code = await run(
      [
        'source', '--path', 'in.csv', '--format', 'csv', '--signal-kind', 'metric',
        '--time-layout', 'iso8601', '--assume-offset-minutes', '0', '--delimiter', ',',
        '--has-header', '--service-name', 'order', '--output', 'out.json',
      ],
      { cwd: dir },
    );
    expect(code).toBe(0);
    expect(JSON.parse(await readFile(join(dir, 'out.json'), 'utf8')).signals).toHaveLength(2);
  });

  it('handles an empty CSV with zero signals', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), '');
    const out: string[] = [];
    const code = await run(['source', '--path', 'in.csv'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).signals).toEqual([]);
  });

  it('uses an explicit --layout when provided', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), METRIC_CSV);
    const out: string[] = [];
    const layout = JSON.stringify({ timestamp: 'timestamp', service: 'cmdb_id', metricName: 'kpi_name', metricValue: 'value' });
    const code = await run(['source', '--path', 'in.csv', '--signal-kind', 'metric', '--layout', layout], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).signals).toHaveLength(2);
  });

  it('names the rejected lines on stderr instead of dropping them silently', async () => {
    // Three data rows enter, one carries an unparseable timestamp. The artefact
    // written to --output is identical to one built from a two-row clean source,
    // so the lost line must be named on stderr.
    const dir = await makeDir();
    await writeFile(
      join(dir, 'in.csv'),
      'timestamp,cmdb_id,kpi_name,value\n2026-09-06T00:00:00Z,order-pod-1,cpu_usage,20\nnot-a-time,order-pod-1,cpu_usage,80\n2026-09-06T00:10:00Z,order-pod-1,cpu_usage,95\n',
    );
    const err: string[] = [];
    const code = await run(['source', '--path', 'in.csv', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    const text = err.join('');
    expect(text).toContain('1 of 3');
    expect(text).toContain('line 3');
    expect(text).toContain('timestamp');
  });

  it('stays silent when no line is rejected', async () => {
    // Positive control. A report that fires on a clean file is noise, and noise
    // teaches the operator to ignore the report that matters.
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), METRIC_CSV);
    const err: string[] = [];
    const code = await run(['source', '--path', 'in.csv', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    expect(err.join('')).toBe('');
  });

  it('reports a wholly rejected file as a total loss, not as silence', async () => {
    // A file missing the metric-name column yields zero signals. "This file
    // produced nothing" and "this file had no rows" must not look the same.
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), 'timestamp,cmdb_id,value\n2026-09-06T00:00:00Z,order-pod-1,20\n');
    const err: string[] = [];
    const code = await run(['source', '--path', 'in.csv', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(await readFile(join(dir, 'out.json'), 'utf8')).signals).toEqual([]);
    expect(err.join('')).toContain('1 of 1');
  });

  it('stays silent for a genuinely empty file', async () => {
    // The counterpart to the previous test: zero losses and zero rows is not a
    // loss at all, and saying so would be a false alarm.
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), '');
    const err: string[] = [];
    const code = await run(['source', '--path', 'in.csv', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    expect(err.join('')).toBe('');
  });

  it('caps the detail lines while keeping the total whole', async () => {
    const dir = await makeDir();
    const rows = Array.from({ length: 14 }, (_, i) => `not-a-time,order-pod-1,cpu_usage,${i}`);
    await writeFile(join(dir, 'in.csv'), `timestamp,cmdb_id,kpi_name,value\n${rows.join('\n')}\n`);
    const err: string[] = [];
    const code = await run(['source', '--path', 'in.csv', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    const text = err.join('');
    expect(text.split('\n')[0]).toContain('14 of 14');
    expect(text.match(/^ {2}line /gm)).toHaveLength(10);
    expect(text).toContain('... and 4 more');
  });

  it('auto-detects a JSONL layout', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.jsonl'), '{"timestamp":"2026-09-06T00:00:00Z","service":"order","metric":"cpu_usage","value":20}\n');
    const out: string[] = [];
    const code = await run(['source', '--path', 'in.jsonl', '--format', 'jsonl', '--signal-kind', 'metric'], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).signals).toHaveLength(1);
  });

  it('handles an empty JSONL with zero signals', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.jsonl'), '');
    const out: string[] = [];
    const code = await run(['source', '--path', 'in.jsonl', '--format', 'jsonl'], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).signals).toEqual([]);
  });

  it('auto-detects a JSON array layout', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.json'), '[{"timestamp":"2026-09-06T00:00:00Z","service":"order","metric":"cpu_usage","value":20}]');
    const out: string[] = [];
    const code = await run(['source', '--path', 'in.json', '--format', 'json', '--signal-kind', 'metric'], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).signals).toHaveLength(1);
  });

  it('auto-detects a TSV layout', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.tsv'), 'timestamp\tcmdb_id\tkpi_name\tvalue\n2026-09-06T00:00:00Z\torder-pod-1\tcpu_usage\t20\n');
    const out: string[] = [];
    const code = await run(['source', '--path', 'in.tsv', '--format', 'tsv', '--signal-kind', 'metric'], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).signals).toHaveLength(1);
  });

  it('reports a missing input file and returns 1', async () => {
    const dir = await makeDir();
    const err: string[] = [];
    const code = await run(['source', '--path', 'missing.csv', '--signal-kind', 'metric'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });

  it('rejects a non-object --layout and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'in.csv'), METRIC_CSV);
    const err: string[] = [];
    const code = await run(['source', '--path', 'in.csv', '--signal-kind', 'metric', '--layout', '[]'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(1);
    expect(err.join('')).toContain('object');
  });
});

describe('run - export', () => {
  it('exports a bundle to OpenRCA', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'], { cwd: dir });
    expect(code).toBe(0);
    const query = await readFile(join(dir, 'out', 'order-prod', 'query.csv'), 'utf8');
    expect(query).toContain('instruction_id');
  });

  it('exports a bundle to RCAEval with a default RE2 suite', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['export', '--target', 'rcaeval', '--input', 'bundle.json', '--out-dir', 'out'], { cwd: dir });
    expect(code).toBe(0);
    const files = await readdirRecursive(join(dir, 'out'));
    // `data.csv` in a three-level path, which is what upstream's loader globs for
    // and splits the answer key out of (finding 267).
    expect(files.some((p) => /RE2-[^/]+\/[^/]+_\w+\/\d+\/data\.csv$/.test(p))).toBe(true);
    // And no modality table, because this bundle carries a metric and nothing else: the
    // exporter writes a table only when it has rows (finding 321), so a header-only
    // `logs.csv` is not something a CLI run leaves on disk any more.
    expect(files.some((p) => p.endsWith('/logs.csv'))).toBe(false);
    expect(files.some((p) => p.endsWith('/traces.csv'))).toBe(false);
  });

  it('exports a bundle to RCA100', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['export', '--target', 'rca100', '--input', 'bundle.json', '--out-dir', 'out'], { cwd: dir });
    expect(code).toBe(0);
    const topo = await readFile(join(dir, 'out', 'cases', 'case-001', 'topology.json'), 'utf8');
    expect(JSON.parse(topo).entities).toHaveLength(1);
  });

  it('exports a bundle to AIOps2025', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['export', '--target', 'aiops2025', '--input', 'bundle.json', '--out-dir', 'out'], { cwd: dir });
    expect(code).toBe(0);
    const gt = await readFile(join(dir, 'out', 'groundtruth.jsonl'), 'utf8');
    expect(JSON.parse(gt.trim()).fault_type).toBe('cpu');
  });

  it('exports a bundle to Cloud-OpsBench', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['export', '--target', 'cloud-opsbench', '--input', 'bundle.json', '--out-dir', 'out'], { cwd: dir });
    expect(code).toBe(0);
    const meta = await readFile(join(dir, 'out', 'cases', 'case-001', 'metadata.json'), 'utf8');
    expect(JSON.parse(meta).result.fault_object).toBe('order');
  });

  it('exports a bundle to OpenRCA 2.0', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['export', '--target', 'openrca-2.0', '--input', 'bundle.json', '--out-dir', 'out'], { cwd: dir });
    expect(code).toBe(0);
    const path = await readFile(join(dir, 'out', 'cases', 'case-001', 'causal_path.json'), 'utf8');
    expect(JSON.parse(path).case_id).toBe('case-001');
  });

  it('exports a bundle to ITBench', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['export', '--target', 'itbench', '--input', 'bundle.json', '--out-dir', 'out'], { cwd: dir });
    expect(code).toBe(0);
    const scenario = await readFile(join(dir, 'out', 'scenarios', 'case-001', 'scenario.json'), 'utf8');
    expect(JSON.parse(scenario).scenario_domain).toBe('SRE');
  });

  it('reports malformed bundle JSON and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), 'not json');
    const err: string[] = [];
    const code = await run(['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });

  it('reports a schema-invalid bundle and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify({ irVersion: '2.0' }));
    const err: string[] = [];
    const code = await run(['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });
});

/**
 * Every exporter returns `skipped` -- the cases it could not express in the
 * target's contract -- and `runExport` used to take only `.files` and drop it.
 *
 * The consequence is that a bundle of N cases exported an artefact covering
 * fewer than N, with exit code 0 and *no output at all*: zero bytes on stdout
 * and zero on stderr. The operator's benchmark silently shrank, and `score`
 * then scored the remainder and reported a plausible number.
 *
 * The CLI reference already promises the opposite: a case-level defect is
 * "skipped per case and the remaining cases still export, matching how
 * `rca-bench gate` *quarantines* rather than rejects such a bundle". Quarantine
 * is reported on stderr by `ingest`, `source` and `transform`; export reported
 * nothing, so the documented contract was not met.
 */
describe('run - export names the cases it skipped', () => {
  /**
   * Add a case with no telemetry signals, which no exporter can represent.
   *
   * `signals` is keyed by case id, so omitting the key is how a case comes to
   * have none - and it stays inside the IR schema, which `runExport` parses
   * against before dispatching.
   */
  function addCaseWithoutSignals(bundle: IrBundle, caseId: string): void {
    const extra = structuredClone(bundle.cases[0]!);
    extra.caseId = caseId;
    bundle.cases.push(extra);
  }

  /** A bundle whose second case has no telemetry, so it cannot be exported. */
  function bundleWithOneUnrepresentableCase(): IrBundle {
    const b = minimalBundle();
    addCaseWithoutSignals(b, 'case-002');
    return b;
  }

  it('writes an artefact covering only the exportable cases', async () => {
    // The positive half: exporting must still succeed and still produce the
    // files it can produce. The defect was never that the file was wrong.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(bundleWithOneUnrepresentableCase()));
    const code = await run(['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'], {
      cwd: dir,
    });
    expect(code).toBe(0);
    const query = await readFile(join(dir, 'out', 'order-prod', 'query.csv'), 'utf8');
    expect(query).toContain('instruction_id');
  });

  it('names the skipped case and its reason on stderr', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(bundleWithOneUnrepresentableCase()));
    const err: string[] = [];
    const code = await run(['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(0);
    const message = err.join('');
    expect(message).toMatch(/1 of 2 case\(s\) skipped/);
    expect(message).toContain('case-002');
    expect(message).toContain('no telemetry signals attached');
  });

  it('stays silent when every case exported', async () => {
    // The other half of the contract. "Report the skips" would be satisfied by
    // reporting a skip that never happened, so the clean run must say nothing.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const err: string[] = [];
    const code = await run(['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(0);
    expect(err.join('')).toBe('');
  });

  it('reports the total even past the detail cap', async () => {
    // A truncated list and a short list must be distinguishable, so the total is
    // never capped while the per-case detail is.
    const b = minimalBundle();
    for (let i = 2; i <= 14; i += 1) {
      addCaseWithoutSignals(b, `case-${String(i).padStart(3, '0')}`);
    }
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(b));
    const err: string[] = [];
    await run(['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    const message = err.join('');
    expect(message).toMatch(/13 of 14 case\(s\) skipped/);
    expect(message).toContain('... and 3 more');
  });

  it.each([
    'openrca-1.0',
    'openrca-2.0',
    'rcaeval',
    'rca100',
    'aiops2025',
  ] as const)('reports skips for %s, not only for the target the tests favour', async (target) => {
    // Seven exporters each compute `skipped`, and the runner had seven
    // near-identical branches. A fix at one of them is a fix at neither, so
    // every target that can skip is checked against the same bundle.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(bundleWithOneUnrepresentableCase()));
    const err: string[] = [];
    const code = await run(['export', '--target', target, '--input', 'bundle.json', '--out-dir', 'out'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(0);
    expect(err.join('')).toContain('case-002');
  });

  it.each(['cloud-opsbench', 'itbench'] as const)(
    'is silent for %s, whose only skip condition the IR schema forbids',
    async (target) => {
      // Measured, not assumed: these two skip only when
      // `groundTruth.rootCauseComponent === ''`, and `irBundleSchema` declares it
      // `z.string().min(1)`. Since `runExport` parses the bundle against that
      // schema first, the skip branch is unreachable through this command - so a
      // signal-less case is exported rather than skipped, and reporting nothing
      // is correct. Asserting the silence is what keeps that asymmetry a known
      // fact instead of an accident, and it is why the five targets above are
      // tested for a skip while these two are not.
      const dir = await makeDir();
      await writeFile(join(dir, 'bundle.json'), JSON.stringify(bundleWithOneUnrepresentableCase()));
      const err: string[] = [];
      const code = await run(['export', '--target', target, '--input', 'bundle.json', '--out-dir', 'out'], {
        cwd: dir,
        stderr: (s) => err.push(s),
      });
      expect(code).toBe(0);
      expect(err.join('')).toBe('');
    },
  );
});

describe('run - report states the population its score describes', () => {
  /**
   * The shipped example plus a second case, so the two have different fates.
   *
   * RCAEval's RE3 suite admits code-level faults only, and the example's case is
   * a CPU saturation - a `resource` fault. So RE3 exports one case out of two
   * and scores 100 over it, which is the whole defect: the report is the
   * document a human reads, and it used to say "score 100" with nothing at all
   * about the case that never made it into the bytes.
   */
  function bundleWithOneCodeCase(): IrBundle {
    const b = minimalBundle();
    const code = structuredClone(b.cases[0]!);
    code.caseId = 'case-002';
    code.fault = { ...code.fault, category: 'code' };
    b.cases.push(code);
    b.signals['case-002'] = structuredClone(b.signals['case-001']!);
    return b;
  }

  async function reportHtml(dir: string, args: string[]): Promise<string> {
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(bundleWithOneCodeCase()));
    const out: string[] = [];
    const code = await run(['report', '--input', 'bundle.json', ...args], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    return out.join('');
  }

  it('states how many of the bundle’s cases the score covers', async () => {
    // The number alone is the fabrication: 100 over one case and 100 over two
    // are different claims, and only the denominator tells them apart.
    const dir = await makeDir();
    const html = await reportHtml(dir, ['--target', 'rcaeval-re3']);
    expect(html).toContain('1 of 2 case(s)');
  });

  it('names the case it did not score and the reason', async () => {
    const dir = await makeDir();
    const html = await reportHtml(dir, ['--target', 'rcaeval-re3']);
    expect(html).toContain('case-001');
    expect(html).toContain('RE3 targets code-level faults only');
  });

  it('states the denominator even when every case was scored', async () => {
    // Not only when it is alarming: "2 of 2" is what makes "1 of 2" readable as
    // a loss rather than as a formatting quirk.
    const dir = await makeDir();
    const html = await reportHtml(dir, ['--target', 'rcaeval-re2']);
    expect(html).toContain('2 of 2 case(s)');
    expect(html).not.toContain('Cases not scored');
  });

  it('warns on stderr as well, so --output cannot hide it', async () => {
    // The page is the deliverable but the terminal is where the operator looks.
    // Reporting in one and not the other is a fix at one of two call sites.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(bundleWithOneCodeCase()));
    const err: string[] = [];
    const code = await run(['report', '--input', 'bundle.json', '--target', 'rcaeval-re3'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(0);
    expect(err.join('')).toMatch(/1 of 2 case\(s\) skipped/);
    expect(err.join('')).toContain('case-001');
  });

  it('stays silent when nothing was skipped', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(bundleWithOneCodeCase()));
    const err: string[] = [];
    const code = await run(['report', '--input', 'bundle.json', '--target', 'rcaeval-re2'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(0);
    expect(err.join('')).toBe('');
  });

  it('puts the denominator in the file written by --output', async () => {
    // The page survives the command; the terminal does not. A warning only on
    // stderr leaves the artefact still saying "score 100" about a third of a
    // benchmark, so the written file is checked rather than the stdout copy.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(bundleWithOneCodeCase()));
    const code = await run(['report', '--input', 'bundle.json', '--target', 'rcaeval-re3', '--output', 'r.html'], {
      cwd: dir,
    });
    expect(code).toBe(0);
    const html = await readFile(join(dir, 'r.html'), 'utf8');
    expect(html).toContain('1 of 2 case(s)');
    expect(html).toContain('case-001');
  });

  it('reports the total even past the detail cap', async () => {
    const b = minimalBundle();
    for (let i = 2; i <= 14; i += 1) {
      const extra = structuredClone(b.cases[0]!);
      extra.caseId = `case-${String(i).padStart(3, '0')}`;
      b.cases.push(extra);
    }
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(b));
    const err: string[] = [];
    await run(['report', '--input', 'bundle.json', '--target', 'rcaeval-re3'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    // Every case is a resource fault, so RE3 drops all fourteen.
    const message = err.join('');
    expect(message).toMatch(/14 of 14 case\(s\) skipped/);
    expect(message).toContain('... and 4 more');
  });
});

describe('run - official names the cases a target could not export', () => {
  /** The repository root, so the shipped example bundle can be read as a real input. */
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

  /** The shipped example plus a code-level case, so RE3 has something to export. */
  async function exampleWithCodeCase(): Promise<IrBundle> {
    const shipped = JSON.parse(await readFile(join(repoRoot, 'examples', 'order-prod', 'bundle.json'), 'utf8')) as IrBundle;
    const source = shipped.cases[0]!;
    const codeCase = { ...source, caseId: 'case-002', fault: { ...source.fault, category: 'code' } };
    return {
      ...shipped,
      cases: [source, codeCase],
      signals: { ...shipped.signals, 'case-002': shipped.signals['case-001'] ?? [] },
    };
  }

  it('names the target, the case and the reason on stderr', async () => {
    // Nine targets are exported from one bundle. Only RE3 drops anything here,
    // and it drops the example's CPU case - so the run reports 9/9 passed while
    // one of the nine targets was scored over half a benchmark.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(await exampleWithCodeCase()));
    const err: string[] = [];
    const code = await run(['official', '--input', 'bundle.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    const message = err.join('');
    expect(message).toContain('rcaeval-re3');
    expect(message).toMatch(/1 of 2 case\(s\) skipped/);
    expect(message).toContain('case-001');
    expect(message).toContain('RE3 targets code-level faults only');
  });

  it('names only the targets that lost a case', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(await exampleWithCodeCase()));
    const err: string[] = [];
    await run(['official', '--input', 'bundle.json'], { cwd: dir, stderr: (s) => err.push(s) });
    const message = err.join('');
    expect(message).toContain('rcaeval-re3');
    // The other eight exported both cases; naming them would bury the one loss.
    expect(message).not.toContain('openrca-1.0');
    expect(message).not.toContain('aiops2025');
  });

  it('still passes the run, because a stated loss is not a failure', async () => {
    // The defect was the silence, not the skip. RE3 legitimately cannot
    // represent a resource fault, and the oracle over what it can represent is
    // still perfect - so the exit code and the payload must not change.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(await exampleWithCodeCase()));
    const out: string[] = [];
    const code = await run(['official', '--input', 'bundle.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).counts).toEqual({ passed: 9, skipped: 0, failed: 0 });
  });

  it('says how many of the nine numbers were checked against somebody else’s code', async () => {
    // The provenance label is per metric and it used to travel with each report and
    // never add up, so a consumer had to read nine metric specs to learn which of
    // the nine headlines had ever been compared to a second implementation. The
    // split is 5 / 3 / 1 and it is derived from the census, not authored here --
    // this asserts that the payload carries the split, and that the split is the
    // registry's.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(await exampleWithCodeCase()));
    const out: string[] = [];
    await run(['official', '--input', 'bundle.json'], { cwd: dir, stdout: (s) => out.push(s) });
    const payload = JSON.parse(out.join('')) as {
      provenance: Record<string, number>;
      reports: Array<{ metric: { provenance: string } }>;
    };
    expect(payload.provenance).toEqual({ replayed: 5, transcribed: 3, derived: 1 });
    // And the total is the reports, so a skipped target cannot be counted as a
    // claim it did not make.
    const counted = payload.reports.reduce<Record<string, number>>((acc, report) => {
      acc[report.metric.provenance] = (acc[report.metric.provenance] ?? 0) + 1;
      return acc;
    }, {});
    expect(payload.provenance).toEqual(counted);
  });
});

describe('run - score', () => {
  it('scores a valid OpenRCA export as passing and returns 0', async () => {
    const dir = await makeDir();
    const files = exportOpenRca(minimalBundle()).files;
    await writeExported(join(dir, 'exported'), files);
    const out: string[] = [];
    const code = await run(['score', '--target', 'openrca-1.0', '--dir', 'exported'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).passed).toBe(true);
  });

  it('returns 1 for a failing export', async () => {
    const dir = await makeDir();
    const out: string[] = [];
    const code = await run(['score', '--target', 'openrca-1.0', '--dir', '.'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(1);
    expect(JSON.parse(out.join('')).passed).toBe(false);
  });

  it('scores with anchors', async () => {
    const dir = await makeDir();
    const files = exportOpenRca(minimalBundle()).files;
    await writeExported(join(dir, 'exported'), files);
    const anchors = Object.fromEntries(Object.entries(files).map(([p, c]) => [p, sha256(c)]));
    const out: string[] = [];
    const code = await run(['score', '--target', 'openrca-1.0', '--dir', 'exported', '--anchors', JSON.stringify(anchors)], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).checksum.passed).toBe(true);
  });

  it('rejects a non-object --anchors and returns 1', async () => {
    const dir = await makeDir();
    const err: string[] = [];
    const code = await run(['score', '--target', 'openrca-1.0', '--dir', '.', '--anchors', '[]'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(1);
    expect(err.join('')).toContain('object');
  });

  it('rejects an empty --anchors object rather than scoring structure only', async () => {
    // `--anchors` is a claim: "verify these bytes against committed hashes". An
    // empty object asserts the claim and supplies nothing to verify, so the run
    // must fail loudly instead of degrading to the structure-only report that
    // omitting the flag produces. Otherwise a green result from this command
    // cannot be told apart from one that never checked a single hash.
    const dir = await makeDir();
    const files = exportOpenRca(minimalBundle()).files;
    await writeExported(join(dir, 'exported'), files);
    const out: string[] = [];
    const err: string[] = [];
    const code = await run(['score', '--target', 'openrca-1.0', '--dir', 'exported', '--anchors', '{}'], {
      cwd: dir,
      stdout: (s) => out.push(s),
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(1);
    expect(out.join('')).toBe('');
    expect(err.join('')).toContain('--anchors');
  });

  it('still scores structure only when --anchors is omitted', async () => {
    // The other half of the contract: rejecting the empty object must not make
    // the flag mandatory. Omitting it is a legitimate, honest caller - the
    // report simply makes no claim about bytes.
    const dir = await makeDir();
    const files = exportOpenRca(minimalBundle()).files;
    await writeExported(join(dir, 'exported'), files);
    const out: string[] = [];
    const code = await run(['score', '--target', 'openrca-1.0', '--dir', 'exported'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const report = JSON.parse(out.join(''));
    expect(report.passed).toBe(true);
    expect(report.checksum).toBeUndefined();
  });
});

describe('run - transform', () => {
  it('applies transform rules and reports the result counts', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ status: 'ok' }, { status: 'err' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'status', to: 'status_norm', mapping: { ok: 'OK', err: 'ERROR' } }]));
    const out: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const result = JSON.parse(out.join(''));
    expect(result.counts).toEqual({ input: 2, output: 2, quarantine: 0 });
    expect(result.outputs[0].record.status_norm).toBe('OK');
  });

  it('quarantines a record with an unmapped value', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ status: 'unknown' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'status', to: 'status_norm', mapping: { ok: 'OK' } }]));
    const out: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).counts.quarantine).toBe(1);
  });

  it('writes to --output and honours --id-field', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ id: 'a', status: 'ok' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'status', to: 'status_norm', mapping: { ok: 'OK' } }]));
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir });
    expect(code).toBe(0);
    expect(JSON.parse(await readFile(join(dir, 'out.json'), 'utf8')).outputs[0].recordId).toBe('a');
  });

  it('rejects a non-array --input and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), '{}');
    await writeFile(join(dir, 'rules.json'), '[]');
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('array');
  });

  it('rejects a non-array --rules and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), '[]');
    await writeFile(join(dir, 'rules.json'), '{}');
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('array');
  });

  it('names the rejected rows on stderr instead of dropping them silently', async () => {
    // Three rows enter, one is unmappable. The written bundle is identical to one
    // produced from a genuinely two-row source, so the lost row must be named on
    // stderr; otherwise the two artefacts cannot be told apart.
    const dir = await makeDir();
    await writeFile(
      join(dir, 'src.json'),
      JSON.stringify([{ id: 'a', level: 'W' }, { id: 'b', level: 'BAD' }, { id: 'c', level: 'I' }]),
    );
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN', I: 'INFO' } }]));
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    const text = err.join('');
    expect(text).toContain('1 of 3');
    expect(text).toContain('b');
    expect(text).toContain('UNMAPPED_VALUE');
  });

  it('stays silent when no row is rejected', async () => {
    // Positive control: a report that fires unconditionally is noise, and noise
    // trains the reader to ignore every warning.
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ id: 'a', level: 'W' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN' } }]));
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    expect(err.join('')).toBe('');
  });

  it('warns when --id-field identifies no record', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ level: 'W' }, { level: 'I' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN', I: 'INFO' } }]));
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    const text = err.join('');
    expect(text).toContain("--id-field 'id'");
    expect(text).toContain('identified 0 of 2');
  });

  it('warns when --id-field identifies only some records', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ id: 'a', level: 'W' }, { level: 'I' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN', I: 'INFO' } }]));
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    expect(err.join('')).toContain('1 of 2');
  });

  it('stays silent about ids when --id-field was not requested', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ level: 'W' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN' } }]));
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    expect(err.join('')).toBe('');
  });

  it('warns when two records share an id', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ id: 'dup', level: 'W' }, { id: 'dup', level: 'I' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN', I: 'INFO' } }]));
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    const text = err.join('');
    expect(text).toContain('dup');
    expect(text).toContain('unique');
  });

  it('names every duplicated id only once', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ id: 'x', level: 'W' }, { id: 'x', level: 'W' }, { id: 'x', level: 'W' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN' } }]));
    const err: string[] = [];
    await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(err.join('').match(/x/g)).toHaveLength(1);
  });

  it('counts quarantined rows in the same run in which it reports them', async () => {
    // Both reports must be able to fire together; a warning that suppresses
    // another warning is still silent loss.
    const dir = await makeDir();
    await writeFile(join(dir, 'src.json'), JSON.stringify([{ id: 'dup', level: 'BAD' }, { id: 'dup', level: 'W' }]));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN' } }]));
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    const text = err.join('');
    expect(text).toContain('1 of 2');
    expect(text).toContain('dup');
  });

  it('truncates the detail lines but never the total', async () => {
    // 14 rejections exceed the 10-line detail cap. The total must stay 14 while
    // the details stop at 10, because a truncated list and a short list look the
    // same to the reader and only one of them means "your data is mostly gone".
    const dir = await makeDir();
    const rows = Array.from({ length: 14 }, (_, i) => ({ id: `r${i}`, level: 'BAD' }));
    await writeFile(join(dir, 'src.json'), JSON.stringify(rows));
    await writeFile(join(dir, 'rules.json'), JSON.stringify([{ id: 'r1', kind: 'map', from: 'level', to: 'level_norm', mapping: { W: 'WARN' } }]));
    const err: string[] = [];
    const code = await run(['transform', '--input', 'src.json', '--rules', 'rules.json', '--id-field', 'id', '--output', 'out.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(0);
    const lines = err.join('').split('\n');
    expect(lines[0]).toContain('14 of 14');
    const details = lines.filter((l) => l.startsWith('  r'));
    expect(details).toHaveLength(10);
    expect(err.join('')).toContain('... and 4 more');
  });
});

describe('run - gate', () => {
  it('runs all five gates and reports the injected gate-run-id', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const out: string[] = [];
    const code = await run(['gate', '--input', 'bundle.json', '--target', 'rcaeval-re1', '--gate-run-id', 'run-1'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const report = JSON.parse(out.join(''));
    expect(report.results).toHaveLength(5);
    expect(report.gateRunId).toBe('run-1');
    expect(['admitted', 'quarantined', 'rejected']).toContain(report.finalStatus);
  });

  it('derives G1 required signals from the rca100 target', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const out: string[] = [];
    const code = await run(['gate', '--input', 'bundle.json', '--target', 'rca100'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const report = JSON.parse(out.join(''));
    const g1 = report.results.find((r: { gateId: string }) => r.gateId === 'G1');
    expect(g1.violations.some((v: { code: string }) => v.code === 'MISSING_SIGNAL')).toBe(true);
  });

  it('enforces the query requirement for the openrca-1.0 target', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const out: string[] = [];
    const code = await run(['gate', '--input', 'bundle.json', '--target', 'openrca-1.0'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const report = JSON.parse(out.join(''));
    const g1 = report.results.find((r: { gateId: string }) => r.gateId === 'G1');
    // The minimal bundle carries a query, so the query requirement does not fire;
    // the metric+trace requirement still does (it has no trace signal).
    expect(g1.violations.some((v: { code: string }) => v.code === 'MISSING_QUERY')).toBe(false);
  });

  it('generates a timestamped gate-run-id when none is given', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const out: string[] = [];
    const code = await run(['gate', '--input', 'bundle.json', '--target', 'rca100'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).gateRunId).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('reports a schema-invalid bundle and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), '{}');
    const err: string[] = [];
    const code = await run(['gate', '--input', 'bundle.json', '--target', 'rca100'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });

  /**
   * Two commands, one target, one answer.
   *
   * `gate` and `report` both run the G1 structural gate for a target, and each
   * carried its own hand-written table of "which modalities does this target
   * need". Eight of the nine rows agreed; `cloud-opsbench` did not - the gate
   * asked for metrics only, the coverage report embedded in `report` asked for
   * metrics, logs and traces. So one command quarantined a bundle for a missing
   * log while the other admitted it, and nothing in the product could tell you
   * which was right, because both were just lists.
   */
  it('gives the same G1 verdict as the report page, for every target', async () => {
    // A bundle with metrics and no logs: the one modality the two tables
    // disagreed about. Measured through both real commands rather than by
    // comparing the tables themselves, so the test fails if either side drifts.
    const withoutLogs = minimalBundle();
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(withoutLogs));

    for (const target of [
      'openrca-1.0',
      'openrca-2.0',
      'rcaeval-re1',
      'rcaeval-re2',
      'rcaeval-re3',
      'rca100',
      'aiops2025',
      'cloud-opsbench',
      'itbench',
    ] as const) {
      const gated: string[] = [];
      await run(['gate', '--input', 'bundle.json', '--target', target], { cwd: dir, stdout: (s) => gated.push(s) });
      const reported: string[] = [];
      await run(['report', '--input', 'bundle.json', '--target', target], { cwd: dir, stdout: (s) => reported.push(s) });

      // `gate` emits the report as JSON; the page renders the same verdict as
      // markup. Both are read in their own format rather than through one
      // shared regex, which is what the first draft of this test got wrong.
      const gateVerdict = JSON.parse(gated.join('')).finalStatus as string;
      const pageVerdict = /final: <span class="\w+">(\w+)<\/span>/.exec(reported.join(''))?.[1];
      expect(pageVerdict, `${target}: gate said ${gateVerdict}, report rendered ${pageVerdict}`).toBe(gateVerdict);
    }
  });

  it('quarantines a log-less bundle for the target that needs logs', async () => {
    // The positive half, stated so the test above cannot pass by both sides
    // agreeing on "admitted": cloud-opsbench needs logs, and this bundle has
    // none, so G1 must actually fire.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const out: string[] = [];
    await run(['gate', '--input', 'bundle.json', '--target', 'cloud-opsbench'], { cwd: dir, stdout: (s) => out.push(s) });
    const report = JSON.parse(out.join(''));
    const g1 = report.results.find((r: { gateId: string }) => r.gateId === 'G1');
    const missing = g1.violations
      .filter((v: { code: string }) => v.code === 'MISSING_SIGNAL')
      .map((v: { fieldPath: string }) => v.fieldPath);
    expect(missing).toContain('case-001.signals.log');
  });

  /**
   * The gate asks for exactly the declared modalities, and no more.
   *
   * The differential test above proves `gate` and `report` agree, but both read
   * the same table, so they agree even when the table is wrong - injection I2
   * (demand every modality for every target) slipped past it unnoticed. This
   * pins the requirement to the modalities the *bundle* has: the minimal bundle
   * carries a metric and nothing else, so any extra demand must show up as a
   * violation naming it, and an absent one must not.
   */
  it.each([
    ['rcaeval-re1', []],
    ['openrca-1.0', ['case-001.signals.trace']],
    ['openrca-2.0', ['case-001.signals.trace']],
    ['rcaeval-re2', ['case-001.signals.log', 'case-001.signals.trace']],
    ['rcaeval-re3', ['case-001.signals.log', 'case-001.signals.trace']],
    ['cloud-opsbench', ['case-001.signals.log', 'case-001.signals.trace']],
    ['itbench', ['case-001.signals.log', 'case-001.signals.trace']],
    ['aiops2025', ['case-001.signals.log', 'case-001.signals.trace']],
    ['rca100', ['case-001.signals.log', 'case-001.signals.trace', 'case-001.signals.event', 'case-001.signals.alert']],
  ] as const)('demands exactly the modalities %s needs', async (target, expected) => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const out: string[] = [];
    await run(['gate', '--input', 'bundle.json', '--target', target], { cwd: dir, stdout: (s) => out.push(s) });
    const g1 = JSON.parse(out.join('')).results.find((r: { gateId: string }) => r.gateId === 'G1');
    const missing = g1.violations
      .filter((v: { code: string }) => v.code === 'MISSING_SIGNAL')
      .map((v: { fieldPath: string }) => v.fieldPath)
      .sort();
    expect(missing).toEqual([...expected].sort());
  });

  /**
   * `requiresQuery` is a structural-gate fact of one target, not of the class.
   *
   * It had no test at all: injections I4 and I5 - pinning it false forever, and
   * pinning it true forever - both left the suite green. OpenRCA 1.0's task
   * index is derived from the query, so a bundle with no query cannot be
   * indexed; no other target's layout reads it, so demanding it elsewhere would
   * reject bundles those targets can represent perfectly.
   */
  it('requires a query for openrca-1.0 and for nothing else', async () => {
    const dir = await makeDir();
    const noQuery = structuredClone(minimalBundle());
    delete (noQuery.cases[0] as { query?: string }).query;
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(noQuery));

    const violationFor = async (target: string): Promise<boolean> => {
      const out: string[] = [];
      await run(['gate', '--input', 'bundle.json', '--target', target], { cwd: dir, stdout: (s) => out.push(s) });
      const g1 = JSON.parse(out.join('')).results.find((r: { gateId: string }) => r.gateId === 'G1');
      return g1.violations.some((v: { code: string }) => v.code === 'MISSING_QUERY');
    };

    expect(await violationFor('openrca-1.0')).toBe(true);
    // Every other target, so "requires a query" cannot become a blanket rule.
    for (const target of ['openrca-2.0', 'rcaeval-re1', 'rcaeval-re2', 'rcaeval-re3', 'rca100', 'aiops2025', 'cloud-opsbench', 'itbench']) {
      expect(await violationFor(target), `${target} must not require a query`).toBe(false);
    }
  });
});

describe('run - case', () => {
  it('assembles a draft into a bundle with a normalised fault', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'draft.json'), JSON.stringify(minimalDraft()));
    const out: string[] = [];
    const code = await run(['case', '--input', 'draft.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const bundle = JSON.parse(out.join(''));
    expect(bundle.cases[0].fault).toMatchObject({ type: 'cpu', category: 'resource' });
    expect(bundle.signals['case-001']).toHaveLength(1);
  });

  it('writes the bundle to --output', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'draft.json'), JSON.stringify(minimalDraft()));
    const code = await run(['case', '--input', 'draft.json', '--output', 'bundle.json'], { cwd: dir });
    expect(code).toBe(0);
    expect(JSON.parse(await readFile(join(dir, 'bundle.json'), 'utf8')).cases[0].caseId).toBe('case-001');
  });

  it('rejects an invalid draft and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'draft.json'), JSON.stringify({ case: { fault: {} }, graph: {}, signals: [] }));
    const err: string[] = [];
    const code = await run(['case', '--input', 'draft.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });

  it('reports malformed draft JSON and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'draft.json'), 'not json');
    const err: string[] = [];
    const code = await run(['case', '--input', 'draft.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });
});

describe('evolve', () => {
  const rule = (id: string): Record<string, unknown> => ({
    id,
    kind: 'map',
    from: 'status',
    to: 'status_norm',
    mapping: { ok: 'OK' },
  });

  const draft = (): string =>
    JSON.stringify({
      id: 'prop-1',
      layer: 'L1',
      action: 'rule-evolution',
      trigger: { source: 'gate', violationCodes: ['MISSING_SIGNAL'] },
      changes: [{ ruleId: 'r1', kind: 'update', before: rule('r1'), after: rule('r1') }],
      baselineScore: 80,
      candidateScore: 90,
      baseVersion: 'abc1234',
    });

  const pendingProposal = (): string =>
    JSON.stringify({
      id: 'prop-1',
      layer: 'L1',
      hitlGate: 'H4',
      trigger: { source: 'gate', violationCodes: ['MISSING_SIGNAL'] },
      changes: [{ ruleId: 'r1', kind: 'update', before: rule('r1'), after: rule('r1') }],
      regression: { baselineScore: 80, candidateScore: 90, passed: true },
      baseVersion: 'abc1234',
      status: 'pending',
    });

  it('proposes a pending proposal from a draft', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'draft.json'), draft());
    const out: string[] = [];
    const code = await run(['evolve', 'propose', '--input', 'draft.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const proposal = JSON.parse(out.join(''));
    expect(proposal.hitlGate).toBe('H4');
    expect(proposal.status).toBe('pending');
    expect(proposal.regression.passed).toBe(true);
  });

  it('writes the proposed proposal to --output', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'draft.json'), draft());
    const code = await run(['evolve', 'propose', '--input', 'draft.json', '--output', 'proposal.json'], { cwd: dir });
    expect(code).toBe(0);
    const proposal = JSON.parse(await readFile(join(dir, 'proposal.json'), 'utf8'));
    expect(proposal.status).toBe('pending');
  });

  it('approves a pending proposal to stdout', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());
    const out: string[] = [];
    const code = await run(['evolve', 'approve', '--input', 'proposal.json', '--note', 'ship it'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const approved = JSON.parse(out.join(''));
    expect(approved.status).toBe('approved');
    expect(approved.note).toBe('ship it');
  });

  it('approves a proposal and writes it to --output', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());
    const code = await run(['evolve', 'approve', '--input', 'proposal.json', '--output', 'approved.json'], { cwd: dir });
    expect(code).toBe(0);
    expect(JSON.parse(await readFile(join(dir, 'approved.json'), 'utf8')).status).toBe('approved');
  });

  it('rejects a proposal to stdout', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());
    const out: string[] = [];
    const code = await run(['evolve', 'reject', '--input', 'proposal.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).status).toBe('rejected');
  });

  it('rejects a proposal and writes it to --output', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());
    const code = await run(['evolve', 'reject', '--input', 'proposal.json', '--output', 'rejected.json'], { cwd: dir });
    expect(code).toBe(0);
    expect(JSON.parse(await readFile(join(dir, 'rejected.json'), 'utf8')).status).toBe('rejected');
  });

  it('computes stale cases for a failed proposal', async () => {
    const dir = await makeDir();
    const failed = JSON.stringify({
      id: 'prop-1',
      layer: 'L1',
      hitlGate: 'H4',
      trigger: { source: 'gate', violationCodes: ['MISSING_SIGNAL'] },
      changes: [{ ruleId: 'r1', kind: 'update', before: rule('r1'), after: rule('r1') }],
      regression: { baselineScore: 80, candidateScore: 70, passed: false },
      baseVersion: 'abc1234',
      status: 'pending',
    });
    await writeFile(join(dir, 'proposal.json'), failed);
    const out: string[] = [];
    const code = await run(['evolve', 'stale', '--input', 'proposal.json', '--cases', '["case-001","case-002"]'], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });
    expect(code).toBe(0);
    expect(JSON.parse(out.join(''))).toEqual(['case-001', 'case-002']);
  });

  it('computes no stale cases for an approved passing proposal', async () => {
    const dir = await makeDir();
    const ok = JSON.stringify({
      id: 'prop-1',
      layer: 'L1',
      hitlGate: 'H4',
      trigger: { source: 'gate' },
      changes: [{ ruleId: 'r1', kind: 'add', after: rule('r1') }],
      regression: { baselineScore: 80, candidateScore: 90, passed: true },
      baseVersion: 'abc1234',
      status: 'approved',
    });
    await writeFile(join(dir, 'proposal.json'), ok);
    const out: string[] = [];
    const code = await run(['evolve', 'stale', '--input', 'proposal.json', '--cases', '["case-001"]'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    expect(JSON.parse(out.join(''))).toEqual([]);
  });

  it('reports a parse error and returns 1 for a malformed draft', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'draft.json'), 'not json');
    const err: string[] = [];
    const code = await run(['evolve', 'propose', '--input', 'draft.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });

  it('returns 1 for a non-array --cases value', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());
    const err: string[] = [];
    // '{}' is valid JSON but not an array, so the runner rejects it.
    const code = await run(['evolve', 'stale', '--input', 'proposal.json', '--cases', '{}'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('array');
  });

  it('refuses to reverse an approved proposal', async () => {
    // The proposal document is the only record of the review, so a second
    // decision used to replace the first verdict and its note outright: no
    // trace of the approval survived, and the exit code was 0. An approved
    // proposal may already have been acted on, so the reversal must fail.
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());
    await run(['evolve', 'approve', '--input', 'proposal.json', '--note', 'looks good', '--output', 'approved.json'], { cwd: dir });

    const err: string[] = [];
    const code = await run(
      ['evolve', 'reject', '--input', 'approved.json', '--note', 'changed my mind', '--output', 'rejected.json'],
      { cwd: dir, stderr: (s) => err.push(s) },
    );

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/already approved/);
    // The refusal must not leave a document behind carrying the new verdict:
    // a written artefact would be exactly the silent overwrite it replaces.
    await expect(readFile(join(dir, 'rejected.json'), 'utf8')).rejects.toThrow();
  });

  it('refuses to approve a rejected proposal', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());
    await run(['evolve', 'reject', '--input', 'proposal.json', '--note', 'regression gap', '--output', 'rejected.json'], { cwd: dir });

    const err: string[] = [];
    const code = await run(['evolve', 'approve', '--input', 'rejected.json', '--output', 'approved.json'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/already rejected/);
    await expect(readFile(join(dir, 'approved.json'), 'utf8')).rejects.toThrow();
  });

  it('refuses a second approval rather than erasing the first note', async () => {
    // Re-approving looks harmless but is not: the second note replaces the
    // first, so the reviewer whose judgement actually allowed the change
    // disappears while the status still reads `approved`.
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());
    await run(['evolve', 'approve', '--input', 'proposal.json', '--note', 'first reviewer', '--output', 'first.json'], { cwd: dir });

    const err: string[] = [];
    const code = await run(['evolve', 'approve', '--input', 'first.json', '--note', 'second reviewer', '--output', 'second.json'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/already approved/);
    // The original decision is intact and is still the one on disk.
    const kept = JSON.parse(await readFile(join(dir, 'first.json'), 'utf8'));
    expect(kept.status).toBe('approved');
    expect(kept.note).toBe('first reviewer');
  });

  it('still decides a pending proposal in both directions', async () => {
    // The positive control for the three refusals above: the guard must not
    // make the command unusable. Without this, "refuse the second decision"
    // would be satisfiable by refusing every decision.
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), pendingProposal());

    const approveCode = await run(['evolve', 'approve', '--input', 'proposal.json', '--output', 'ok.json'], { cwd: dir });
    expect(approveCode).toBe(0);
    expect(JSON.parse(await readFile(join(dir, 'ok.json'), 'utf8')).status).toBe('approved');

    const rejectCode = await run(['evolve', 'reject', '--input', 'proposal.json', '--output', 'no.json'], { cwd: dir });
    expect(rejectCode).toBe(0);
    expect(JSON.parse(await readFile(join(dir, 'no.json'), 'utf8')).status).toBe('rejected');
  });
});

describe('evolve apply', () => {
  const rule = (id: string, mapping: Record<string, string> = { ok: 'OK' }): Record<string, unknown> => ({
    id,
    kind: 'map',
    from: 'status',
    to: 'status_norm',
    mapping,
  });

  const approved = (changes: Record<string, unknown>[]): string =>
    JSON.stringify({
      id: 'prop-1',
      layer: 'L1',
      hitlGate: 'H4',
      trigger: { source: 'gate', violationCodes: ['MISSING_SIGNAL'] },
      changes,
      regression: { baselineScore: 80, candidateScore: 90, passed: true },
      baseVersion: 'abc1234',
      status: 'approved',
    });

  it('applies an approved proposal and writes the next rule set', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'rules.json'), JSON.stringify([rule('r1'), rule('r2')]));
    await writeFile(
      join(dir, 'approved.json'),
      approved([{ ruleId: 'r3', kind: 'add', after: rule('r3', { ok: 'PASS' }) }]),
    );
    const code = await run(['evolve', 'apply', '--input', 'approved.json', '--rules', 'rules.json', '--output', 'next.json'], {
      cwd: dir,
    });
    expect(code).toBe(0);
    const next = JSON.parse(await readFile(join(dir, 'next.json'), 'utf8')) as Array<{ id: string }>;
    expect(next.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    const original = JSON.parse(await readFile(join(dir, 'rules.json'), 'utf8')) as Array<{ id: string }>;
    expect(original.map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  it('prints the next rule set to stdout when no --output is given', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'rules.json'), JSON.stringify([rule('r1')]));
    await writeFile(
      join(dir, 'approved.json'),
      approved([{ ruleId: 'r1', kind: 'update', before: rule('r1'), after: rule('r1', { ok: 'PASS' }) }]),
    );
    const out: string[] = [];
    const code = await run(['evolve', 'apply', '--input', 'approved.json', '--rules', 'rules.json'], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });
    expect(code).toBe(0);
    const next = JSON.parse(out.join('')) as Array<{ mapping: Record<string, string> }>;
    expect(next[0]?.mapping).toEqual({ ok: 'PASS' });
  });

  it('refuses a pending proposal and writes no rule file', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'rules.json'), JSON.stringify([rule('r1')]));
    await writeFile(
      join(dir, 'pending.json'),
      JSON.stringify({
        id: 'prop-1',
        layer: 'L1',
        hitlGate: 'H4',
        trigger: { source: 'gate' },
        changes: [{ ruleId: 'r1', kind: 'remove', before: rule('r1') }],
        regression: { baselineScore: 80, candidateScore: 90, passed: true },
        baseVersion: 'abc1234',
        status: 'pending',
      }),
    );
    const err: string[] = [];
    const code = await run(['evolve', 'apply', '--input', 'pending.json', '--rules', 'rules.json', '--output', 'next.json'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(1);
    expect(err.join('')).toContain("cannot be applied: status is pending");
    await expect(readFile(join(dir, 'next.json'), 'utf8')).rejects.toThrow();
  });

  it('refuses a proposal whose before is no longer the current rule', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'rules.json'), JSON.stringify([rule('r1', { ok: 'OK' })]));
    await writeFile(
      join(dir, 'approved.json'),
      approved([
        { ruleId: 'r1', kind: 'update', before: rule('r1', { ok: 'STALE' }), after: rule('r1', { ok: 'PASS' }) },
      ]),
    );
    const err: string[] = [];
    const code = await run(['evolve', 'apply', '--input', 'approved.json', '--rules', 'rules.json', '--output', 'next.json'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(1);
    expect(err.join('')).toContain("updates rule 'r1' against a before that is not the current rule");
    await expect(readFile(join(dir, 'next.json'), 'utf8')).rejects.toThrow();
  });

  it('refuses a rules file that is not a rule set', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'rules.json'), '{"not":"an array"}');
    await writeFile(
      join(dir, 'approved.json'),
      approved([{ ruleId: 'r3', kind: 'add', after: rule('r3') }]),
    );
    const err: string[] = [];
    const code = await run(['evolve', 'apply', '--input', 'approved.json', '--rules', 'rules.json'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });
    expect(code).toBe(1);
    expect(err.join('')).toContain('rule set');
  });
});

describe('official', () => {
  /** The repository root, so the shipped example bundle can be read as a real input. */
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

  /**
   * The shipped example, plus a second case whose fault category is `code`.
   *
   * RCAEval's RE3 suite admits code-level faults only, so a bundle carrying
   * nothing but the example's CPU-saturation case cannot exercise it. Cloning
   * the case with a different category is the smallest change that makes all
   * nine targets runnable, and it is how a real benchmark is built.
   */
  async function exampleBundleWithCodeCase(): Promise<IrBundle> {
    const shipped = JSON.parse(await readFile(join(repoRoot, 'examples', 'order-prod', 'bundle.json'), 'utf8')) as IrBundle;
    const source = shipped.cases[0]!;
    const codeCase = { ...source, caseId: 'case-002', fault: { ...source.fault, category: 'code' } };
    return {
      ...shipped,
      cases: [source, codeCase],
      signals: { ...shipped.signals, 'case-002': shipped.signals['case-001'] ?? [] },
    };
  }

  it('runs the oracle and mutation grid against an exported directory', async () => {
    const dir = await makeDir();
    await writeExported(join(dir, 'exported'), exportOpenRca(minimalBundle()).files);
    const out: string[] = [];
    const code = await run(['official', '--target', 'openrca-1.0', '--dir', 'exported'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);

    const payload = JSON.parse(out.join(''));
    expect(payload.passed).toBe(true);
    expect(payload.counts).toEqual({ passed: 1, skipped: 0, failed: 0 });
    expect(payload.reports).toHaveLength(1);
    expect(payload.reports[0].target).toBe('openrca-1.0');
    expect(payload.reports[0].oraclePerfect).toBe(true);
    expect(payload.reports[0].mutationsDegrade).toBe(true);
    expect(payload.reports[0].unscoredFacetsInert).toBe(true);
  });

  it('returns 1 when the exported directory yields no cases', async () => {
    const dir = await makeDir();
    const out: string[] = [];
    const code = await run(['official', '--target', 'rca100', '--dir', '.'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(1);
    const payload = JSON.parse(out.join(''));
    expect(payload.passed).toBe(false);
    expect(payload.reports[0].failures.join(' ')).toMatch(/no cases were exported/);
  });

  it('skips an empty export only when the reason is stated', async () => {
    const dir = await makeDir();
    const out: string[] = [];
    const code = await run(
      ['official', '--target', 'rcaeval-re3', '--dir', '.', '--allow-empty-reason', 'RE3 admits code-level faults only'],
      { cwd: dir, stdout: (s) => out.push(s) },
    );
    expect(code).toBe(0);
    const payload = JSON.parse(out.join(''));
    expect(payload.reports[0].status).toBe('skipped');
    expect(payload.reports[0].skipReason).toBe('RE3 admits code-level faults only');
    expect(payload.counts).toEqual({ passed: 0, skipped: 1, failed: 0 });
  });

  it('runs all nine targets from a bundle and passes', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(await exampleBundleWithCodeCase()));
    const out: string[] = [];
    const code = await run(['official', '--input', 'bundle.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);

    const payload = JSON.parse(out.join(''));
    expect(payload.counts).toEqual({ passed: 9, skipped: 0, failed: 0 });
    expect(payload.reports.map((r: { target: string }) => r.target)).toEqual([
      'openrca-1.0',
      'openrca-2.0',
      'rcaeval-re1',
      'rcaeval-re2',
      'rcaeval-re3',
      'rca100',
      'aiops2025',
      'cloud-opsbench',
      'itbench',
    ]);
    for (const report of payload.reports) {
      expect(report.status).toBe('passed');
      expect(report.oraclePerfect).toBe(true);
      expect(report.mutationsDegrade).toBe(true);
    }
  });

  it('fails the bundle run when RE3 has no code-level case to export', async () => {
    const dir = await makeDir();
    const shipped = await readFile(join(repoRoot, 'examples', 'order-prod', 'bundle.json'), 'utf8');
    await writeFile(join(dir, 'bundle.json'), shipped);
    const out: string[] = [];
    const code = await run(['official', '--input', 'bundle.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(1);

    const payload = JSON.parse(out.join(''));
    const re3 = payload.reports.find((r: { target: string }) => r.target === 'rcaeval-re3');
    expect(re3.status).toBe('failed');
    expect(re3.caseCount).toBe(0);
  });

  it('writes the regression report to --output', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(await exampleBundleWithCodeCase()));
    const code = await run(['official', '--input', 'bundle.json', '--output', 'official.json'], { cwd: dir });
    expect(code).toBe(0);
    const payload = JSON.parse(await readFile(join(dir, 'official.json'), 'utf8'));
    expect(payload.passed).toBe(true);
    expect(payload.reports).toHaveLength(9);
  });
});

describe('report', () => {
  it('renders an HTML report to stdout', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const out: string[] = [];
    const code = await run(['report', '--input', 'bundle.json'], { cwd: dir, stdout: (s) => out.push(s) });
    expect(code).toBe(0);
    const html = out.join('');
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Observability coverage');
    expect(html).toContain('Entity graph');
    expect(html).toContain('Quality gates');
    expect(html).toContain('<h2>Score</h2>');
  });

  it.each(['openrca-2.0', 'rcaeval-re1', 'rcaeval-re2', 'rcaeval-re3', 'rca100', 'aiops2025', 'cloud-opsbench', 'itbench'] as const)(
    'renders a report for target %s',
    async (target) => {
      const dir = await makeDir();
      await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
      const out: string[] = [];
      const code = await run(['report', '--input', 'bundle.json', '--target', target], { cwd: dir, stdout: (s) => out.push(s) });
      expect(code).toBe(0);
      expect(out.join('')).toContain(`target <b>${target}</b>`);
    },
  );

  it('writes the report to --output with a title and target', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['report', '--input', 'bundle.json', '--title', 'My Report', '--target', 'cloud-opsbench', '--output', 'r.html'], { cwd: dir });
    expect(code).toBe(0);
    const html = await readFile(join(dir, 'r.html'), 'utf8');
    expect(html).toContain('<title>My Report</title>');
    expect(html).toContain('target <b>cloud-opsbench</b>');
  });

  it('reports a schema-invalid bundle and returns 1', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), '{}');
    const err: string[] = [];
    const code = await run(['report', '--input', 'bundle.json'], { cwd: dir, stderr: (s) => err.push(s) });
    expect(code).toBe(1);
    expect(err.join('')).toContain('error');
  });

  it('does not present a passing score as a green verdict when the gates held the dataset back', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const out: string[] = [];
    await run(['report', '--input', 'bundle.json'], { cwd: dir, stdout: (s) => out.push(s) });
    const html = out.join('');

    // The example bundle exports a contract-perfect dataset whose single case no
    // baseline can solve, so the two verdicts genuinely differ. The page must not
    // paint the score green while the gates report it as held back, and it must
    // say what each number covers so they cannot read as a contradiction.
    const gate = /final: <span class="(\w+)">(\w+)<\/span>/.exec(html);
    // The sentence, not the bare number: the page prints `score N of 100 over M check(s)`.
    const score = /<span class="(\w+)">score (\d+) of 100 over (\d+) structure check\(s\)<\/span>/.exec(html);
    expect(gate).not.toBeNull();
    expect(score).not.toBeNull();

    if (gate![2] === 'admitted') {
      expect(score![1]).toBe('ok');
    } else {
      expect(score![1]).not.toBe('ok');
      expect(html).toContain('Held back');
      expect(html).toContain(gate![2]);
    }

    // Both scopes are always stated, on every page, regardless of the verdicts.
    expect(html).toContain('admissibility');
    expect(html).toContain('field contract');
  });

  it('reports the same score and gate verdict the CLI computes for both', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));

    const html: string[] = [];
    await run(['report', '--input', 'bundle.json'], { cwd: dir, stdout: (s) => html.push(s) });

    const gates: string[] = [];
    await run(['gate', '--input', 'bundle.json', '--target', 'openrca-1.0'], { cwd: dir, stdout: (s) => gates.push(s) });

    // The page and `gate` must agree about the verdict; two commands reporting
    // different statuses for one bundle would be the defect this page just had.
    const pageStatus = /final: <span class="\w+">(\w+)<\/span>/.exec(html.join(''))![1];
    expect(JSON.parse(gates.join('')).finalStatus).toBe(pageStatus);
  });
});

describe('run - export refuses a self-contradictory bundle', () => {
  // `export` used to exit 0 on a bundle whose graph referenced an entity the
  // file never declared. The user saw a success and a populated output
  // directory; the defect only existed in the artefact.
  //
  // The assertion that matters most is the third one. A guard that runs after
  // the writer has already created files leaves a half-written dataset behind
  // on a non-zero exit -- worse than no guard, because the operator now has
  // output and an error and must work out which to trust.

  function contradictoryBundle(): IrBundle {
    const b = minimalBundle();
    return {
      ...b,
      graph: {
        ...b.graph,
        edges: [{ from: 'service:default/order', to: 'service:default/ghost', relation: 'calls' }],
      },
    };
  }

  it('exits 1 and names the missing entity', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(contradictoryBundle()));
    const err: string[] = [];

    const code = await run(
      ['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'],
      { cwd: dir, stderr: (s) => err.push(s) },
    );

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/service:default\/ghost/);
    expect(err.join('')).toMatch(/not exportable/);
  });

  it('writes no artefacts at all', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(contradictoryBundle()));

    const code = await run(
      ['export', '--target', 'rca100', '--input', 'bundle.json', '--out-dir', 'out'],
      { cwd: dir, stderr: () => {} },
    );

    expect(code).toBe(1);
    // The output directory must not exist, rather than existing in a partial
    // state. `writeFiles` is only reached once the bundle has been accepted.
    await expect(readdir(join(dir, 'out'))).rejects.toThrow();
  });

  it('points the operator at the command that lists every violation', async () => {
    // One violation is reported inline; a bundle can hold many. The remedy has
    // to be reachable, which is the same rule the `ingest` error messages follow.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(contradictoryBundle()));
    const err: string[] = [];

    await run(
      ['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'],
      { cwd: dir, stderr: (s) => err.push(s) },
    );

    expect(err.join('')).toMatch(/rca-bench gate/);
  });

  it('still exports a consistent bundle', async () => {
    // The positive control at the CLI boundary: the rejection above must come
    // from the bundle's content, not from the command being broken.
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));

    const code = await run(
      ['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out'],
      { cwd: dir, stderr: () => {} },
    );

    expect(code).toBe(0);
    expect((await readdirRecursive(join(dir, 'out'))).length).toBeGreaterThan(0);
  });
});

describe('run - dashboard renders a recorded gate history', () => {
  const history = [
    {
      caseId: 'case-1',
      irVersion: '2.0',
      gateRunId: 'run-1',
      runAt: '2026-01-01T00:00:00.000Z',
      results: [
        { gateId: 'G1', status: 'passed', violations: [] },
        {
          gateId: 'G3',
          status: 'quarantined',
          violations: [
            { code: 'UNIT', message: 'unit missing', fieldPath: 'case-1.unit' },
            { code: 'ROOT', message: 'root missing', fieldPath: 'case-1.root' },
          ],
        },
      ],
      finalStatus: 'quarantined',
    },
    {
      caseId: 'case-2',
      irVersion: '2.0',
      gateRunId: 'run-1',
      runAt: '2026-01-01T00:00:00.000Z',
      results: [{ gateId: 'G1', status: 'passed', violations: [] }],
      finalStatus: 'admitted',
    },
  ];

  it('prints the dashboard for a recorded history', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'history.json'), JSON.stringify(history));
    const out: string[] = [];

    const code = await run(['dashboard', '--input', 'history.json'], { cwd: dir, stdout: (s) => out.push(s) });

    expect(code).toBe(0);
    const html = out.join('');
    expect(html).toContain('<h1>rca-bench dashboard</h1>');
    expect(html).toContain('2 report(s) across 1 run(s): 1 admitted, 1 quarantined, 0 rejected.');
    expect(html).toContain('50.0%');
    expect(html).toContain('case-1.unit');
  });

  it('writes the page to --output and honours --title and --top', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'history.json'), JSON.stringify(history));
    const out: string[] = [];

    const code = await run(
      ['dashboard', '--input', 'history.json', '--title', 'Nightly', '--top', '1', '--output', 'out.html'],
      { cwd: dir, stdout: (s) => out.push(s) },
    );

    expect(code).toBe(0);
    expect(out.join('')).toBe('');
    const html = await readFile(join(dir, 'out.html'), 'utf8');
    expect(html).toContain('<h1>Nightly</h1>');
    expect(html).toContain('Showing 1 of 2 distinct reason(s)');
    expect(html).toContain('1 further reason(s) are recorded beyond the top 1.');
  });

  it('refuses a history whose shape is wrong and writes nothing', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'history.json'), JSON.stringify({ reports: history }));
    const err: string[] = [];

    const code = await run(
      ['dashboard', '--input', 'history.json', '--output', 'out.html'],
      { cwd: dir, stderr: (s) => err.push(s) },
    );

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/invalid gate history at \(root\)/);
    await expect(readFile(join(dir, 'out.html'), 'utf8')).rejects.toThrow();
  });
});

describe('run - mapping renders the mapping workbench', () => {
  const before = [{ id: 'r-time', kind: 'time', from: 'ts', layout: 'unix_s' }];
  const after = [{ id: 'r-time', kind: 'time', from: 'ts', layout: 'iso8601' }];
  const samples = [
    { id: 'a', ts: '2026-01-01T00:00:00Z' },
    { id: 'b', ts: 'nope' },
  ];

  it('prints the workbench for two rule versions and a sample', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'before.json'), JSON.stringify(before));
    await writeFile(join(dir, 'after.json'), JSON.stringify(after));
    await writeFile(join(dir, 'samples.json'), JSON.stringify(samples));
    const out: string[] = [];

    const code = await run(
      ['mapping', '--before', 'before.json', '--after', 'after.json', '--samples', 'samples.json', '--id-field', 'id'],
      { cwd: dir, stdout: (s) => out.push(s) },
    );

    expect(code).toBe(0);
    const html = out.join('');
    expect(html).toContain('<h1>rca-bench mapping</h1>');
    expect(html).toContain('1 rule(s) before, 1 rule(s) after: 0 added, 0 removed, 1 changed, 0 unchanged.');
    expect(html).toContain('Before: 2 in, 0 out, 2 quarantined');
    expect(html).toContain('After: 2 in, 1 out, 1 quarantined');
    expect(html).toContain('BAD_TIMESTAMP in rule r-time');
  });

  it('writes the page to --output with --title and lists the proposals', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'before.json'), JSON.stringify(before));
    await writeFile(join(dir, 'after.json'), JSON.stringify(after));
    await writeFile(join(dir, 'samples.json'), JSON.stringify(samples));
    await writeFile(
      join(dir, 'proposals.json'),
      JSON.stringify([
        {
          id: 'p-1',
          layer: 'L1',
          hitlGate: 'H1',
          trigger: { source: 'gate', violationCodes: ['G1'] },
          changes: [{ ruleId: 'r-time', kind: 'update', before: before[0], after: after[0] }],
          regression: { baselineScore: 0.6, candidateScore: 0.7, passed: true },
          baseVersion: 'v1',
          status: 'pending',
        },
      ]),
    );
    const out: string[] = [];

    const code = await run(
      [
        'mapping',
        '--before',
        'before.json',
        '--after',
        'after.json',
        '--samples',
        'samples.json',
        '--proposals',
        'proposals.json',
        '--title',
        'Cold start',
        '--output',
        'out.html',
      ],
      { cwd: dir, stdout: (s) => out.push(s) },
    );

    expect(code).toBe(0);
    expect(out.join('')).toBe('');
    const html = await readFile(join(dir, 'out.html'), 'utf8');
    expect(html).toContain('<h1>Cold start</h1>');
    expect(html).toContain('<td>p-1</td>');
    expect(html).toContain('would approve');
  });

  it('refuses a malformed rule file and writes nothing', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'before.json'), JSON.stringify({ rules: before }));
    await writeFile(join(dir, 'after.json'), JSON.stringify(after));
    await writeFile(join(dir, 'samples.json'), JSON.stringify(samples));
    const err: string[] = [];

    const code = await run(
      ['mapping', '--before', 'before.json', '--after', 'after.json', '--samples', 'samples.json', '--output', 'out.html'],
      { cwd: dir, stderr: (s) => err.push(s) },
    );

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/invalid rule set at \(root\)/);
    await expect(readFile(join(dir, 'out.html'), 'utf8')).rejects.toThrow();
  });
});

describe('run - annotation renders the annotation workbench', () => {
  const document = {
    cases: [
      {
        caseId: 'case-1',
        entities: ['checkout-api-0', 'checkout-api'],
        timeline: {
          window: {
            start: '2026-01-01T00:00:00.000Z',
            inject: '2026-01-01T00:05:00.000Z',
            end: '2026-01-01T00:10:00.000Z',
          },
          metrics: [
            {
              id: 'latency-ms',
              entityRef: 'checkout-api',
              unit: 'ms',
              points: [
                { at: '2026-01-01T00:00:00.000Z', value: 180 },
                { at: '2026-01-01T00:05:00.000Z', value: 4300 },
              ],
            },
          ],
          logs: [{ at: '2026-01-01T00:05:00.000Z', count: 4 }],
          spans: [
            {
              id: 'span-1',
              entityRef: 'checkout-api',
              name: 'POST /checkout',
              start: '2026-01-01T00:04:00.000Z',
              end: '2026-01-01T00:06:00.000Z',
            },
          ],
          events: [{ at: '2026-01-01T00:05:00.000Z', entityRef: 'checkout-api-0', label: 'throttled' }],
          alerts: [{ at: '2026-01-01T00:06:00.000Z', entityRef: 'checkout-api', label: 'p99 alert' }],
        },
        draft: {
          rootCauseEntityId: 'checkout-api-0',
          chain: [
            {
              step: 1,
              fromEntityId: 'checkout-api-0',
              toEntityId: 'checkout-api',
              mechanism: 'throttled pod slows requests',
              evidenceRefs: ['cp-latency'],
            },
          ],
          checkpoints: [
            {
              id: 'cp-latency',
              entityRef: 'checkout-api',
              expression: 'request_duration_ms.p95',
              comparator: '>=',
              value: 500,
              unit: 'ms',
              description: 'p95 crosses half a second',
            },
          ],
        },
      },
    ],
  };

  it('prints the annotation workbench for a recorded document', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'doc.json'), JSON.stringify(document));
    const out: string[] = [];

    const code = await run(['annotation', '--input', 'doc.json'], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });

    expect(code).toBe(0);
    const html = out.join('');
    expect(html).toContain('<h1>rca-bench annotation</h1>');
    expect(html).toContain('<h2>case-1</h2>');
    expect(html).toContain('latency-ms (checkout-api, ms)');
    expect(html).toContain('No dual annotation recorded.');
  });

  it('writes the page to --output with --title and agreement', async () => {
    const dir = await makeDir();
    await writeFile(
      join(dir, 'doc.json'),
      JSON.stringify({
        ...document,
        agreement: {
          annotators: ['alice', 'bob'],
          items: [{ caseId: 'case-1', first: 'checkout-api', second: 'checkout-api' }],
        },
      }),
    );
    const out: string[] = [];

    const code = await run(['annotation', '--input', 'doc.json', '--title', 'Annotate', '--output', 'out.html'], {
      cwd: dir,
      stdout: (s) => out.push(s),
    });

    expect(code).toBe(0);
    expect(out.join('')).toBe('');
    const html = await readFile(join(dir, 'out.html'), 'utf8');
    expect(html).toContain('<h1>Annotate</h1>');
    expect(html).toContain("Cohen's κ not defined (expected agreement is 1)");
  });

  it('refuses a malformed document and writes nothing', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'doc.json'), JSON.stringify({ cases: {} }));
    const err: string[] = [];

    const code = await run(['annotation', '--input', 'doc.json', '--output', 'out.html'], {
      cwd: dir,
      stderr: (s) => err.push(s),
    });

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/invalid annotation document at cases/);
    await expect(readFile(join(dir, 'out.html'), 'utf8')).rejects.toThrow();
  });
});

describe('run - gate records a multi-run history', () => {
  it('creates a history file and appends a later run, and the dashboard reads both', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));

    const firstOut: string[] = [];
    const first = await run(
      ['gate', '--input', 'bundle.json', '--target', 'rcaeval-re1', '--gate-run-id', 'run-1', '--history', 'history.json'],
      { cwd: dir, stdout: (s) => firstOut.push(s) },
    );
    expect(first).toBe(0);
    expect(JSON.parse(firstOut.join('')).gateRunId).toBe('run-1');
    const afterFirst = JSON.parse(await readFile(join(dir, 'history.json'), 'utf8'));
    expect(afterFirst.map((r: { gateRunId: string }) => r.gateRunId)).toEqual(['run-1']);

    const second = await run(
      ['gate', '--input', 'bundle.json', '--target', 'rcaeval-re1', '--gate-run-id', 'run-2', '--history', 'history.json'],
      { cwd: dir, stdout: () => {} },
    );
    expect(second).toBe(0);
    const afterSecond = JSON.parse(await readFile(join(dir, 'history.json'), 'utf8'));
    expect(afterSecond.map((r: { gateRunId: string }) => r.gateRunId)).toEqual(['run-1', 'run-2']);

    const page: string[] = [];
    const dash = await run(['dashboard', '--input', 'history.json'], { cwd: dir, stdout: (s) => page.push(s) });
    expect(dash).toBe(0);
    const html = page.join('');
    expect(html).toContain('across 2 run(s)');
    expect(html).toContain('<th>Trend</th>');
  });

  it('refuses a malformed existing history and leaves it untouched', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    await writeFile(join(dir, 'history.json'), '{}');
    const out: string[] = [];
    const err: string[] = [];

    const code = await run(
      ['gate', '--input', 'bundle.json', '--target', 'rcaeval-re1', '--history', 'history.json'],
      { cwd: dir, stdout: (s) => out.push(s), stderr: (s) => err.push(s) },
    );

    expect(code).toBe(1);
    expect(out.join('')).toBe('');
    expect(err.join('')).toMatch(/invalid gate history at \(root\)/);
    expect(await readFile(join(dir, 'history.json'), 'utf8')).toBe('{}');
  });

  it('refuses unreadable history JSON without overwriting it', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    await writeFile(join(dir, 'history.json'), 'not json');
    const err: string[] = [];

    const code = await run(
      ['gate', '--input', 'bundle.json', '--target', 'rcaeval-re1', '--history', 'history.json'],
      { cwd: dir, stderr: (s) => err.push(s) },
    );

    expect(code).toBe(1);
    expect(err.join('')).toContain('error:');
    expect(await readFile(join(dir, 'history.json'), 'utf8')).toBe('not json');
  });

  it('refuses to record the same case twice in one run', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const args = ['gate', '--input', 'bundle.json', '--target', 'rcaeval-re1', '--gate-run-id', 'run-1', '--history', 'history.json'];
    await run(args, { cwd: dir, stdout: () => {} });
    const err: string[] = [];

    const code = await run(args, { cwd: dir, stderr: (s) => err.push(s) });

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/already holds case 'bundle' in run 'run-1'/);
    const history = JSON.parse(await readFile(join(dir, 'history.json'), 'utf8'));
    expect(history).toHaveLength(1);
  });
});

describe('run - hitl-budget checks recorded timings', () => {
  const within = [
    { gate: 'H1', cases: 100, elapsedMinutes: 72 },
    { gate: 'H2', cases: 100, elapsedMinutes: 36 },
    { gate: 'H3', cases: 100, elapsedMinutes: 528 },
    { gate: 'H4', cases: 100, elapsedMinutes: 72 },
    { gate: 'H5', cases: 100, elapsedMinutes: 72 },
    { gate: 'H6', cases: 100, elapsedMinutes: 24 },
  ];

  it('prints a passing report and exits 0', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'timings.json'), JSON.stringify(within));
    const out: string[] = [];

    const code = await run(['hitl-budget', '--input', 'timings.json'], { cwd: dir, stdout: (s) => out.push(s) });

    expect(code).toBe(0);
    const report = JSON.parse(out.join(''));
    expect(report.verdict).toBe('within-budget');
    expect(report.passed).toBe(true);
    expect(report.totalPersonDaysPerThousandCases).toBeCloseTo(16.75);
  });

  it('writes the report to --output and exits 1 when the budget is missed', async () => {
    const dir = await makeDir();
    const over = within.map((s) => (s.gate === 'H3' ? { ...s, elapsedMinutes: 864 } : s));
    await writeFile(join(dir, 'timings.json'), JSON.stringify(over));
    const out: string[] = [];

    const code = await run(
      ['hitl-budget', '--input', 'timings.json', '--output', 'budget.json'],
      { cwd: dir, stdout: (s) => out.push(s) },
    );

    expect(code).toBe(1);
    expect(out.join('')).toBe('');
    const report = JSON.parse(await readFile(join(dir, 'budget.json'), 'utf8'));
    expect(report.verdict).toBe('over-budget');
    expect(report.passed).toBe(false);
  });

  it('exits 1 for an unmeasured workflow', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'timings.json'), JSON.stringify(within.slice(0, 2)));
    const out: string[] = [];

    const code = await run(['hitl-budget', '--input', 'timings.json'], { cwd: dir, stdout: (s) => out.push(s) });

    expect(code).toBe(1);
    const report = JSON.parse(out.join(''));
    expect(report.verdict).toBe('unmeasured');
    expect(report.missingGates).toEqual(['H3', 'H4', 'H5', 'H6']);
  });

  it('refuses malformed timings and writes nothing', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'timings.json'), JSON.stringify([{ gate: 'H1', cases: 0, elapsedMinutes: 5 }]));
    const err: string[] = [];

    const code = await run(
      ['hitl-budget', '--input', 'timings.json', '--output', 'budget.json'],
      { cwd: dir, stderr: (s) => err.push(s) },
    );

    expect(code).toBe(1);
    expect(err.join('')).toMatch(/invalid hitl timings at 0\.cases/);
    await expect(readFile(join(dir, 'budget.json'), 'utf8')).rejects.toThrow();
  });
});

describe('run - export records where each rcaeval case was written', () => {
  it('writes the case-to-directory map named by --written', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(
      ['export', '--target', 'rcaeval', '--input', 'bundle.json', '--out-dir', 'out', '--written', 'written.json'],
      { cwd: dir },
    );
    expect(code).toBe(0);
    const written = JSON.parse(await readFile(join(dir, 'written.json'), 'utf8'));
    expect(Object.keys(written)).toEqual(['case-001']);
    expect(typeof written['case-001']).toBe('string');
    expect(await readFile(join(dir, 'out', written['case-001'], 'data.csv'), 'utf8')).toContain('time');
  });

  it('writes no map unless one was asked for', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const code = await run(['export', '--target', 'rcaeval', '--input', 'bundle.json', '--out-dir', 'out'], { cwd: dir });
    expect(code).toBe(0);
    await expect(readFile(join(dir, 'written.json'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('refuses --written for a target that has no case directories to report', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const err: string[] = [];
    const code = await run(
      ['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', 'out', '--written', 'written.json'],
      { cwd: dir, stderr: (s) => err.push(s) },
    );
    expect(code).toBe(1);
    expect(err.join('')).toMatch(/only recorded by the rcaeval target/);
  });
});

describe('run - evolve stale marks exported cases', () => {
  const rejected = JSON.stringify({
    id: 'prop-1',
    layer: 'L1',
    hitlGate: 'H4',
    trigger: { source: 'gate', violationCodes: ['MISSING_SIGNAL'] },
    changes: [{ ruleId: 'r1', kind: 'update', before: { id: 'r1' }, after: { id: 'r1' } }],
    regression: { baselineScore: 80, candidateScore: 70, passed: false },
    baseVersion: 'abc1234',
    status: 'rejected',
  });
  const approved = JSON.stringify({ ...JSON.parse(rejected), status: 'approved', regression: { baselineScore: 80, candidateScore: 90, passed: true } });
  const written = JSON.stringify({
    'case-001': 'RE2-order/order_cpu/1',
    'case-002': 'RE2-order/order_cpu/2',
  });

  it('writes STALE.json into each exported stale case directory', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), rejected);
    await writeFile(join(dir, 'written.json'), written);
    const out: string[] = [];
    const err: string[] = [];
    const code = await run(
      [
        'evolve', 'stale', '--input', 'proposal.json', '--cases', '["case-001","case-002"]',
        '--written', 'written.json', '--out-dir', 'out',
      ],
      { cwd: dir, stdout: (s) => out.push(s), stderr: (s) => err.push(s) },
    );
    expect(code).toBe(0);
    expect(JSON.parse(out.join(''))).toEqual(['case-001', 'case-002']);
    expect(err.join('')).toBe('');
    const marker = JSON.parse(await readFile(join(dir, 'out', 'RE2-order', 'order_cpu', '1', 'STALE.json'), 'utf8'));
    expect(marker).toEqual({ caseId: 'case-001', proposalId: 'prop-1', reason: 'rejected' });
    expect(await readFile(join(dir, 'out', 'RE2-order', 'order_cpu', '2', 'STALE.json'), 'utf8')).toContain('"caseId": "case-002"');
  });

  it('names a stale case the export never placed and marks the rest', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), rejected);
    await writeFile(join(dir, 'written.json'), written);
    const err: string[] = [];
    const code = await run(
      [
        'evolve', 'stale', '--input', 'proposal.json', '--cases', '["case-001","case-404"]',
        '--written', 'written.json', '--out-dir', 'out',
      ],
      { cwd: dir, stdout: () => {}, stderr: (s) => err.push(s) },
    );
    expect(code).toBe(0);
    expect(err.join('')).toBe('warning: 1 stale case(s) have no exported directory: case-404\n');
    expect(await readFile(join(dir, 'out', 'RE2-order', 'order_cpu', '1', 'STALE.json'), 'utf8')).toContain('case-001');
    await expect(readFile(join(dir, 'out', 'RE2-order', 'order_cpu', '2', 'STALE.json'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('marks nothing for an approved, passing proposal', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'proposal.json'), approved);
    await writeFile(join(dir, 'written.json'), written);
    const out: string[] = [];
    const code = await run(
      [
        'evolve', 'stale', '--input', 'proposal.json', '--cases', '["case-001"]',
        '--written', 'written.json', '--out-dir', 'out',
      ],
      { cwd: dir, stdout: (s) => out.push(s) },
    );
    expect(code).toBe(0);
    expect(JSON.parse(out.join(''))).toEqual([]);
    await expect(readFile(join(dir, 'out', 'RE2-order', 'order_cpu', '1', 'STALE.json'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('refuses a --written file that is not a case-to-directory map', async () => {
    for (const bad of [JSON.stringify(['case-001']), JSON.stringify('case-001'), 'null', JSON.stringify({ 'case-001': 7 })]) {
      const dir = await makeDir();
      await writeFile(join(dir, 'proposal.json'), rejected);
      await writeFile(join(dir, 'written.json'), bad);
      const err: string[] = [];
      const code = await run(
        [
          'evolve', 'stale', '--input', 'proposal.json', '--cases', '["case-001"]',
          '--written', 'written.json', '--out-dir', 'out',
        ],
        { cwd: dir, stderr: (s) => err.push(s) },
      );
      expect(code, `expected ${bad} to be refused`).toBe(1);
      expect(err.join('')).toContain('--written must be a JSON object mapping case ids to exported directories');
    }
  });
});

describe('run - gate alerts on a pass-rate drift', () => {
  it('warns on stderr when the appended run falls at least the threshold, and keeps the verdict code', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    await writeFile(
      join(dir, 'history.json'),
      JSON.stringify([
        {
          caseId: 'bundle',
          irVersion: '2.0',
          gateRunId: 'seed',
          runAt: '2026-01-01T00:00:00.000Z',
          results: [{ gateId: 'G1', status: 'passed', violations: [] }],
          finalStatus: 'admitted',
        },
      ]),
    );
    const out: string[] = [];
    const err: string[] = [];
    const code = await run(
      ['gate', '--input', 'bundle.json', '--target', 'rca100', '--gate-run-id', 'run-2', '--history', 'history.json'],
      { cwd: dir, stdout: (s) => out.push(s), stderr: (s) => err.push(s) },
    );
    expect(code).toBe(0);
    expect(JSON.parse(out.join('')).finalStatus).not.toBe('admitted');
    expect(err.join('')).toBe("alert: gate run 'run-2' pass rate fell 100.0 points from 'seed' (100.0% -> 0.0%)\n");
  });

  it('does not repeat an older run\'s alert when the new run did not fall', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const admitted = {
      caseId: 'bundle',
      irVersion: '2.0',
      gateRunId: 'seed',
      runAt: '2026-01-01T00:00:00.000Z',
      results: [{ gateId: 'G1', status: 'passed', violations: [] }],
      finalStatus: 'admitted',
    };
    const rejectedRun = { ...admitted, gateRunId: 'run-2', runAt: '2026-01-02T00:00:00.000Z', finalStatus: 'rejected' };
    await writeFile(join(dir, 'history.json'), JSON.stringify([admitted, rejectedRun]));
    const err: string[] = [];
    const code = await run(
      ['gate', '--input', 'bundle.json', '--target', 'rca100', '--gate-run-id', 'run-3', '--history', 'history.json'],
      { cwd: dir, stdout: () => {}, stderr: (s) => err.push(s) },
    );
    expect(code).toBe(0);
    expect(err.join('')).toBe('');
  });

  it('stays quiet on the first run of a history', async () => {
    const dir = await makeDir();
    await writeFile(join(dir, 'bundle.json'), JSON.stringify(minimalBundle()));
    const err: string[] = [];
    const code = await run(
      ['gate', '--input', 'bundle.json', '--target', 'rca100', '--gate-run-id', 'run-1', '--history', 'history.json'],
      { cwd: dir, stdout: () => {}, stderr: (s) => err.push(s) },
    );
    expect(code).toBe(0);
    expect(err.join('')).toBe('');
  });
});
