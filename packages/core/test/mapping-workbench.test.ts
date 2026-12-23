import { describe, expect, it } from 'vitest';
import {
  batchApproveProposals,
  diffRuleSets,
  parseProposals,
  parseRuleSet,
  parseSamples,
  previewSamples,
  renderMappingWorkbench,
} from '../src/report/mapping.js';
import { buildEvolutionProposal, isProductionReady, type EvolutionProposal } from '../src/evolution/proposal.js';
import type { SourceRecord, TransformRule } from '../src/transform/strategies.js';

const timeRule: TransformRule = {
  id: 'r-time',
  kind: 'time',
  from: 'ts',
  layout: 'iso8601',
};

const mapRule: TransformRule = {
  id: 'r-map',
  kind: 'map',
  from: 'sev',
  mapping: { warn: 'WARNING', error: 'ERROR' },
};

function proposal(
  id: string,
  overrides: Partial<Parameters<typeof buildEvolutionProposal>[0]> = {},
): EvolutionProposal {
  return buildEvolutionProposal({
    id,
    layer: 'L1',
    action: 'cold-start-rule',
    trigger: { source: 'gate', violationCodes: ['G1'] },
    changes: [{ ruleId: 'r-time', kind: 'update', before: timeRule, after: { ...timeRule, layout: 'unix_s' } }],
    baselineScore: 0.6,
    candidateScore: 0.7,
    baseVersion: 'v1',
    ...overrides,
  });
}

describe('diffRuleSets', () => {
  it('reports an identical pair as unchanged without inventing changes', () => {
    const diff = diffRuleSets([timeRule, mapRule], [{ ...mapRule }, { ...timeRule }]);
    expect(diff.added).toBe(0);
    expect(diff.removed).toBe(0);
    expect(diff.changed).toBe(0);
    expect(diff.unchanged).toBe(2);
    expect(diff.entries.map((entry) => `${entry.ruleId}:${entry.status}`)).toEqual([
      'r-map:unchanged',
      'r-time:unchanged',
    ]);
    expect(diff.entries.every((entry) => entry.changes.length === 0)).toBe(true);
  });

  it('names added and removed rules with the whole rule as their value', () => {
    const added: TransformRule = { id: 'r-new', kind: 'unit', from: 'latency', fromUnit: 's', toUnit: 'ms' };
    const diff = diffRuleSets([timeRule], [timeRule, added]);
    expect(diff.added).toBe(1);
    expect(diff.changed).toBe(0);
    expect(diff.removed).toBe(0);
    expect(diff.entries.map((entry) => `${entry.ruleId}:${entry.status}`)).toEqual([
      'r-new:added',
      'r-time:unchanged',
    ]);
    expect(diff.entries[0]?.before).toBeUndefined();
    expect(diff.entries[0]?.after).toEqual(added);

    const removed = diffRuleSets([timeRule], []);
    expect(removed.removed).toBe(1);
    expect(removed.entries[0]).toMatchObject({ ruleId: 'r-time', status: 'removed' });
    expect(removed.entries[0]?.after).toBeUndefined();
  });

  it('reports a changed field with both JSON values, sorted by field name', () => {
    const before: TransformRule = { ...mapRule, mapping: { warn: 'WARN' } };
    const after: TransformRule = { ...mapRule, mapping: { warn: 'WARNING', error: 'ERROR' } };
    const diff = diffRuleSets([before], [after]);
    expect(diff.changed).toBe(1);
    expect(diff.entries[0]?.status).toBe('changed');
    expect(diff.entries[0]?.changes).toEqual([
      { field: 'mapping', before: '{"warn":"WARN"}', after: '{"error":"ERROR","warn":"WARNING"}' },
    ]);
  });

  it('compares by value, not by key order, and reports an absent field as null', () => {
    const before: TransformRule = { id: 'r-map', kind: 'map', from: 'sev', mapping: { a: 'A', b: 'B' } };
    const after: TransformRule = { id: 'r-map', kind: 'map', from: 'sev', mapping: { b: 'B', a: 'A' } };
    expect(diffRuleSets([before], [after]).changed).toBe(0);

    const widened: TransformRule = { ...before, default: 'A' };
    expect(diffRuleSets([before], [widened]).entries[0]?.changes).toEqual([
      { field: 'default', before: null, after: '"A"' },
    ]);
  });

  it('reports a kind change as its own changed field', () => {
    const before: TransformRule = { id: 'r', kind: 'map', from: 'x', mapping: { a: 'A' } };
    const after: TransformRule = { id: 'r', kind: 'lookup', from: 'x', to: 'y', table: { a: 'A' } };
    const changes = diffRuleSets([before], [after]).entries[0]?.changes ?? [];
    expect(changes.find((change) => change.field === 'kind')).toEqual({
      field: 'kind',
      before: '"map"',
      after: '"lookup"',
    });
  });

  it('ignores a field that is undefined on both sides instead of reporting it changed', () => {
    const before: TransformRule = { ...timeRule, to: undefined };
    const after: TransformRule = { ...timeRule, to: undefined };
    const diff = diffRuleSets([before], [after]);
    expect(diff.unchanged).toBe(1);
    expect(diff.entries[0]?.changes).toEqual([]);
  });

  it('refuses an empty or duplicated rule id in either set', () => {
    expect(() => diffRuleSets([{ ...timeRule, id: '' }], [])).toThrow(/empty rule id/);
    expect(() => diffRuleSets([], [{ ...timeRule, id: '' }])).toThrow(/empty rule id/);
    expect(() => diffRuleSets([timeRule, { ...mapRule, id: 'r-time' }], [])).toThrow(/duplicate rule id 'r-time'/);
    expect(() => diffRuleSets([], [timeRule, { ...mapRule, id: 'r-time' }])).toThrow(/duplicate rule id 'r-time'/);
  });
});

