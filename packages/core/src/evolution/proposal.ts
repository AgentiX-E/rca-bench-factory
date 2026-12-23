import type { QualityGateReport } from '../ir/types.js';
import type { ScoreReport } from '../score/score.js';
import type { TransformRule } from '../transform/strategies.js';
import { hitlGateFor, type EvolutionActionKind, type HitlGate, type HitlStatus } from './hitl.js';

/**
 * Self-evolution proposal core.
 *
 * The engine never mutates production rules or ground truth automatically. It
 * only *proposes* a change, requires an external regression anchor and an HITL
 * approval, and rolls back (marking affected cases stale) when the regression or
 * the review fails. The three non-negotiable red lines from the technical plan
 * (§9.3) are modelled here as pure, testable predicates:
 *   1. every change carries a diff-able base version and before/after rule pair;
 *   2. an unapproved proposal is never production-ready;
 *   3. a failed/rejected proposal marks its affected cases stale for re-run.
 */

/** Evolution layers. L4 (agent rewriting itself) is explicitly out of scope. */
export type EvolutionLayer = 'L1' | 'L2' | 'L3';

export type RuleChangeKind = 'add' | 'update' | 'remove';

export interface RuleChange {
  ruleId: string;
  kind: RuleChangeKind;
  /** Present for `update` and `remove`. */
  before?: TransformRule;
  /** Present for `add` and `update`. */
  after?: TransformRule;
}

export interface EvolutionTrigger {
  source: 'gate' | 'score';
  /** Violation codes that triggered the proposal (gate source). */
  violationCodes?: string[];
  /** Score delta vs baseline (score source). */
  scoreDelta?: number;
}

export interface RegressionResult {
  baselineScore: number;
  candidateScore: number;
  passed: boolean;
}

export interface EvolutionProposal {
  id: string;
  layer: EvolutionLayer;
  hitlGate: HitlGate;
  trigger: EvolutionTrigger;
  changes: RuleChange[];
  regression: RegressionResult;
  /** Git base the proposal was derived from (red line 1: diff-able, revertible). */
  baseVersion: string;
  status: HitlStatus;
  /** Optional reviewer note. */
  note?: string;
}

export interface BuildProposalInput {
  id: string;
  layer: EvolutionLayer;
  action: EvolutionActionKind;
  trigger: EvolutionTrigger;
  changes: RuleChange[];
  baselineScore: number;
  candidateScore: number;
  baseVersion: string;
}

/**
 * Derive a regression verdict from the external anchor scores. `passed` requires
 * the candidate to be no worse than the baseline - the engine may not degrade
 * production quality behind a "reasonable" excuse.
 */
export function computeRegression(baselineScore: number, candidateScore: number): RegressionResult {
  return { baselineScore, candidateScore, passed: candidateScore >= baselineScore };
}

/**
 * A change is structurally diff-able only when its before/after pair matches its
 * kind: `add` has only an after, `remove` has only a before, and `update` has
 * both pointing at the same rule id. Every payload must also name the rule the
 * change itself targets - a change that names `r1` while carrying an `r2` rule
 * would have a reviewer read one rule and an apply step touch the other.
 */
export function isValidRuleChange(change: RuleChange): boolean {
  if (change.kind === 'add') {
    return change.before === undefined && change.after !== undefined && change.after.id === change.ruleId;
  }
  if (change.kind === 'remove') {
    return change.before !== undefined && change.after === undefined && change.before.id === change.ruleId;
  }
  // 'update'
  return (
    change.before !== undefined &&
    change.after !== undefined &&
    change.before.id === change.after.id &&
    change.before.id === change.ruleId
  );
}

/** Assemble a pending proposal; its HITL gate is derived from the action kind. */
export function buildEvolutionProposal(input: BuildProposalInput): EvolutionProposal {
  return {
    id: input.id,
    layer: input.layer,
    hitlGate: hitlGateFor(input.action),
    trigger: input.trigger,
    changes: input.changes,
    regression: computeRegression(input.baselineScore, input.candidateScore),
    baseVersion: input.baseVersion,
    status: 'pending',
  };
}

/** Extract the evolution trigger from a quality-gate report (failed/quarantined gates only). */
export function triggerFromGateReport(report: QualityGateReport): EvolutionTrigger {
  const violationCodes = report.results
    .filter((r) => r.status !== 'passed')
    .flatMap((r) => r.violations.map((v) => v.code));
  return { source: 'gate', violationCodes };
}

/** Extract the evolution trigger from a score report, as a delta vs a baseline score. */
export function triggerFromScoreReport(report: ScoreReport, baselineScore: number): EvolutionTrigger {
  return { source: 'score', scoreDelta: report.score - baselineScore };
}

