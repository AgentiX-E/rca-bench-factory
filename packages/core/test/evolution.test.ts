import { describe, expect, it } from 'vitest';
import { hitlGateFor } from '../src/evolution/hitl.js';
import type { EvolutionActionKind } from '../src/evolution/hitl.js';
import {
  applyProposal,
  approveProposal,
  buildEvolutionProposal,
  computeRegression,
  computeStaleCases,
  isProductionReady,
  STALE_MARKER_FILE,
  staleMarkerFiles,
  isSubmittable,
  isValidRuleChange,
  rejectProposal,
  triggerFromGateReport,
  triggerFromScoreReport,
} from '../src/evolution/proposal.js';
import type { EvolutionProposal, RuleChange } from '../src/evolution/proposal.js';
import type { MapRule, TransformRule } from '../src/transform/strategies.js';
import type { QualityGateReport } from '../src/ir/types.js';
import type { ScoreReport } from '../src/score/score.js';

/**
 * Evolution engine tests.
 *
 * The self-evolution loop is a governance layer, not a generator: it proves that
 * a rule change is diff-able, externally anchored (regression), HITL-approved and
 * rolled back (stale cases) on failure. Every fixture is a real hand-written IR
 * object - no mocks.
 */

const mapRule = (id: string, from = 'status'): MapRule => ({
  id,
  kind: 'map',
  from,
  to: 'status_norm',
  mapping: { ok: 'OK' },
});

const validProposal = (overrides: Partial<EvolutionProposal> = {}): EvolutionProposal => ({
  id: 'prop-1',
  layer: 'L1',
  hitlGate: 'H4',
  trigger: { source: 'gate', violationCodes: ['MISSING_SIGNAL'] },
  changes: [{ ruleId: 'r1', kind: 'update', before: mapRule('r1'), after: mapRule('r1') }],
  regression: { baselineScore: 80, candidateScore: 90, passed: true },
  baseVersion: 'abc1234',
  status: 'pending',
  ...overrides,
});

describe('hitlGateFor', () => {
  const cases: Array<[EvolutionActionKind, string]> = [
    ['cold-start-rule', 'H1'],
    ['entity-normalization', 'H2'],
    ['ground-truth', 'H3'],
    ['rule-evolution', 'H4'],
    ['gt-evolution', 'H4'],
    ['quarantine-arbitration', 'H5'],
    ['score-anomaly', 'H6'],
  ];

  it.each(cases)('maps %s to %s', (action, gate) => {
    expect(hitlGateFor(action)).toBe(gate);
  });
});

describe('computeRegression', () => {
  it('passes when the candidate improves on the baseline', () => {
    expect(computeRegression(80, 95).passed).toBe(true);
  });

  it('passes when the candidate ties the baseline', () => {
    expect(computeRegression(80, 80).passed).toBe(true);
  });

  it('fails when the candidate degrades the baseline', () => {
    expect(computeRegression(80, 70).passed).toBe(false);
  });
});

