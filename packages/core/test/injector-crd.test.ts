import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { planInjection, type InjectionPlanInput } from '../src/fault/injector.js';

/**
 * The Chaos Mesh mapping held against the controller's own CRD schema.
 *
 * `injector.test.ts` pins the mapping against a literal table written in this
 * repository. That table is this project's reading of Chaos Mesh, and a
 * renaming upstream would leave both sides agreeing with each other while the
 * controller refused the document. O-004 names that gap: no test validated the
 * mapping with the cluster's schema.
 *
 * A cluster is not needed for this. Chaos Mesh publishes the three CRDs this
 * planner emits as OpenAPI v3 schemas in `config/crd/bases/`, so the schema is
 * fetched once, pinned here by file digest, and walked on every run. The walker
 * is a refusal machine rather than a list of expected fields: it reports an
 * undeclared property as a violation instead of ignoring it, because the server
 * prunes an unknown field silently and that is the failure a renamed field
 * would produce.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const RECORD_PATH = resolve(ROOT, 'golden-master', 'chaos-mesh-crds.json');

const FIVE_KINDS = ['cpu', 'memory', 'disk', 'delay', 'loss'] as const;

interface SchemaNode {
  type?: string;
  enum?: unknown[];
  pattern?: string;
  minLength?: number;
  minimum?: number;
  maximum?: number;
  required?: string[];
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
  additionalProperties?: boolean | SchemaNode;
}

interface CrdEntry {
  kind: string;
  file: string;
  bytes: number;
  sha256: string;
  group: string;
  version: string;
  scope: string;
  schemaSha256: string;
  schema: SchemaNode;
}

interface CrdRecord {
  schema: string;
  upstream: {
    repository: string;
    tag: string;
    commit: string;
    retrievedAt: string;
    method: string;
  };
  crds: Record<string, CrdEntry>;
}

function sha256Hex(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/** JSON with object keys sorted at every depth, and no whitespace. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Walk one value against one schema node and collect every violation.
 *
 * Only the keywords the Chaos Mesh schemas actually use are implemented. An
 * undeclared property under a node that declares `properties` is reported: the
 * API server would prune it, so a manifest carrying it would apply as a
 * different experiment than the one planned.
 */