describe('previewSamples', () => {
  const samples: SourceRecord[] = [
    { id: 'a', ts: '2026-01-01T00:00:00Z' },
    { id: 'b', ts: 'not-a-time' },
    { id: 'c' },
  ];

  it('lists transformed records first and refused records after, each with its reason', () => {
    const preview = previewSamples([timeRule], samples, { idField: 'id' });
    expect(preview.counts).toEqual({ input: 3, output: 1, quarantine: 2 });
    expect(preview.idFieldMisses).toBe(0);
    expect(preview.duplicateIds).toEqual([]);
    expect(preview.rows.map((row) => `${row.recordId}:${row.outcome}`)).toEqual([
      'a:transformed',
      'b:quarantined',
      'c:quarantined',
    ]);
    const good = preview.rows[0]!;
    if (good.outcome !== 'transformed') throw new Error('expected a transformed row');
    expect(good.record).toEqual({ id: 'a', ts: '2026-01-01T00:00:00.000Z' });
    expect(good.provenance.ts).toEqual({ source: 'derived', ruleId: 'r-time' });
    const bad = preview.rows[1]!;
    if (bad.outcome !== 'quarantined') throw new Error('expected a quarantined row');
    expect(bad.failure).toMatchObject({ ruleId: 'r-time', code: 'BAD_TIMESTAMP' });
    expect('record' in bad).toBe(false);
    const missing = preview.rows[2]!;
    if (missing.outcome !== 'quarantined') throw new Error('expected a quarantined row');
    expect(missing.failure).toMatchObject({ ruleId: 'r-time', code: 'MISSING_INPUT' });
  });

  it('counts an id field that no sample carries as a miss and a duplicate as a duplicate', () => {
    const preview = previewSamples([timeRule], [{ ts: '2026-01-01T00:00:00Z' }], { idField: 'id' });
    expect(preview.idFieldMisses).toBe(1);
    expect(preview.rows[0]?.recordId).toBe('row-0');

    const repeated = previewSamples([timeRule], [{ id: 'x', ts: '2026-01-01T00:00:00Z' }, { id: 'x', ts: '2026-01-02T00:00:00Z' }], {
      idField: 'id',
    });
    expect(repeated.duplicateIds).toEqual(['x']);
  });

  it('returns an empty preview for no samples', () => {
    expect(previewSamples([timeRule], [])).toEqual({
      counts: { input: 0, output: 0, quarantine: 0 },
      idFieldMisses: 0,
      duplicateIds: [],
      rows: [],
    });
  });
});