describe('isValidRuleChange', () => {
  it('accepts an add with only an after', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'add', after: mapRule('r1') };
    expect(isValidRuleChange(change)).toBe(true);
  });

  it('rejects an add that also carries a before', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'add', before: mapRule('r1'), after: mapRule('r1') };
    expect(isValidRuleChange(change)).toBe(false);
  });

  it('rejects an add without an after', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'add' };
    expect(isValidRuleChange(change)).toBe(false);
  });

  it('accepts a remove with only a before', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'remove', before: mapRule('r1') };
    expect(isValidRuleChange(change)).toBe(true);
  });

  it('rejects a remove without a before', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'remove' };
    expect(isValidRuleChange(change)).toBe(false);
  });

  it('rejects a remove that also carries an after', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'remove', before: mapRule('r1'), after: mapRule('r1') };
    expect(isValidRuleChange(change)).toBe(false);
  });

  it('accepts an update with matching before/after ids', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'update', before: mapRule('r1'), after: mapRule('r1') };
    expect(isValidRuleChange(change)).toBe(true);
  });

  it('rejects an update without a before', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'update', after: mapRule('r1') };
    expect(isValidRuleChange(change)).toBe(false);
  });

  it('rejects an update without an after', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'update', before: mapRule('r1') };
    expect(isValidRuleChange(change)).toBe(false);
  });

  it('rejects a change whose ruleId names a different rule than its payloads', () => {
    // A change carries the id twice: once as the target (`ruleId`) and once
    // inside the before/after rules. Nothing used to compare the two, so a
    // proposal could name rule `r1` while carrying an `r2` payload -- the
    // reviewer read one rule and an apply step would have touched the other.
    const add: RuleChange = { ruleId: 'r1', kind: 'add', after: mapRule('r2') };
    const remove: RuleChange = { ruleId: 'r1', kind: 'remove', before: mapRule('r2') };
    const update: RuleChange = { ruleId: 'r1', kind: 'update', before: mapRule('r2'), after: mapRule('r2') };
    expect(isValidRuleChange(add)).toBe(false);
    expect(isValidRuleChange(remove)).toBe(false);
    expect(isValidRuleChange(update)).toBe(false);
  });

  it('rejects an update whose before and after name different rules', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'update', before: mapRule('r1'), after: mapRule('r2') };
    expect(isValidRuleChange(change)).toBe(false);
  });

  it('rejects an update whose before/after ids diverge', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'update', before: mapRule('r1'), after: mapRule('r2') };
    expect(isValidRuleChange(change)).toBe(false);
  });
});

describe('buildEvolutionProposal', () => {
  it('assembles a pending proposal with a derived HITL gate and regression', () => {
    const proposal = buildEvolutionProposal({
      id: 'prop-1',
      layer: 'L1',
      action: 'rule-evolution',
      trigger: { source: 'gate', violationCodes: ['MISSING_SIGNAL'] },
      changes: [{ ruleId: 'r1', kind: 'update', before: mapRule('r1'), after: mapRule('r1') }],
      baselineScore: 80,
      candidateScore: 90,
      baseVersion: 'abc1234',
    });
    expect(proposal.hitlGate).toBe('H4');
    expect(proposal.status).toBe('pending');
    expect(proposal.regression).toEqual({ baselineScore: 80, candidateScore: 90, passed: true });
    expect(proposal.baseVersion).toBe('abc1234');
  });

  it('derives a failed regression when the candidate degrades', () => {
    const proposal = buildEvolutionProposal({
      id: 'prop-2',
      layer: 'L1',
      action: 'rule-evolution',
      trigger: { source: 'gate' },
      changes: [{ ruleId: 'r1', kind: 'add', after: mapRule('r1') }],
      baselineScore: 80,
      candidateScore: 70,
      baseVersion: 'abc1234',
    });
    expect(proposal.regression.passed).toBe(false);
  });
});

describe('triggerFromGateReport', () => {
  it('returns no codes when every gate passes', () => {
    const report: QualityGateReport = {
      caseId: 'case-001',
      irVersion: '2.0',
      gateRunId: 'run-1',
      runAt: '2026-09-09T00:00:00.000Z',
      results: [
        { gateId: 'G1', status: 'passed', violations: [] },
        { gateId: 'G2', status: 'passed', violations: [] },
      ],
      finalStatus: 'admitted',
    };
    expect(triggerFromGateReport(report)).toEqual({ source: 'gate', violationCodes: [] });
  });

  it('collects codes from failed and quarantined gates only', () => {
    const report: QualityGateReport = {
      caseId: 'case-001',
      irVersion: '2.0',
      gateRunId: 'run-1',
      runAt: '2026-09-09T00:00:00.000Z',
      results: [
        { gateId: 'G1', status: 'failed', violations: [{ code: 'MISSING_SIGNAL', message: 'x' }] },
        { gateId: 'G2', status: 'quarantined', violations: [{ code: 'DANGLING_EDGE', message: 'y' }] },
        { gateId: 'G3', status: 'passed', violations: [] },
      ],
      finalStatus: 'quarantined',
    };
    expect(triggerFromGateReport(report).violationCodes).toEqual(['MISSING_SIGNAL', 'DANGLING_EDGE']);
  });
});

