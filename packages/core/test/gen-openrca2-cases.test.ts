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
const DRIVES = ['scripts/gen-openrca2-cases.mjs'];

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'gen-openrca2-cases.mjs');

/** Suite budget: spawns the script a few times over small fixtures. */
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

interface Fault {
  index: number;
  service: string;
  chaos_type: string;
  role?: string;
  container?: string[];
}

interface InstanceOptions {
  env?: Record<string, string>;
  label?: Record<string, unknown>;
  graph?: Record<string, unknown>;
  injection?: Record<string, unknown>;
}

const NORMAL_START = '1777626847';
const NORMAL_END = '1777627147';
const ABNORMAL_START = '1777627147';
const ABNORMAL_END = '1777627447';

function env(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    NAMESPACE: 'hs34',
    DB_TIMEZONE: 'UTC',
    NORMAL_START,
    NORMAL_END,
    ABNORMAL_START,
    ABNORMAL_END,
    ...overrides,
  };
}

function fault(index: number, service: string, chaos: string, role = 'required', container?: string[]): Fault {
  return { index, service, chaos_type: chaos, role, ...(container === undefined ? {} : { container }) };
}

/** A graph whose projected service edges equal `serviceEdges` exactly. */
function graphFor(name: string, serviceEdges: [string, string][]): Record<string, unknown> {
  const components: string[] = [];
  const edges: { source: string; target: string }[] = [];
  const map: Record<string, string> = {};
  const componentOf = (service: string) => `service|${service}`;
  for (const [from, to] of serviceEdges) {
    for (const service of [from, to]) {
      if (!map[componentOf(service)]) {
        map[componentOf(service)] = service;
        components.push(service);
      }
    }
    edges.push({ source: componentOf(from), target: componentOf(to) });
  }
  return {
    case_name: name,
    fault_type: 'hybrid',
    nodes: components.map((service) => ({ component: componentOf(service), state: ['unavailable'], timestamp: 1 })),
    edges,
    root_causes: [],
    alarm_nodes: [],
    component_to_service: map,
  };
}

const temps: string[] = [];

interface TreeFixture {
  tree: string;
  out: string;
  dir: string;
  caseDir: (name: string) => string;
}

interface TreeOptions {
  instances?: string[];
  files?: Record<string, InstanceOptions>;
}

function writeInstance(dir: string, name: string, options: InstanceOptions): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'env.json'), `${JSON.stringify(options.env ?? env(), null, 1)}\n`);
  const label = options.label ?? {
    case: name,
    system: 'hs',
    faults: [fault(0, 'profile', 'PodFailure')],
    process_applicable: true,
    service_edges: [['profile', 'frontend']],
  };
  writeFileSync(join(dir, 'label.json'), `${JSON.stringify(label, null, 1)}\n`);
  writeFileSync(
    join(dir, 'causal_graph.json'),
    `${JSON.stringify(options.graph ?? graphFor(name, [['profile', 'frontend']]), null, 1)}\n`,
  );
  writeFileSync(
    join(dir, 'injection.json'),
    `${JSON.stringify(
      options.injection ?? {
        name,
        engine_config: (label.faults as Fault[]).map((one) => ({
          app: one.service,
          chaos_type: one.chaos_type,
        })),
      },
      null,
      1,
    )}\n`,
  );
}

function fixture(options: TreeOptions = {}): TreeFixture {
  const dir = mkdtempSync(join(tmpdir(), 'gen-openrca2-cases-'));
  temps.push(dir);
  const tree = join(dir, 'ops-lite');
  const casesDir = join(tree, 'cases');
  mkdirSync(casesDir, { recursive: true });
  const instances = options.instances ?? ['inst-a'];
  const manifest = instances
    .map((name) => JSON.stringify({ name, system: 'hs', root_services: [], process_applicable: true }))
    .join('\n');
  writeFileSync(join(tree, 'manifest.jsonl'), `${manifest}\n`);
  for (const name of instances) {
    const override = options.files?.[name] ?? {};
    writeInstance(join(casesDir, name), name, override);
  }
  return { tree, out: join(dir, 'cases.json'), dir, caseDir: (name: string) => join(casesDir, name) };
}

afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('gen-openrca2-cases', { timeout: FILE_TIMEOUT_MS }, () => {
  it('derives one descriptor per required fault, with the window env.json states and the chain from the graph', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b'],
      files: {
        'inst-a': {
          label: {
            case: 'inst-a',
            system: 'hs',
            faults: [
              fault(0, 'profile', 'PodFailure', 'required', ['hotel-reserv-profile']),
              fault(1, 'geo', 'PodFailure', 'required', ['hotel-reserv-geo']),
            ],
            process_applicable: true,
            service_edges: [
              ['geo', 'search'],
              ['profile', 'frontend'],
              ['search', 'frontend'],
            ],
          },
          graph: graphFor('inst-a', [
            ['geo', 'search'],
            ['profile', 'frontend'],
            ['search', 'frontend'],
          ]),
          injection: {
            name: 'inst-a',
            engine_config: [
              { app: 'profile', chaos_type: 'PodFailure' },
              { app: 'geo', chaos_type: 'PodFailure' },
            ],
          },
        },
        'inst-b': {
          label: {
            case: 'inst-b',
            system: 'otel-demo',
            faults: [fault(0, 'checkout', 'CPUStress', 'required')],
            process_applicable: false,
            service_edges: [],
          },
          graph: graphFor('inst-b', []),
          injection: { name: 'inst-b', engine_config: [{ app: 'checkout', chaos_type: 'CPUStress' }] },
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status, result.stderr).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.schema).toBe('rca-bench-openrca2-cases/1');
    expect(document.tree).toMatchObject({
      instances: 2,
      required: 3,
      optional: 0,
      notEffective: 0,
      refused: 0,
      injectionCrossChecked: 2,
      injectionUncheckable: 0,
      instancesWithEmptyChain: 1,
    });
    expect(document.cases).toHaveLength(3);
    const profile = document.cases.find((one: { caseId: string }) => one.caseId === 'inst-a-f0');
    expect(profile.component).toBe('profile');
    expect(profile.faultType).toBe('PodFailure');
    expect(profile.containers).toEqual(['hotel-reserv-profile']);
    expect(profile.injectTime).toBe('2026-05-01T09:19:07.000Z');
    expect(profile.window).toEqual({
      start: '2026-05-01T09:14:07.000Z',
      end: '2026-05-01T09:24:07.000Z',
    });
    expect(profile.chain).toEqual([{ step: 1, from: 'profile', to: 'frontend' }]);
    const geo = document.cases.find((one: { caseId: string }) => one.caseId === 'inst-a-f1');
    expect(geo.chain).toEqual([
      { step: 1, from: 'geo', to: 'search' },
      { step: 2, from: 'search', to: 'frontend' },
    ]);
    const isolated = document.cases.find((one: { caseId: string }) => one.caseId === 'inst-b-f0');
    expect(isolated.chain).toEqual([]);
    expect(isolated.processApplicable).toBe(false);
    expect(document.systems).toEqual({ hs: 1, 'otel-demo': 1 });
  });

  it('leaves optional and not_effective faults out of the answer key and counts them', () => {
    const { tree, out } = fixture({
      files: {
        'inst-a': {
          label: {
            case: 'inst-a',
            system: 'ts',
            faults: [
              fault(0, 'profile', 'PodFailure', 'required'),
              fault(1, 'geo', 'NetworkDelay', 'optional'),
              fault(2, 'search', 'NetworkLoss', 'not_effective'),
            ],
            process_applicable: true,
            service_edges: [['profile', 'frontend']],
          },
          injection: {
            name: 'inst-a',
            engine_config: [
              { app: 'profile', chaos_type: 'PodFailure' },
              { app: 'geo', chaos_type: 'NetworkDelay' },
              { app: 'search', chaos_type: 'NetworkLoss' },
            ],
          },
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status, result.stderr).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.cases).toHaveLength(1);
    expect(document.cases[0].caseId).toBe('inst-a-f0');
    expect(document.tree).toMatchObject({ required: 1, optional: 1, notEffective: 1 });
  });

  it('numbers a fan-out chain breadth-first so every step is a distance from the intervention', () => {
    const { tree, out } = fixture({
      files: {
        'inst-a': {
          label: {
            case: 'inst-a',
            system: 'ts',
            faults: [fault(0, 'a', 'PodFailure')],
            process_applicable: true,
            service_edges: [
              ['a', 'b'],
              ['a', 'c'],
              ['b', 'd'],
              ['c', 'd'],
              ['d', 'e'],
            ],
          },
          graph: graphFor('inst-a', [
            ['c', 'd'],
            ['a', 'c'],
            ['b', 'd'],
            ['a', 'b'],
            ['d', 'e'],
          ]),
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status, result.stderr).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.cases[0].chain).toEqual([
      { step: 1, from: 'a', to: 'b' },
      { step: 2, from: 'a', to: 'c' },
      { step: 3, from: 'b', to: 'd' },
      { step: 4, from: 'd', to: 'e' },
    ]);
  });

  it('projects component edges through component_to_service and drops a self edge', () => {
    const { tree, out } = fixture({
      files: {
        'inst-a': {
          label: {
            case: 'inst-a',
            system: 'hs',
            faults: [fault(0, 'profile', 'PodFailure')],
            process_applicable: true,
            service_edges: [['profile', 'frontend']],
          },
          graph: {
            case_name: 'inst-a',
            fault_type: 'PodFailure',
            nodes: [],
            edges: [
              { source: 'service|profile', target: 'span|profile::memcached' },
              { source: 'span|profile::memcached', target: 'span|profile::Get' },
              { source: 'span|profile::Get', target: 'span|frontend::Get' },
            ],
            root_causes: [],
            alarm_nodes: [],
            component_to_service: {
              'service|profile': 'profile',
              'span|profile::memcached': 'profile',
              'span|profile::Get': 'profile',
              'span|frontend::Get': 'frontend',
            },
          },
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status, result.stderr).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.cases[0].chain).toEqual([{ step: 1, from: 'profile', to: 'frontend' }]);
    expect(document.cases[0].serviceEdges).toEqual([['profile', 'frontend']]);
  });

  it('refuses an instance whose label service_edges disagree with its causal graph, and keeps the rest', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b'],
      files: {
        'inst-a': {
          label: {
            case: 'inst-a',
            system: 'hs',
            faults: [fault(0, 'profile', 'PodFailure')],
            process_applicable: true,
            service_edges: [['profile', 'frontend']],
          },
          graph: graphFor('inst-a', [
            ['profile', 'frontend'],
            ['frontend', 'checkout'],
          ]),
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('refused inst-a: label.json service_edges and the projected causal graph disagree');
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.cases).toHaveLength(1);
    expect(document.cases[0].instance).toBe('inst-b');
    expect(document.tree).toMatchObject({ refused: 1, instances: 2 });
  });

  it('refuses an edge whose component is outside component_to_service', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b'],
      files: {
        'inst-a': {
          label: {
            case: 'inst-a',
            system: 'hs',
            faults: [fault(0, 'profile', 'PodFailure')],
            process_applicable: true,
            service_edges: [['profile', 'frontend']],
          },
          graph: {
            case_name: 'inst-a',
            fault_type: 'PodFailure',
            nodes: [],
            edges: [{ source: 'service|profile', target: 'span|nowhere::op' }],
            root_causes: [],
            alarm_nodes: [],
            component_to_service: { 'service|profile': 'profile' },
          },
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('has a component outside component_to_service');
    expect(JSON.parse(readFileSync(out, 'utf8')).cases).toHaveLength(1);
  });

  it('refuses an instance whose label or graph names another case', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b'],
      files: {
        'inst-a': {
          label: {
            case: 'inst-other',
            system: 'hs',
            faults: [fault(0, 'profile', 'PodFailure')],
            process_applicable: true,
            service_edges: [['profile', 'frontend']],
          },
        },
        'inst-b': {
          graph: { ...graphFor('inst-other', [['profile', 'frontend']]) },
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("refused inst-a: label.json names case 'inst-other'");
    expect(result.stderr).toContain("refused inst-b: causal_graph.json names case 'inst-other'");
    expect(result.stderr).toContain('the tree holds no required fault to describe');
  });

  it('refuses env.json whose window is not normal-then-abnormal', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b'],
      files: {
        'inst-a': {
          env: env({ ABNORMAL_START: '1777627100' }),
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('env.json window is not normal < abnormal');
    expect(JSON.parse(readFileSync(out, 'utf8')).cases).toHaveLength(1);
  });

  it('refuses a non-numeric env.json bound', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b'],
      files: { 'inst-a': { env: env({ NORMAL_START: 'yesterday' }) } },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("env.json NORMAL_START 'yesterday' is not an epoch-second string");
  });

  it('refuses an injection list that disagrees with the label, and accepts the serialized form as uncheckable', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b', 'inst-c'],
      files: {
        'inst-a': {
          injection: { name: 'inst-a', engine_config: [{ app: 'geo', chaos_type: 'PodFailure' }] },
        },
        'inst-b': {
          injection: { name: 'inst-b', engine_config: '{not-a-list}' },
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("injection.json engine_config[0] is 'geo'");
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.tree).toMatchObject({ refused: 1, injectionCrossChecked: 1, injectionUncheckable: 1 });
    expect(document.cases.map((one: { instance: string }) => one.instance)).toEqual(['inst-b', 'inst-c']);
  });

  it('refuses an injection list whose length differs from the label', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b'],
      files: {
        'inst-a': { injection: { name: 'inst-a', engine_config: [] } },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain(
      'injection.json lists 0 engine_config entr(ies) and label.json lists 1 fault(s)',
    );
  });

  it('refuses a label fault with no role, service or known role name', () => {
    const { tree, out } = fixture({
      instances: ['inst-a', 'inst-b'],
      files: {
        'inst-a': {
          label: {
            case: 'inst-a',
            system: 'hs',
            faults: [fault(0, 'profile', 'PodFailure', 'sometimes')],
            process_applicable: true,
            service_edges: [['profile', 'frontend']],
          },
          injection: { name: 'inst-a', engine_config: [{ app: 'profile', chaos_type: 'PodFailure' }] },
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('label.json holds a fault with no index, service, chaos_type or known role');
  });

  it('fails when manifest.jsonl and cases/ disagree', () => {
    const { tree, out, caseDir } = fixture({ instances: ['inst-a', 'inst-b'] });
    rmSync(caseDir('inst-b'), { recursive: true, force: true });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('manifest.jsonl and cases/ disagree: 1 manifest case(s) have no directory (inst-b)');
    expect(result.stderr).toContain('0 directory(s) are not in the manifest');
  });

  it('refuses a manifest that names one case twice, a missing tree and argument gaps', () => {
    const { tree, out } = fixture({ instances: ['inst-a'] });
    writeFileSync(
      join(tree, 'manifest.jsonl'),
      `${JSON.stringify({ name: 'inst-a' })}\n${JSON.stringify({ name: 'inst-a' })}\n`,
    );
    expect(run(['--tree', tree, '--out', out]).stderr).toContain('manifest.jsonl names a case more than once');
    expect(run(['--tree', join(tree, 'absent'), '--out', out]).status).toBe(1);
    expect(run(['--out', out]).stderr).toContain('--tree is required');
    expect(run(['--tree', tree]).stderr).toContain('--out is required');
    expect(run(['--tree', tree, '--out']).stderr).toContain('--out requires a value');
  });

  it('refuses a manifest line that is not JSON and a manifest row with no name', () => {
    const { tree, out } = fixture({ instances: ['inst-a'] });
    writeFileSync(join(tree, 'manifest.jsonl'), '{"name":"inst-a"}\n{oops\n');
    const bad = run(['--tree', tree, '--out', out]);
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain('manifest.jsonl line 2 is not valid JSON');
    writeFileSync(join(tree, 'manifest.jsonl'), '{"system":"hs"}\n');
    const unnamed = run(['--tree', tree, '--out', out]);
    expect(unnamed.status).toBe(1);
    expect(unnamed.stderr).toContain('manifest.jsonl line 1 names no case');
  });

  it('sorts descriptors by case id and writes bytes that end in a newline', () => {
    const { tree, out } = fixture({
      instances: ['inst-b', 'inst-a'],
      files: {
        'inst-a': {
          label: {
            case: 'inst-a',
            system: 'hs',
            faults: [fault(0, 'profile', 'PodFailure'), fault(1, 'geo', 'PodFailure')],
            process_applicable: true,
            service_edges: [['profile', 'frontend']],
          },
          injection: {
            name: 'inst-a',
            engine_config: [
              { app: 'profile', chaos_type: 'PodFailure' },
              { app: 'geo', chaos_type: 'PodFailure' },
            ],
          },
        },
      },
    });
    const result = run(['--tree', tree, '--out', out]);
    expect(result.status, result.stderr).toBe(0);
    const text = readFileSync(out, 'utf8');
    expect(text.endsWith('\n')).toBe(true);
    const document = JSON.parse(text);
    expect(document.cases.map((one: { caseId: string }) => one.caseId)).toEqual([
      'inst-a-f0',
      'inst-a-f1',
      'inst-b-f0',
    ]);
  });
});