/**
 * A proposal is submittable for review only when its regression passed, it carries
 * a non-empty base version and at least one well-formed change. Regression is the
 * external anchor - a proposal that degrades quality cannot even reach review.
 */
export function isSubmittable(proposal: EvolutionProposal): boolean {
  return (
    proposal.regression.passed &&
    proposal.baseVersion !== '' &&
    proposal.changes.length > 0 &&
    proposal.changes.every(isValidRuleChange)
  );
}

/**
 * Red line 2: a proposal is production-ready only when it is approved AND
 * submittable. An unapproved (or regression-failing) proposal must never drive a
 * production export - this is enforced by a predicate, not a convention.
 */
export function isProductionReady(proposal: EvolutionProposal): boolean {
  return proposal.status === 'approved' && isSubmittable(proposal);
}

/**
 * Refuse to decide a proposal that already carries a verdict.
 *
 * A HITL decision is a one-way transition, so it has to be guarded like one. The
 * proposal document is the *only* record of a review - the CLI reads one file
 * and writes another, and the reviewer's reasoning exists nowhere else - so a
 * second command used to replace the first verdict and its note outright:
 *
 *     approve --note "looks good"    -> approved, "looks good"
 *     reject  --note "changed mind"  -> rejected, "changed mind"
 *
 * with nothing in the second document saying the proposal had ever been
 * approved. That is worse than a lost note. An approved proposal may already
 * have been acted on, so re-deciding it silently *retracts a granted approval*
 * while leaving behind no evidence that one was ever given - and re-approving
 * erases the reviewer whose judgement actually allowed the change, while the
 * status still reads `approved`.
 *
 * Rejection is therefore deliberately not a repair path: a proposal whose
 * verdict was wrong is superseded by a new proposal, which keeps both decisions
 * in the record. Refusing here is what makes the audit trail trustworthy,
 * because it guarantees the note in front of you is the note that decided it.
 *
 * The thrown message names the verdict that stands rather than the one that was
 * requested, since "what is the state, then?" is the operator's next question.
 */
function assertUndecided(proposal: EvolutionProposal): void {
  if (proposal.status !== 'pending') {
    throw new Error(
      `proposal '${proposal.id}' is already ${proposal.status}; a HITL decision is final - submit a new proposal to supersede it`,
    );
  }
}

/** Approve a proposal, optionally with a reviewer note. Fails if already decided. */
export function approveProposal(proposal: EvolutionProposal, note?: string): EvolutionProposal {
  assertUndecided(proposal);
  return { ...proposal, status: 'approved', ...(note !== undefined ? { note } : {}) };
}

/** Reject a proposal, optionally with a reviewer note. Fails if already decided. */
export function rejectProposal(proposal: EvolutionProposal, note?: string): EvolutionProposal {
  assertUndecided(proposal);
  return { ...proposal, status: 'rejected', ...(note !== undefined ? { note } : {}) };
}

/**
 * Red line 3: when an evolution fails (regression did not pass) or is rejected,
 * every affected case is marked stale and forced to re-run. A successful approved
 * proposal returns nothing to roll back.
 */
export function computeStaleCases(affectedCases: string[], proposal: EvolutionProposal): string[] {
  const rolledBack = !proposal.regression.passed || proposal.status === 'rejected';
  return rolledBack ? affectedCases : [];
}

/**
 * Canonical JSON text of a rule, with object keys sorted at every depth.
 *
 * A `before` rule may have travelled through a JSON file (or a diff) whose key
 * order differs from the one in the rule set; the same rule must still compare
 * equal, while two different rules must never collide.
 */