describe('triggerFromScoreReport', () => {
  it('reports a positive delta when the score exceeds the baseline', () => {
    const report: ScoreReport = {
      target: 'aiops2025',
      passed: true,
      score: 92,
      structure: {
        target: 'aiops2025',
        passed: true,
        checks: [{ id: 'anomaly-type', passed: true, detail: 'seven of seven carry a type' }],
      },
      terms: { structure: { passed: 1, total: 1 } },
    };
    expect(triggerFromScoreReport(report, 80)).toEqual({ source: 'score', scoreDelta: 12 });
  });

  it('reports a negative delta when the score regresses', () => {
    const report: ScoreReport = {
      target: 'rca100',
      passed: false,
      score: 70,
      structure: {
        target: 'rca100',
        passed: false,
        checks: [{ id: 'case-present', passed: false, detail: 'found 0 case topology.json' }],
      },
      terms: { structure: { passed: 0, total: 1 } },
    };
    expect(triggerFromScoreReport(report, 80)).toEqual({ source: 'score', scoreDelta: -10 });
  });
});

describe('isSubmittable', () => {
  it('accepts a well-formed, regression-passing proposal', () => {
    expect(isSubmittable(validProposal())).toBe(true);
  });

  it('rejects a proposal whose regression failed', () => {
    expect(isSubmittable(validProposal({ regression: { baselineScore: 80, candidateScore: 70, passed: false } }))).toBe(false);
  });

  it('rejects a proposal with an empty base version', () => {
    expect(isSubmittable(validProposal({ baseVersion: '' }))).toBe(false);
  });

  it('rejects a proposal with no changes', () => {
    expect(isSubmittable(validProposal({ changes: [] }))).toBe(false);
  });

  it('rejects a proposal with a malformed change', () => {
    const bad: RuleChange = { ruleId: 'r1', kind: 'update', before: mapRule('r1') };
    expect(isSubmittable(validProposal({ changes: [bad] }))).toBe(false);
  });
});

describe('isProductionReady', () => {
  it('is ready only for an approved, submittable proposal', () => {
    expect(isProductionReady(validProposal({ status: 'approved' }))).toBe(true);
  });

  it('is not ready while pending', () => {
    expect(isProductionReady(validProposal({ status: 'pending' }))).toBe(false);
  });

  it('is not ready when rejected', () => {
    expect(isProductionReady(validProposal({ status: 'rejected' }))).toBe(false);
  });

  it('is not ready when approved but not submittable', () => {
    expect(
      isProductionReady(validProposal({ status: 'approved', regression: { baselineScore: 80, candidateScore: 70, passed: false } })),
    ).toBe(false);
  });
});

describe('approveProposal / rejectProposal', () => {
  it('approves a proposal and attaches an optional note', () => {
    expect(approveProposal(validProposal())).toMatchObject({ status: 'approved' });
    expect(approveProposal(validProposal(), 'ship it')).toMatchObject({ status: 'approved', note: 'ship it' });
  });

  it('rejects a proposal and attaches an optional note', () => {
    expect(rejectProposal(validProposal())).toMatchObject({ status: 'rejected' });
    expect(rejectProposal(validProposal(), 'regression gap')).toMatchObject({ status: 'rejected', note: 'regression gap' });
  });
});

describe('computeStaleCases', () => {
  it('marks affected cases stale when the regression failed', () => {
    const proposal = validProposal({ regression: { baselineScore: 80, candidateScore: 70, passed: false } });
    expect(computeStaleCases(['case-001', 'case-002'], proposal)).toEqual(['case-001', 'case-002']);
  });

  it('marks affected cases stale when the proposal was rejected', () => {
    const proposal = validProposal({ status: 'rejected' });
    expect(computeStaleCases(['case-001'], proposal)).toEqual(['case-001']);
  });

  it('returns nothing to roll back for an approved, passing proposal', () => {
    const proposal = validProposal({ status: 'approved' });
    expect(computeStaleCases(['case-001'], proposal)).toEqual([]);
  });
});