describe('batchApproveProposals', () => {
  it('approves every pending submittable proposal and carries the note', () => {
    const first = proposal('p-1');
    const second = proposal('p-2');
    const result = batchApproveProposals([first, second], 'reviewed');
    expect(result.skipped).toEqual([]);
    expect(result.approved.map((p) => p.id)).toEqual(['p-1', 'p-2']);
    expect(result.approved.every((p) => p.status === 'approved' && p.note === 'reviewed')).toBe(true);
    expect(result.approved.every(isProductionReady)).toBe(true);
    // The input documents are not mutated.
    expect(first.status).toBe('pending');
    expect(first.note).toBeUndefined();
  });

  it('skips a proposal whose regression failed and one already decided, naming why', () => {
    const failed = proposal('p-fail', { baselineScore: 0.8, candidateScore: 0.7 });
    const decided = { ...proposal('p-done'), status: 'rejected' as const };
    const ok = proposal('p-ok');
    const result = batchApproveProposals([failed, decided, ok]);
    expect(result.approved.map((p) => p.id)).toEqual(['p-ok']);
    expect(result.skipped).toEqual([
      { proposalId: 'p-fail', reason: 'not-submittable' },
      { proposalId: 'p-done', reason: 'already-decided' },
    ]);
  });

  it('omits the note when none was supplied', () => {
    const [approved] = batchApproveProposals([proposal('p-1')]).approved;
    expect(approved?.note).toBeUndefined();
  });

  it('refuses two proposals sharing one id in the same batch', () => {
    expect(() => batchApproveProposals([proposal('p-1'), proposal('p-1')])).toThrow(/duplicate proposal id 'p-1'/);
  });
});

describe('renderMappingWorkbench', () => {
  const before: TransformRule[] = [{ ...timeRule, layout: 'unix_s' }];
  const after: TransformRule[] = [{ ...timeRule, layout: 'iso8601' }];

  it('renders explicit empty states for no rules, no samples and no proposals', () => {
    const html = renderMappingWorkbench({ title: 'Empty', before: [], after: [], samples: [] });
    expect(html).toContain('<h1>Empty</h1>');
    expect(html).toContain('No rule to compare.');
    expect(html).toContain('No sample supplied.');
    expect(html).toContain('No proposal supplied.');
  });

  it('renders the diff and both previews with the transformed record and the refusal', () => {
    const html = renderMappingWorkbench({
      title: 'Cold start',
      before,
      after,
      samples: [
        { id: 'a', ts: '2026-01-01T00:00:00Z' },
        { id: 'b', ts: 'nope' },
      ],
      idField: 'id',
    });
    expect(html).toContain('1 rule(s) before, 1 rule(s) after: 0 added, 0 removed, 1 changed, 0 unchanged.');
    expect(html).toContain('<td>r-time</td><td class="warn">changed</td><td>layout</td><td><code>&quot;unix_s&quot;</code></td><td><code>&quot;iso8601&quot;</code></td>');
    expect(html).toContain('2026-01-01T00:00:00.000Z');
    expect(html).toContain('BAD_TIMESTAMP in rule r-time');
    expect(html).toContain('2 sample(s) previewed.');
  });

  it('lists proposals with whether the batch would approve them or why it would skip', () => {
    const html = renderMappingWorkbench({
      title: 'Review',
      before,
      after,
      samples: [],
      proposals: [
        proposal('p-ok'),
        proposal('p-fail', { baselineScore: 0.9, candidateScore: 0.1 }),
        { ...proposal('p-done'), status: 'approved' },
      ],
    });
    expect(html).toContain('<td>p-ok</td>');
    expect(html).toContain('would approve');
    expect(html).toContain('skip: not submittable');
    expect(html).toContain('skip: already decided');
  });

  it('renders unchanged, added and removed rules and Json that lacks a value', () => {
    const html = renderMappingWorkbench({
      title: 'Statuses',
      before: [timeRule, mapRule],
      after: [timeRule, { id: 'r-new', kind: 'expr', to: 'ms', expression: '1 + 1' }],
      samples: [{ id: 'a', ts: '2026-01-01T00:00:00Z', sev: 'warn', tags: [null, undefined] }],
      idField: 'id',
    });
    expect(html).toContain('<td>r-map</td><td class="bad">removed</td><td>(whole rule)</td>');
    expect(html).toContain('<td>r-new</td><td class="ok">added</td><td>(whole rule)</td>');
    expect(html).toContain('<td>r-time</td><td class="ok">unchanged</td>');
    expect(html).toContain('[null,null]');
  });

  it('names id misses and duplicate ids next to the preview counts', () => {
    const html = renderMappingWorkbench({
      title: 'Identity',
      before: [timeRule],
      after: [timeRule],
      samples: [
        { ts: '2026-01-01T00:00:00Z' },
        { id: 'dup', ts: '2026-01-02T00:00:00Z' },
        { id: 'dup', ts: '2026-01-03T00:00:00Z' },
      ],
      idField: 'id',
    });
    expect(html).toContain('1 id miss(es)');
    expect(html).toContain('duplicate ids: dup');
  });

  it('shows a null before-value for a field that was added to a rule', () => {
    const html = renderMappingWorkbench({
      title: 'Default',
      before: [{ id: 'r-map', kind: 'map', from: 'sev', mapping: { a: 'A' } }],
      after: [{ id: 'r-map', kind: 'map', from: 'sev', mapping: { a: 'A' }, default: 'A' }],
      samples: [],
    });
    expect(html).toContain('<td>default</td><td>—</td><td><code>&quot;A&quot;</code></td>');
  });

  it('escapes every value that came from a rule, a sample or a proposal', () => {
    const html = renderMappingWorkbench({
      title: '<script>t</script>',
      before: [{ id: 'r<1>', kind: 'map', from: '<f>', mapping: { '<k>': '<v>' } }],
      after: [{ id: 'r<1>', kind: 'map', from: '<f>', mapping: { '<k>': '<w>' } }],
      samples: [{ id: '<s>', ts: '<x>' }],
      idField: 'id',
      proposals: [proposal('<p>')],
    });
    expect(html).not.toContain('<script>t</script>');
    expect(html).toContain('&lt;script&gt;t&lt;/script&gt;');
    expect(html).toContain('r&lt;1&gt;');
    expect(html).toContain('&lt;f&gt;');
    expect(html).toContain('&lt;s&gt;');
    expect(html).toContain('&lt;p&gt;');
  });
});