function canonicalRule(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalRule).join(',')}]`;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalRule(record[key])}`).join(',')}}`;
  }
  return String(JSON.stringify(value));
}

/** Index a rule set by id, refusing the two shapes that cannot be keyed. */
function indexRuleSet(rules: readonly TransformRule[]): Map<string, TransformRule> {
  const byId = new Map<string, TransformRule>();
  for (const rule of rules) {
    if (rule.id === '') {
      throw new Error('rule set contains a rule with an empty rule id');
    }
    if (byId.has(rule.id)) {
      throw new Error(`rule set contains duplicate rule id '${rule.id}'`);
    }
    byId.set(rule.id, rule);
  }
  return byId;
}

/** Why a proposal may not take effect, or `undefined` when it may. */
function whyNotApplicable(proposal: EvolutionProposal): string | undefined {
  if (proposal.status !== 'approved') return `status is ${proposal.status}`;
  if (!proposal.regression.passed) return 'its regression did not pass';
  if (proposal.baseVersion === '') return 'it names no base version';
  if (proposal.changes.length === 0) return 'it carries no changes';
  if (!proposal.changes.every(isValidRuleChange)) return 'it carries a malformed rule change';
  return undefined;
}

/**
 * Apply an approved proposal to a rule set, returning the next rule set.
 *
 * This is the link between "approved" and "takes effect". Approval is necessary
 * but not sufficient: the rule set may have moved since the proposal was
 * reviewed, so every `before` is checked against the current rule before a
 * change is applied. A conflict refuses the whole application - nothing is
 * partial - and the input array is never mutated.
 *
 * Ordering is deterministic: an update replaces a rule in place, a remove
 * deletes it, and an add appends in the order the proposal lists it. Two
 * changes to the same rule are refused because the first would win silently and
 * the review could not say which shape shipped.
 */
export function applyProposal(proposal: EvolutionProposal, rules: readonly TransformRule[]): TransformRule[] {
  const refusal = whyNotApplicable(proposal);
  if (refusal !== undefined) {
    throw new Error(
      `proposal '${proposal.id}' cannot be applied: ${refusal}; only an approved, passing proposal takes effect`,
    );
  }
  const byId = indexRuleSet(rules);

  const targets = new Set<string>();
  for (const change of proposal.changes) {
    if (targets.has(change.ruleId)) {
      throw new Error(`proposal '${proposal.id}' changes rule '${change.ruleId}' more than once`);
    }
    targets.add(change.ruleId);
  }

  for (const change of proposal.changes) {
    const current = byId.get(change.ruleId);
    if (change.kind === 'add') {
      if (current !== undefined) {
        throw new Error(
          `proposal '${proposal.id}' adds rule '${change.ruleId}' but the rule set already has it`,
        );
      }
      byId.set(change.ruleId, change.after as TransformRule);
      continue;
    }
    const verb = change.kind === 'update' ? 'updates' : 'removes';
    if (current === undefined) {
      throw new Error(`proposal '${proposal.id}' ${verb} rule '${change.ruleId}' but the rule set does not have it`);
    }
    if (canonicalRule(current) !== canonicalRule(change.before)) {
      throw new Error(
        `proposal '${proposal.id}' ${verb} rule '${change.ruleId}' against a before that is not the current rule`,
      );
    }
    if (change.kind === 'update') {
      byId.set(change.ruleId, change.after as TransformRule);
    } else {
      byId.delete(change.ruleId);
    }
  }
  return [...byId.values()];
}

/** File name written into an exported case directory to mark it stale. */
export const STALE_MARKER_FILE = 'STALE.json';

/** Why an exported case was marked stale. */
export type StaleReason = 'rejected' | 'regression-failed';

/** Marker files to write under an export root, and the stale cases it lacks. */
export interface StaleMarkerResult {
  /** Relative export path -> marker content, one entry per exported stale case. */
  files: Record<string, string>;
  /** Stale case ids that the export mapping does not place anywhere. */
  unexported: string[];
}

/**
 * Turn rollback staleness into marker files under an export tree.
 *
 * Red line 3 says a failed or rejected proposal marks its affected cases stale
 * for re-run. `computeStaleCases` answers *which* cases; this answers *where*
 * that answer is written. The mapping from case id to exported directory is the
 * exporter's own `written` map rather than a path re-derived here, and a stale
 * case the export never placed is reported in `unexported` instead of receiving
 * an invented location.
 *
 * A directory must stay inside the export root: an empty path, an absolute path
 * or one carrying a `..` segment is refused before any marker is formed, because
 * `join(outDir, directory)` would otherwise write outside the tree the caller
 * named. The marker content is deterministic -- no clock, no run-specific value
 * -- so re-running the command against the same proposal produces the same bytes.
 */
export function staleMarkerFiles(
  written: Readonly<Record<string, string>>,
  affectedCases: readonly string[],
  proposal: EvolutionProposal,
): StaleMarkerResult {
  const stale = computeStaleCases([...affectedCases], proposal);
  const reason: StaleReason = proposal.status === 'rejected' ? 'rejected' : 'regression-failed';
  const files: Record<string, string> = {};
  const unexported: string[] = [];
  const seen = new Set<string>();
  for (const caseId of stale) {
    if (seen.has(caseId)) continue;
    seen.add(caseId);
    const directory = written[caseId];
    if (directory === undefined) {
      unexported.push(caseId);
      continue;
    }
    if (
      directory === ''
      || directory.startsWith('/')
      || directory.includes('\\')
      || directory.split('/').includes('..')
    ) {
      throw new Error(
        `exported directory for case '${caseId}' must be a relative path inside the export root; got '${directory}'`,
      );
    }
    files[`${directory}/${STALE_MARKER_FILE}`] =
      JSON.stringify({ caseId, proposalId: proposal.id, reason }, null, 2) + '\n';
  }
  return { files, unexported };
}