/**
 * `applyProposal` is the "takes effect" link of the evolution loop.
 *
 * Approval says a change may ship; it does not say the rule set still looks
 * like the one the proposal was reviewed against. The apply step therefore
 * re-checks every `before` against the rule set it is applied to, refuses a
 * proposal whose review no longer matches reality, and leaves the input array
 * untouched so a refused apply cannot half-write the caller's rules.
 */
describe('applyProposal', () => {
  const rules: TransformRule[] = [mapRule('r1', 's1'), mapRule('r2', 's2')];
  const approved = (changes: RuleChange[], overrides: Partial<EvolutionProposal> = {}): EvolutionProposal =>
    validProposal({ status: 'approved', changes, ...overrides });

  it('appends an added rule after the existing rules', () => {
    const change: RuleChange = { ruleId: 'r3', kind: 'add', after: mapRule('r3', 's3') };
    const next = applyProposal(approved([change]), rules);
    expect(next.map((rule) => rule.id)).toEqual(['r1', 'r2', 'r3']);
    expect(next[2]).toEqual(mapRule('r3', 's3'));
  });

  it('replaces an updated rule in place, keeping its position', () => {
    const after = mapRule('r1', 'renamed');
    const change: RuleChange = { ruleId: 'r1', kind: 'update', before: mapRule('r1', 's1'), after };
    const next = applyProposal(approved([change]), rules);
    expect(next.map((rule) => rule.id)).toEqual(['r1', 'r2']);
    expect(next[0]).toEqual(after);
  });

  it('removes a rule without reordering the rest', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'remove', before: mapRule('r1', 's1') };
    const next = applyProposal(approved([change]), rules);
    expect(next.map((rule) => rule.id)).toEqual(['r2']);
  });

  it('applies a mixed set of changes deterministically and leaves the input untouched', () => {
    const changes: RuleChange[] = [
      { ruleId: 'r3', kind: 'add', after: mapRule('r3', 's3') },
      { ruleId: 'r1', kind: 'remove', before: mapRule('r1', 's1') },
      { ruleId: 'r2', kind: 'update', before: mapRule('r2', 's2'), after: mapRule('r2', 's2-next') },
    ];
    const beforeIds = rules.map((rule) => rule.id);
    const first = applyProposal(approved(changes), rules);
    const second = applyProposal(approved(changes), rules);
    expect(first.map((rule) => rule.id)).toEqual(['r2', 'r3']);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(rules.map((rule) => rule.id)).toEqual(beforeIds);
  });

  it('compares a before by content, not by the order of its keys', () => {
    const reordered = Object.fromEntries(Object.entries(mapRule('r1', 's1')).reverse()) as unknown as TransformRule;
    const change: RuleChange = { ruleId: 'r1', kind: 'update', before: reordered, after: mapRule('r1', 's1-next') };
    const next = applyProposal(approved([change]), rules);
    expect(next[0]).toEqual(mapRule('r1', 's1-next'));
  });

  it('compares arrays and nulls inside a rule by content', () => {
    const before = { ...mapRule('r1', 's1'), note: null, tags: [{ b: 1, a: 2 }] } as unknown as TransformRule;
    const current = { ...mapRule('r1', 's1'), tags: [{ a: 2, b: 1 }], note: null } as unknown as TransformRule;
    const change: RuleChange = { ruleId: 'r1', kind: 'update', before, after: mapRule('r1', 's1-next') };
    const next = applyProposal(approved([change]), [current]);
    expect(next[0]).toEqual(mapRule('r1', 's1-next'));
  });

  it('refuses a pending proposal and names the status', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'remove', before: mapRule('r1', 's1') };
    expect(() => applyProposal(validProposal({ changes: [change] }), rules)).toThrow(
      /proposal 'prop-1' cannot be applied: status is pending/,
    );
  });

  it('refuses a rejected proposal', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'remove', before: mapRule('r1', 's1') };
    expect(() => applyProposal(validProposal({ status: 'rejected', changes: [change] }), rules)).toThrow(
      /cannot be applied: status is rejected/,
    );
  });

  it('refuses an approved proposal whose regression failed', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'remove', before: mapRule('r1', 's1') };
    expect(() =>
      applyProposal(
        validProposal({ status: 'approved', changes: [change], regression: { baselineScore: 80, candidateScore: 70, passed: false } }),
        rules,
      ),
    ).toThrow(/cannot be applied: its regression did not pass/);
  });

  it('refuses an approved proposal with no changes or no base version', () => {
    expect(() => applyProposal(validProposal({ status: 'approved', changes: [] }), rules)).toThrow(
      /cannot be applied: it carries no changes/,
    );
    expect(() => applyProposal(approved([{ ruleId: 'r1', kind: 'remove', before: mapRule('r1', 's1') }], { baseVersion: '' }), rules)).toThrow(
      /cannot be applied: it names no base version/,
    );
  });

  it('refuses an approved proposal carrying a malformed change', () => {
    const bad: RuleChange = { ruleId: 'r1', kind: 'add', before: mapRule('r1', 's1'), after: mapRule('r1', 's1') };
    expect(() => applyProposal(approved([bad]), rules)).toThrow(/cannot be applied: it carries a malformed rule change/);
  });

  it('refuses two changes that target the same rule', () => {
    const changes: RuleChange[] = [
      { ruleId: 'r3', kind: 'add', after: mapRule('r3', 's3') },
      { ruleId: 'r3', kind: 'update', before: mapRule('r3', 's3'), after: mapRule('r3', 's4') },
    ];
    expect(() => applyProposal(approved(changes), rules)).toThrow(/changes rule 'r3' more than once/);
  });

  it('refuses to add a rule the set already has', () => {
    const change: RuleChange = { ruleId: 'r1', kind: 'add', after: mapRule('r1', 's1') };
    expect(() => applyProposal(approved([change]), rules)).toThrow(/adds rule 'r1' but the rule set already has it/);
  });

  it('refuses to update or remove a rule the set lacks', () => {
    const update: RuleChange = { ruleId: 'r9', kind: 'update', before: mapRule('r9', 's9'), after: mapRule('r9', 's10') };
    const remove: RuleChange = { ruleId: 'r9', kind: 'remove', before: mapRule('r9', 's9') };
    expect(() => applyProposal(approved([update]), rules)).toThrow(/updates rule 'r9' but the rule set does not have it/);
    expect(() => applyProposal(approved([remove]), rules)).toThrow(/removes rule 'r9' but the rule set does not have it/);
  });

  it('refuses to update or remove a rule whose current form is not the reviewed before', () => {
    const update: RuleChange = { ruleId: 'r1', kind: 'update', before: mapRule('r1', 'stale'), after: mapRule('r1', 's2') };
    const remove: RuleChange = { ruleId: 'r1', kind: 'remove', before: mapRule('r1', 'stale') };
    expect(() => applyProposal(approved([update]), rules)).toThrow(
      /updates rule 'r1' against a before that is not the current rule/,
    );
    expect(() => applyProposal(approved([remove]), rules)).toThrow(
      /removes rule 'r1' against a before that is not the current rule/,
    );
  });

  it('refuses a rule set with a duplicate or empty rule id', () => {
    const change: RuleChange = { ruleId: 'r3', kind: 'add', after: mapRule('r3', 's3') };
    expect(() => applyProposal(approved([change]), [mapRule('r1', 's1'), mapRule('r1', 's2')])).toThrow(
      /rule set contains duplicate rule id 'r1'/,
    );
    expect(() => applyProposal(approved([change]), [{ ...mapRule('r1', 's1'), id: '' }])).toThrow(
      /rule set contains a rule with an empty rule id/,
    );
  });
});

