import { z } from 'zod';
import { isSubmittable, type EvolutionProposal } from '../evolution/proposal.js';
import type { FieldProvenance } from '../ir/types.js';
import { transformBatch } from '../transform/engine.js';
import type { SourceRecord, StrategyErrorCode, TransformRule } from '../transform/strategies.js';
import { TIME_LAYOUTS } from '../util/time.js';
import { escapeHtml } from './html.js';

/**
 * Mapping workbench (M4 / V1).
 *
 * The cold-start path generates transform rules from a sample of a data source
 * and hands them to a human for review (H1). The review needs three things that
 * live in different places today: which rules changed between two versions, what
 * those rules do to a sample of real rows, and which proposals a reviewer can
 * approve in one batch. This module answers all three without touching the
 * engine: the diff compares two rule sets, the preview calls the same
 * `transformBatch` production calls, and the batch decision calls the proposal
 * state machine rather than re-implementing it.
 *
 * Like every renderer in this directory the module is pure and IO-free.
 */

export interface RuleFieldChange {
  /** Field of the rule object; `kind` is included when the strategy changed. */
  field: string;
  /** JSON text of the value before the change; `null` when the field was absent. */
  before: string | null;
  /** JSON text of the value after the change; `null` when the field was absent. */
  after: string | null;
}

export type RuleDiffStatus = 'added' | 'removed' | 'changed' | 'unchanged';

export interface RuleDiffEntry {
  ruleId: string;
  status: RuleDiffStatus;
  /** Field-level changes; empty unless `status` is `changed`. */
  changes: RuleFieldChange[];
  before?: TransformRule;
  after?: TransformRule;
}

export interface RuleSetDiff {
  /** Sorted by rule id, so the same pair always renders the same table. */
  entries: RuleDiffEntry[];
  added: number;
  removed: number;
  changed: number;
  unchanged: number;
}