function schemaViolations(value: unknown, schema: SchemaNode, path: string): string[] {
  const out: string[] = [];

  if (schema.enum !== undefined && !schema.enum.some((member) => member === value)) {
    out.push(`${path}: ${JSON.stringify(value)} is not one of ${JSON.stringify(schema.enum)}`);
    return out;
  }

  if (schema.type !== undefined) {
    const matches =
      schema.type === 'object'
        ? isRecord(value)
        : schema.type === 'array'
          ? Array.isArray(value)
          : schema.type === 'string'
            ? typeof value === 'string'
            : schema.type === 'integer'
              ? typeof value === 'number' && Number.isInteger(value)
              : schema.type === 'number'
                ? typeof value === 'number' && Number.isFinite(value)
                : schema.type === 'boolean'
                  ? typeof value === 'boolean'
                  : true;
    if (!matches) {
      out.push(`${path}: expected ${schema.type}, got ${JSON.stringify(value)}`);
      return out;
    }
  }

  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      out.push(`${path}: shorter than minLength ${schema.minLength}`);
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, 'u').test(value)) {
      out.push(`${path}: ${JSON.stringify(value)} does not match ${schema.pattern}`);
    }
  }

  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) {
      out.push(`${path}: ${value} is below minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      out.push(`${path}: ${value} is above maximum ${schema.maximum}`);
    }
  }

  if (isRecord(value)) {
    for (const key of schema.required ?? []) {
      if (!(key in value)) out.push(`${path}: missing required property '${key}'`);
    }
    for (const [key, child] of Object.entries(value)) {
      const childPath = `${path}.${key}`;
      const declared = schema.properties?.[key];
      if (declared !== undefined) {
        out.push(...schemaViolations(child, declared, childPath));
      } else if (schema.additionalProperties === false) {
        out.push(`${childPath}: property is not declared and additionalProperties is false`);
      } else if (isRecord(schema.additionalProperties)) {
        out.push(...schemaViolations(child, schema.additionalProperties as SchemaNode, childPath));
      } else if (schema.properties !== undefined) {
        out.push(`${childPath}: property is not declared by the schema`);
      }
    }
  }

  if (Array.isArray(value) && schema.items !== undefined) {
    value.forEach((item, index) => {
      out.push(...schemaViolations(item, schema.items as SchemaNode, `${path}[${index}]`));
    });
  }

  return out;
}

function loadRecord(): CrdRecord {
  return JSON.parse(readFileSync(RECORD_PATH, 'utf8')) as CrdRecord;
}

function baseInput(overrides: Partial<InjectionPlanInput> = {}): InjectionPlanInput {
  return {
    faultType: 'cpu',
    targetEntityId: 'checkout-service',
    namespace: 'rca-bench',
    durationSeconds: 300,
    ...overrides,
  };
}

const RECORD = loadRecord();

function manifestOf(faultType: string, parameters?: Record<string, unknown>): Record<string, unknown> {
  const result = planInjection(
    baseInput({ faultType, ...(parameters !== undefined ? { parameters } : {}) }),
  );
  if (!result.ok) throw new Error(result.error);
  return result.plan.manifest;
}

describe('the three Chaos Mesh CRDs are pinned by file digest and by schema digest', () => {
  it('names the upstream release and the commit the files were read at', () => {
    expect(RECORD.schema).toBe('rca-bench-chaos-mesh-crds/1');
    expect(RECORD.upstream.repository).toBe('chaos-mesh/chaos-mesh');
    expect(RECORD.upstream.tag).toBe('v2.8.10');
    expect(RECORD.upstream.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(RECORD.upstream.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(RECORD.upstream.method).toContain('config/crd/bases');
  });

  it('holds exactly the three kinds the planner emits, each at the recorded path', () => {
    expect(Object.keys(RECORD.crds).sort()).toEqual(['IOChaos', 'NetworkChaos', 'StressChaos']);
    for (const [kind, entry] of Object.entries(RECORD.crds)) {
      expect(entry.kind).toBe(kind);
      expect(entry.file).toBe(`config/crd/bases/chaos-mesh.org_${kind.toLowerCase()}.yaml`);
      expect(Number.isInteger(entry.bytes) && entry.bytes > 0).toBe(true);
      expect(entry.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(entry.group).toBe('chaos-mesh.org');
      expect(entry.version).toBe('v1alpha1');
      expect(entry.scope).toBe('Namespaced');
    }
  });

  it('pins each schema by the digest of its canonical JSON, so an edit is a reflected edit', () => {
    for (const entry of Object.values(RECORD.crds)) {
      expect(entry.schemaSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(sha256Hex(stableStringify(entry.schema))).toBe(entry.schemaSha256);
    }
  });

  it('records the schema the mapping depends on rather than an empty shell', () => {
    const spec = (kind: string): Record<string, SchemaNode> => {
      const schema = RECORD.crds[kind]?.schema as SchemaNode;
      return (schema.properties?.['spec']?.properties ?? {}) as Record<string, SchemaNode>;
    };
    expect(Object.keys(spec('StressChaos'))).toHaveLength(8);
    expect(Object.keys(spec('NetworkChaos'))).toHaveLength(17);
    expect(Object.keys(spec('IOChaos'))).toHaveLength(15);
    expect(spec('StressChaos')['action']).toBeUndefined();
    expect(spec('NetworkChaos')['action']?.enum).toEqual(
      expect.arrayContaining(['delay', 'loss']),
    );
    expect(spec('IOChaos')['action']?.enum).toEqual(expect.arrayContaining(['fault']));
    expect(spec('StressChaos')['stressors']?.properties?.['cpu']?.properties?.['workers']).toEqual(
      expect.objectContaining({ type: 'integer', maximum: 8192 }),
    );
  });
});

describe('the schema walker refuses what the CRD would refuse', () => {
  const shape: SchemaNode = {
    type: 'object',
    required: ['mode'],
    properties: {
      mode: { type: 'string', enum: ['one', 'all'] },
      count: { type: 'integer', minimum: 1, maximum: 8 },
      name: { type: 'string', minLength: 1, pattern: '^[a-z]+$' },
      tags: { type: 'array', items: { type: 'string' } },
      labels: { type: 'object', additionalProperties: { type: 'string' } },
    },
  };

  it('accepts an object that satisfies every keyword', () => {
    expect(
      schemaViolations(
        { mode: 'one', count: 8, name: 'abc', tags: ['x'], labels: { app: 'a' } },
        shape,
        'spec',
      ),
    ).toEqual([]);
  });

  it('reports an undeclared property with its path', () => {
    expect(schemaViolations({ mode: 'one', extra: 1 }, shape, 'spec')).toEqual([
      "spec.extra: property is not declared by the schema",
    ]);
  });

  it('reports a member outside the enum', () => {
    expect(schemaViolations({ mode: 'two' }, shape, 'spec')).toEqual([
      'spec.mode: "two" is not one of ["one","all"]',
    ]);
  });

  it('reports a fractional number where the schema says integer', () => {
    expect(schemaViolations({ mode: 'one', count: 2.5 }, shape, 'spec')).toEqual([
      'spec.count: expected integer, got 2.5',
    ]);
  });

  it('reports bounds, pattern, minLength, item type and map value type', () => {
    expect(schemaViolations({ mode: 'one', count: 9 }, shape, 'spec')).toEqual([
      'spec.count: 9 is above maximum 8',
    ]);
    expect(schemaViolations({ mode: 'one', name: '' }, shape, 'spec')).toEqual([
      'spec.name: shorter than minLength 1',
      'spec.name: "" does not match ^[a-z]+$',
    ]);
    expect(schemaViolations({ mode: 'one', tags: ['x', 2] }, shape, 'spec')).toEqual([
      'spec.tags[1]: expected string, got 2',
    ]);
    expect(schemaViolations({ mode: 'one', labels: { app: 3 } }, shape, 'spec')).toEqual([
      'spec.labels.app: expected string, got 3',
    ]);
  });

  it('reports a missing required property rather than reading undefined as absent', () => {
    expect(schemaViolations({}, shape, 'spec')).toEqual([
      "spec: missing required property 'mode'",
    ]);
  });
});

describe('every document the planner emits validates against the CRD of its kind', () => {
  it.each(FIVE_KINDS)('%s with defaults', (faultType) => {
    const manifest = manifestOf(faultType);
    const entry = RECORD.crds[manifest['kind'] as string] as CrdEntry;
    expect(manifest['apiVersion']).toBe(`${entry.group}/${entry.version}`);
    expect(schemaViolations(manifest, entry.schema, 'manifest')).toEqual([]);
  });

  it.each([
    ['cpu', { workers: 4, load: 80 }],
    ['memory', { workers: 2, size: '512Mi' }],
    ['disk', { volumePath: '/var/log', path: '/var/log/*.log', percent: 25 }],
    ['delay', { latency: '500ms', jitter: '20ms', correlation: '50' }],
    ['loss', { loss: '30', correlation: '25' }],
  ] as const)('%s with parameters the caller supplies', (faultType, parameters) => {
    const manifest = manifestOf(faultType, { ...parameters });
    const entry = RECORD.crds[manifest['kind'] as string] as CrdEntry;
    expect(schemaViolations(manifest, entry.schema, 'manifest')).toEqual([]);
  });

  it('refuses a manifest whose keys were renamed away from the CRD', () => {
    // Falsification of this test: the walker reads the CRD, not the module's
    // table. Renaming a key the module emits has to be caught by the schema.
    const manifest = manifestOf('delay');
    const spec = { ...(manifest['spec'] as Record<string, unknown>) };
    delete spec['direction'];
    spec['directions'] = 'to';
    const mutated = { ...manifest, spec };
    const entry = RECORD.crds['NetworkChaos'] as CrdEntry;
    expect(schemaViolations(mutated, entry.schema, 'manifest')).toEqual([
      'manifest.spec.directions: property is not declared by the schema',
    ]);
  });

  it('refuses an action value the CRD does not list and a latency without a unit', () => {
    const manifest = manifestOf('delay');
    const spec = (manifest['spec'] as Record<string, unknown>) as Record<string, unknown>;
    const delay = { ...(spec['delay'] as Record<string, unknown>) };
    delay['latency'] = '200';
    const mutated = { ...manifest, spec: { ...spec, action: 'latency', delay } };
    const entry = RECORD.crds['NetworkChaos'] as CrdEntry;
    expect(schemaViolations(mutated, entry.schema, 'manifest')).toEqual([
      'manifest.spec.action: "latency" is not one of ["netem","delay","loss","duplicate","corrupt","partition","bandwidth"]',
      'manifest.spec.delay.latency: "200" does not match ^[0-9]+(\\.[0-9]+)?(ns|us|ms|s|m|h)$',
    ]);
  });
});

describe('the planner refuses parameter values the CRD schema would reject', () => {
  function refusal(parameters: Record<string, unknown>, faultType: string): string {
    const result = planInjection(baseInput({ faultType, parameters }));
    expect(result.ok, `expected ${faultType} with ${JSON.stringify(parameters)} to be refused`).toBe(
      false,
    );
    return result.ok ? '' : result.error;
  }

  it('refuses a fractional workers or load, because the CRD types both as integers', () => {
    expect(refusal({ workers: 2.5 }, 'cpu')).toContain('workers');
    expect(refusal({ workers: 2.5 }, 'cpu')).toContain('2.5');
    expect(refusal({ load: 50.5 }, 'cpu')).toContain('load');
    expect(refusal({ workers: 1.5 }, 'memory')).toContain('workers');
    expect(refusal({ percent: 12.5 }, 'disk')).toContain('percent');
  });

  it('refuses workers above the CRD maximum and load outside its range', () => {
    expect(refusal({ workers: 8193 }, 'cpu')).toContain('8193');
    expect(refusal({ workers: 8193 }, 'cpu')).toContain('8192');
    expect(refusal({ load: 101 }, 'cpu')).toContain('load');
    expect(refusal({ load: -1 }, 'cpu')).toContain('load');
    expect(refusal({ workers: 8193 }, 'memory')).toContain('workers');
  });

  it('refuses a delay or jitter the CRD pattern does not match', () => {
    expect(refusal({ latency: '200' }, 'delay')).toContain('latency');
    expect(refusal({ latency: '200' }, 'delay')).toContain('200');
    expect(refusal({ latency: 'fast' }, 'delay')).toContain('latency');
    expect(refusal({ jitter: '20' }, 'delay')).toContain('jitter');
  });

  it('refuses an empty volumePath, because the CRD requires minLength one', () => {
    expect(refusal({ volumePath: '' }, 'disk')).toContain('volumePath');
  });

  it('accepts the boundary values the CRD states as valid', () => {
    for (const [faultType, parameters] of [
      ['cpu', { workers: 8192, load: 0 }],
      ['cpu', { workers: 1, load: 100 }],
      ['memory', { workers: 8192, size: '1Gi' }],
      ['disk', { percent: 0, volumePath: '/tmp' }],
      ['delay', { latency: '1.5s', jitter: '0ms' }],
    ] as const) {
      const manifest = manifestOf(faultType, { ...parameters });
      const entry = RECORD.crds[manifest['kind'] as string] as CrdEntry;
      expect(schemaViolations(manifest, entry.schema, 'manifest')).toEqual([]);
    }
  });

  it('leaves a non-string latency or volumePath to the builder default, as before', () => {
    // These builders have always substituted their default for a non-string,
    // and a value that is never emitted is not something the schema can refuse.
    const delay = manifestOf('delay', { latency: 123, jitter: false });
    expect((delay['spec'] as Record<string, unknown>)['delay']).toEqual({
      latency: '200ms',
      correlation: '0',
      jitter: '0ms',
    });
    const disk = manifestOf('disk', { volumePath: 42 });
    expect((disk['spec'] as Record<string, unknown>)['volumePath']).toBe('/data');
  });

  it('validates only the parameters the kind emits, not ones it ignores', () => {
    // `workers` on a delay is carried in FaultSpec.parameters as a record of
    // what was asked for, and never reaches the document the server reads.
    const result = planInjection(baseInput({ faultType: 'delay', parameters: { workers: 99999 } }));
    expect(result.ok).toBe(true);
  });
});