/**
 * `staleMarkerFiles` carries rollback staleness onto the exported case tree.
 *
 * `computeStaleCases` answers which cases must re-run; that answer lived only on
 * stdout, so an exported directory could not tell a consumer that some of its
 * cases were stale. This test holds the marker shape, the refusal of paths that
 * leave the export root, and the fact that an approved, passing proposal marks
 * nothing.
 */
describe('staleMarkerFiles', () => {
  const written = {
    'case-001': 'RE2-order/order_cpu/1',
    'case-002': 'RE2-order/order_cpu/2',
    'case-003': 'RE2-order/order_cpu/3',
  };

  it('writes a marker into each exported stale case directory', () => {
    const out = staleMarkerFiles(written, ['case-001', 'case-002'], validProposal({ status: 'rejected' }));
    expect(Object.keys(out.files)).toEqual([
      `RE2-order/order_cpu/1/${STALE_MARKER_FILE}`,
      `RE2-order/order_cpu/2/${STALE_MARKER_FILE}`,
    ]);
    expect(out.files[`RE2-order/order_cpu/1/${STALE_MARKER_FILE}`]).toBe(
      JSON.stringify({ caseId: 'case-001', proposalId: 'prop-1', reason: 'rejected' }, null, 2) + '\n',
    );
    expect(out.unexported).toEqual([]);
  });

  it('names a failed regression as the reason when the proposal was not rejected', () => {
    const failed = validProposal({ regression: { baselineScore: 80, candidateScore: 70, passed: false } });
    const out = staleMarkerFiles(written, ['case-003'], failed);
    expect(JSON.parse(out.files[`RE2-order/order_cpu/3/${STALE_MARKER_FILE}`]!)).toEqual({
      caseId: 'case-003',
      proposalId: 'prop-1',
      reason: 'regression-failed',
    });
  });

  it('prefers rejected when a proposal was rejected and its regression also failed', () => {
    const both = validProposal({
      status: 'rejected',
      regression: { baselineScore: 80, candidateScore: 70, passed: false },
    });
    const out = staleMarkerFiles(written, ['case-001'], both);
    expect(JSON.parse(out.files[`RE2-order/order_cpu/1/${STALE_MARKER_FILE}`]!).reason).toBe('rejected');
  });

  it('marks nothing for an approved, passing proposal', () => {
    const out = staleMarkerFiles(written, ['case-001'], validProposal({ status: 'approved' }));
    expect(out).toEqual({ files: {}, unexported: [] });
  });

  it('marks a repeated stale case once', () => {
    const out = staleMarkerFiles(written, ['case-001', 'case-001'], validProposal({ status: 'rejected' }));
    expect(Object.keys(out.files)).toEqual([`RE2-order/order_cpu/1/${STALE_MARKER_FILE}`]);
    expect(out.unexported).toEqual([]);
  });

  it('reports a stale case that has no exported directory instead of inventing one', () => {
    const out = staleMarkerFiles(written, ['case-001', 'case-404'], validProposal({ status: 'rejected' }));
    expect(Object.keys(out.files)).toEqual([`RE2-order/order_cpu/1/${STALE_MARKER_FILE}`]);
    expect(out.unexported).toEqual(['case-404']);
  });

  it('rejects an exported directory that would escape the export root', () => {
    const rejected = validProposal({ status: 'rejected' });
    expect(() => staleMarkerFiles({ 'case-001': '../outside' }, ['case-001'], rejected)).toThrow(
      /must be a relative path inside the export root/,
    );
    expect(() => staleMarkerFiles({ 'case-001': '/absolute' }, ['case-001'], rejected)).toThrow(
      /must be a relative path inside the export root/,
    );
    expect(() => staleMarkerFiles({ 'case-001': '' }, ['case-001'], rejected)).toThrow(
      /must be a relative path inside the export root/,
    );
  });
});