/** Byte-stable JSON, so object key order is never reported as a change. */
function stableJson(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function indexRules(rules: readonly TransformRule[], label: string): Map<string, TransformRule> {
  const byId = new Map<string, TransformRule>();
  for (const rule of rules) {
    if (rule.id === '') {
      throw new Error(`${label} rule set contains a rule with an empty rule id`);
    }
    if (byId.has(rule.id)) {
      throw new Error(`${label} rule set contains duplicate rule id '${rule.id}'`);
    }
    byId.set(rule.id, rule);
  }
  return byId;
}

/**
 * Field-level diff of two rule sets.
 *
 * Rules are matched by id, which is what quarantine records and provenance
 * already key on. An id cannot identify two rules at once, so a set carrying the
 * same id twice is refused rather than letting one shadow the other. An empty id
 * is refused for the same reason: nothing could refer to it.
 */
export function diffRuleSets(
  before: readonly TransformRule[],
  after: readonly TransformRule[],
): RuleSetDiff {
  const beforeRules = indexRules(before, 'before');
  const afterRules = indexRules(after, 'after');
  const ids = [...new Set([...beforeRules.keys(), ...afterRules.keys()])].sort();

  const entries: RuleDiffEntry[] = [];
  let added = 0;
  let removed = 0;
  let changed = 0;
  let unchanged = 0;

  for (const ruleId of ids) {
    const oldRule = beforeRules.get(ruleId);
    const newRule = afterRules.get(ruleId);
    if (oldRule === undefined) {
      entries.push({ ruleId, status: 'added', changes: [], after: newRule });
      added += 1;
      continue;
    }
    if (newRule === undefined) {
      entries.push({ ruleId, status: 'removed', changes: [], before: oldRule });
      removed += 1;
      continue;
    }

    const oldRecord = oldRule as unknown as Record<string, unknown>;
    const newRecord = newRule as unknown as Record<string, unknown>;
    const fields = [...new Set([...Object.keys(oldRecord), ...Object.keys(newRecord)])]
      .filter((field) => field !== 'id')
      .sort();

    const changes: RuleFieldChange[] = [];
    for (const field of fields) {
      const oldValue = oldRecord[field];
      const newValue = newRecord[field];
      if (oldValue === undefined && newValue === undefined) continue;
      const oldText = oldValue === undefined ? null : stableJson(oldValue);
      const newText = newValue === undefined ? null : stableJson(newValue);
      if (oldText !== newText) {
        changes.push({ field, before: oldText, after: newText });
      }
    }

    if (changes.length === 0) {
      entries.push({ ruleId, status: 'unchanged', changes: [], before: oldRule, after: newRule });
      unchanged += 1;
    } else {
      entries.push({ ruleId, status: 'changed', changes, before: oldRule, after: newRule });
      changed += 1;
    }
  }

  return { entries, added, removed, changed, unchanged };
}

export interface SamplePreviewFailure {
  ruleId: string;
  code: StrategyErrorCode;
  message: string;
}

export type SamplePreviewRow = SamplePreviewTransformedRow | SamplePreviewQuarantinedRow;

export interface SamplePreviewTransformedRow {
  recordId: string;
  outcome: 'transformed';
  record: SourceRecord;
  provenance: Record<string, FieldProvenance>;
}

export interface SamplePreviewQuarantinedRow {
  recordId: string;
  outcome: 'quarantined';
  failure: SamplePreviewFailure;
}

export interface SamplePreview {
  counts: { input: number; output: number; quarantine: number };
  idFieldMisses: number;
  duplicateIds: string[];
  /** Transformed rows first (engine order), then quarantined rows (engine order). */
  rows: SamplePreviewRow[];
}

/**
 * Run a rule set over a sample of rows, using the production engine.
 *
 * Calling `transformBatch` rather than a preview-only loop is the point: a
 * preview that disagreed with the engine would be a second implementation of
 * the rules. Ids, misses and duplicates are carried through unchanged for the
 * same reason.
 */
export function previewSamples(
  rules: readonly TransformRule[],
  samples: readonly SourceRecord[],
  options: { idField?: string } = {},
): SamplePreview {
  const result = transformBatch(
    [...samples],
    [...rules],
    options.idField === undefined ? {} : { idField: options.idField },
  );
  const rows: SamplePreviewRow[] = [
    ...result.outputs.map((output): SamplePreviewRow => ({
      recordId: output.recordId,
      outcome: 'transformed',
      record: output.record,
      provenance: output.provenance,
    })),
    ...result.quarantined.map((quarantine): SamplePreviewRow => ({
      recordId: quarantine.recordId,
      outcome: 'quarantined',
      failure: { ruleId: quarantine.ruleId, code: quarantine.code, message: quarantine.message },
    })),
  ];
  return {
    counts: result.counts,
    idFieldMisses: result.idFieldMisses,
    duplicateIds: result.duplicateIds,
    rows,
  };
}

export interface BatchApproveSkip {
  proposalId: string;
  reason: 'already-decided' | 'not-submittable';
}

export interface BatchApproveResult {
  /** Approved copies, in input order; the input proposals are not mutated. */
  approved: EvolutionProposal[];
  skipped: BatchApproveSkip[];
}

/**
 * Approve every pending, submittable proposal in one batch.
 *
 * The decision is a preview-safe copy: callers keep the returned proposals and
 * decide what to persist. A proposal failing the regression anchor cannot be
 * approved, and a decided proposal is not re-decided (its verdict is final), so
 * both are reported as skipped with the reason instead of failing the batch or
 * being silently dropped. Two entries sharing one id would make "which document
 * was approved" ambiguous, so that input is refused instead.
 */
export function batchApproveProposals(
  proposals: readonly EvolutionProposal[],
  note?: string,
): BatchApproveResult {
  const seen = new Set<string>();
  for (const proposal of proposals) {
    if (seen.has(proposal.id)) {
      throw new Error(`duplicate proposal id '${proposal.id}' in one batch`);
    }
    seen.add(proposal.id);
  }

  const approved: EvolutionProposal[] = [];
  const skipped: BatchApproveSkip[] = [];
  for (const proposal of proposals) {
    if (proposal.status !== 'pending') {
      skipped.push({ proposalId: proposal.id, reason: 'already-decided' });
      continue;
    }
    if (!isSubmittable(proposal)) {
      skipped.push({ proposalId: proposal.id, reason: 'not-submittable' });
      continue;
    }
    approved.push({ ...proposal, status: 'approved', ...(note === undefined ? {} : { note }) });
  }
  return { approved, skipped };
}

export interface MappingWorkbenchInput {
  title: string;
  before: readonly TransformRule[];
  after: readonly TransformRule[];
  samples: readonly SourceRecord[];
  idField?: string;
  proposals?: readonly EvolutionProposal[];
}

const STYLE =
  'body{font-family:system-ui,sans-serif;margin:2rem;color:#1a1a1a}'
  + 'table{border-collapse:collapse;margin:0.5rem 0 1.5rem;width:100%}'
  + 'th,td{border:1px solid #ddd;padding:0.4rem 0.6rem;text-align:left;vertical-align:top}'
  + 'th{background:#f4f4f4}'
  + '.ok{color:#0a7d33}.warn{color:#b36b00}.bad{color:#c0392b}'
  + '.empty{color:#999;font-style:italic}'
  + '.scope{color:#555;font-size:0.9rem}'
  + 'td code{white-space:pre-wrap;word-break:break-all}'
  + 'h1{border-bottom:2px solid #eee;padding-bottom:0.5rem}';

function text(value: string): string {
  return escapeHtml(value);
}

function codeCell(value: string | null): string {
  return value === null ? '—' : `<code>${escapeHtml(value)}</code>`;
}

/** Render a table whose rows are always non-empty; callers state the empty case themselves. */
function table(headers: string[], rows: string[]): string {
  const head = headers.map((h) => `<th>${h}</th>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function diffRows(diff: RuleSetDiff): string[] {
  const rows: string[] = [];
  for (const entry of diff.entries) {
    if (entry.status === 'changed') {
      for (const change of entry.changes) {
        rows.push(
          `<tr><td>${text(entry.ruleId)}</td><td class="warn">changed</td><td>${text(change.field)}</td>`
          + `<td>${codeCell(change.before)}</td><td>${codeCell(change.after)}</td></tr>`,
        );
      }
      continue;
    }
    if (entry.status === 'added') {
      rows.push(
        `<tr><td>${text(entry.ruleId)}</td><td class="ok">added</td><td>(whole rule)</td>`
        + `<td>—</td><td>${codeCell(stableJson(entry.after))}</td></tr>`,
      );
      continue;
    }
    if (entry.status === 'removed') {
      rows.push(
        `<tr><td>${text(entry.ruleId)}</td><td class="bad">removed</td><td>(whole rule)</td>`
        + `<td>${codeCell(stableJson(entry.before))}</td><td>—</td></tr>`,
      );
      continue;
    }
    rows.push(`<tr><td>${text(entry.ruleId)}</td><td class="ok">unchanged</td><td>—</td><td>—</td><td>—</td></tr>`);
  }
  return rows;
}

function previewTable(preview: SamplePreview): string[] {
  return preview.rows.map((row) => {
    const detail = row.outcome === 'transformed'
      ? `<code>${escapeHtml(stableJson(row.record))}</code>`
      : `${text(row.failure.code)} in rule ${text(row.failure.ruleId)} — ${text(row.failure.message)}`;
    const cls = row.outcome === 'transformed' ? 'ok' : 'bad';
    return `<tr><td>${text(row.recordId)}</td><td class="${cls}">${row.outcome}</td><td>${detail}</td></tr>`;
  });
}

function previewCounts(preview: SamplePreview): string {
  const parts = [`${preview.counts.input} in, ${preview.counts.output} out, ${preview.counts.quarantine} quarantined`];
  if (preview.idFieldMisses > 0) parts.push(`${preview.idFieldMisses} id miss(es)`);
  if (preview.duplicateIds.length > 0) {
    parts.push(`duplicate ids: ${preview.duplicateIds.map((id) => text(id)).join(', ')}`);
  }
  return parts.join(' · ');
}

function batchOutcome(proposal: EvolutionProposal): string {
  if (proposal.status !== 'pending') return 'skip: already decided';
  if (!isSubmittable(proposal)) return 'skip: not submittable';
  return 'would approve';
}

function proposalRows(proposals: readonly EvolutionProposal[]): string[] {
  return proposals.map((proposal) => {
    const outcome = batchOutcome(proposal);
    const cls = outcome === 'would approve' ? 'ok' : 'warn';
    return `<tr><td>${text(proposal.id)}</td><td>${text(proposal.hitlGate)}</td>`
      + `<td>${text(proposal.status)}</td><td>${proposal.changes.length}</td>`
      + `<td class="${cls}">${text(outcome)}</td></tr>`;
  });
}

/**
 * Render the V1 mapping workbench as a self-contained HTML page.
 *
 * Every value that came from a rule, a sample or a proposal is escaped before
 * interpolation; the JSON cells keep their quotes readable inside `<code>`.
 */
export function renderMappingWorkbench(input: MappingWorkbenchInput): string {
  const diff = diffRuleSets(input.before, input.after);
  const beforePreview = previewSamples(input.before, input.samples, input.idField === undefined ? {} : { idField: input.idField });
  const afterPreview = previewSamples(input.after, input.samples, input.idField === undefined ? {} : { idField: input.idField });
  const proposals = input.proposals ?? [];
  const sections: string[] = [];

  sections.push(
    `<p class="scope">${input.before.length} rule(s) before, ${input.after.length} rule(s) after: `
    + `${diff.added} added, ${diff.removed} removed, ${diff.changed} changed, ${diff.unchanged} unchanged. `
    + `${input.samples.length} sample(s) previewed.</p>`,
  );

  sections.push('<section><h2>Rule diff</h2>');
  if (diff.entries.length === 0) {
    sections.push('<p class="empty">No rule to compare.</p>');
  } else {
    sections.push(table(['Rule', 'Status', 'Field', 'Before', 'After'], diffRows(diff)));
  }
  sections.push('</section>');

  sections.push('<section><h2>Sample preview</h2>');
  if (input.samples.length === 0) {
    sections.push('<p class="empty">No sample supplied.</p>');
  } else {
    sections.push(`<p class="scope">Before: ${previewCounts(beforePreview)}</p>`);
    sections.push(table(['Sample', 'Outcome', 'Detail'], previewTable(beforePreview)));
    sections.push(`<p class="scope">After: ${previewCounts(afterPreview)}</p>`);
    sections.push(table(['Sample', 'Outcome', 'Detail'], previewTable(afterPreview)));
  }
  sections.push('</section>');

  sections.push('<section><h2>Batch approval</h2>');
  if (proposals.length === 0) {
    sections.push('<p class="empty">No proposal supplied.</p>');
  } else {
    sections.push(table(['Proposal', 'Gate', 'Status', 'Changes', 'Batch outcome'], proposalRows(proposals)));
  }
  sections.push('</section>');

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${escapeHtml(input.title)}</title>`,
    `<style>${STYLE}</style>`,
    '</head>',
    '<body>',
    `<h1>${escapeHtml(input.title)}</h1>`,
    sections.join('\n'),
    '</body>',
    '</html>',
  ].join('\n');
}

const RULE_SCHEMA: z.ZodType<TransformRule> = z.discriminatedUnion('kind', [
  z
    .object({
      id: z.string(),
      kind: z.literal('time'),
      from: z.string(),
      to: z.string().optional(),
      layout: z.enum(TIME_LAYOUTS),
      assumeOffsetMinutes: z.number().optional(),
      emitOffsetTo: z.string().optional(),
    })
    .strict(),
  z
    .object({
      id: z.string(),
      kind: z.literal('unit'),
      from: z.string(),
      to: z.string().optional(),
      fromUnit: z.string(),
      toUnit: z.string(),
    })
    .strict(),
  z
    .object({
      id: z.string(),
      kind: z.literal('map'),
      from: z.string(),
      to: z.string().optional(),
      mapping: z.record(z.string(), z.string()),
      default: z.string().optional(),
    })
    .strict(),
  z
    .object({
      id: z.string(),
      kind: z.literal('regex'),
      from: z.string(),
      pattern: z.string(),
      emit: z.record(z.string(), z.string()),
    })
    .strict(),
  z
    .object({
      id: z.string(),
      kind: z.literal('template'),
      from: z.string(),
      templates: z.record(z.string(), z.string()),
      toTemplateId: z.string().optional(),
      toParams: z.string().optional(),
    })
    .strict(),
  z
    .object({
      id: z.string(),
      kind: z.literal('lookup'),
      from: z.string(),
      to: z.string(),
      table: z.record(z.string(), z.string()),
      default: z.string().optional(),
    })
    .strict(),
  z
    .object({
      id: z.string(),
      kind: z.literal('expr'),
      to: z.string(),
      expression: z.string(),
    })
    .strict(),
]);

const CHANGE_SCHEMA = z
  .object({
    ruleId: z.string(),
    kind: z.enum(['add', 'update', 'remove']),
    before: RULE_SCHEMA.optional(),
    after: RULE_SCHEMA.optional(),
  })
  .strict();

const PROPOSAL_SCHEMA = z
  .object({
    id: z.string(),
    layer: z.enum(['L1', 'L2', 'L3']),
    hitlGate: z.enum(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']),
    trigger: z
      .object({
        source: z.enum(['gate', 'score']),
        violationCodes: z.array(z.string()).optional(),
        scoreDelta: z.number().optional(),
      })
      .strict(),
    changes: z.array(CHANGE_SCHEMA),
    regression: z
      .object({
        baselineScore: z.number(),
        candidateScore: z.number(),
        passed: z.boolean(),
      })
      .strict(),
    baseVersion: z.string(),
    status: z.enum(['pending', 'approved', 'rejected']),
    note: z.string().optional(),
  })
  .strict();

function describeInvalid(label: string, error: z.ZodError): string {
  const issue = error.issues[0]!;
  const path = issue.path.length === 0 ? '(root)' : issue.path.join('.');
  return `invalid ${label} at ${path}: ${issue.message}`;
}

/** Validate a decoded rule list; a malformed rule is refused with its field path. */
export function parseRuleSet(value: unknown): TransformRule[] {
  const parsed = z.array(RULE_SCHEMA).safeParse(value);
  if (!parsed.success) throw new Error(describeInvalid('rule set', parsed.error));
  return parsed.data;
}

/** Validate a decoded sample list as an array of source records. */
export function parseSamples(value: unknown): SourceRecord[] {
  const parsed = z.array(z.record(z.string(), z.unknown())).safeParse(value);
  if (!parsed.success) throw new Error(describeInvalid('sample list', parsed.error));
  return parsed.data;
}

/** Validate a decoded proposal list as an array of evolution proposals. */
export function parseProposals(value: unknown): EvolutionProposal[] {
  const parsed = z.array(PROPOSAL_SCHEMA).safeParse(value);
  if (!parsed.success) throw new Error(describeInvalid('proposal list', parsed.error));
  return parsed.data;
}