describe('the decoded workbench inputs', () => {
  it('accepts a well-formed rule list', () => {
    expect(parseRuleSet([timeRule, mapRule])).toEqual([timeRule, mapRule]);
    expect(parseRuleSet([])).toEqual([]);
  });

  it('refuses a rule list whose shape is wrong, naming the field', () => {
    expect(() => parseRuleSet({ rules: [] })).toThrow(/invalid rule set at \(root\)/);
    expect(() => parseRuleSet([{ id: 'r', kind: 'nope' }])).toThrow(/invalid rule set at 0\.kind/);
    expect(() => parseRuleSet([{ id: 'r', kind: 'time', from: 'ts' }])).toThrow(/at 0\.layout/);
    expect(() => parseRuleSet([{ ...timeRule, extra: 1 }])).toThrow(/at 0/);
  });

  it('accepts a list of sample objects and refuses anything else', () => {
    expect(parseSamples([{ id: 'a', ts: 1 }])).toEqual([{ id: 'a', ts: 1 }]);
    expect(() => parseSamples([1])).toThrow(/invalid sample list at 0/);
    expect(() => parseSamples('nope')).toThrow(/invalid sample list at \(root\)/);
  });

  it('accepts the proposal shape the evolution module emits and refuses a broken one', () => {
    const built = proposal('p-1');
    expect(parseProposals([built])).toEqual([built]);
    expect(() => parseProposals([{ ...built, layer: 'L4' }])).toThrow(/invalid proposal list at 0\.layer/);
    expect(() => parseProposals([{ ...built, changes: [{ ruleId: 'r', kind: 'add', before: { id: 'x', kind: 'nope' } }] }])).toThrow(
      /invalid proposal list at 0\.changes\.0/,
    );
    expect(() => parseProposals({ proposals: [] })).toThrow(/invalid proposal list at \(root\)/);
  });
});
