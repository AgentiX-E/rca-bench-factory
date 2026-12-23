import { z } from 'zod';
import { isoUtcToEpochMs, parseTimestamp } from '../util/time.js';
import { escapeHtml } from './html.js';

/**
 * GT annotation workbench (M4 / V2).
 *
 * The annotation workbench is the H3 human gate: an annotator reads a case
 * across every modality on one aligned axis, edits the causal chain and its
 * evidence checkpoints, and two annotators' independent answers are checked
 * for agreement. This module is the pure core of that surface. It does three
 * things and invents no fourth:
 *
 * 1. `alignTimeline` puts metrics, log density, spans, events and alerts on
 *    one window so a reader can see which modality moved first. It refuses a
 *    reading that cannot be placed on the axis instead of clamping it, because
 *    a clamped point tells a reader something happened at the edge of the
 *    window that did not.
 * 2. `checkAnnotationDraft` validates the two editable layers -- the causal
 *    chain and the evidence checkpoints -- against the case's own entities.
 *    Every refusal names the field it is about.
 * 3. `cohenKappa` measures agreement between two annotators over categorical
 *    labels, excluding abstentions and stating when kappa is undefined
 *    instead of printing a number formula produced from a degenerate table.
 *
 * Like every renderer in this directory the module is pure and IO-free. The
 * document is parsed with strict schemas so a typo is refused with its path.
 */

export const CHECKPOINT_COMPARATORS = ['==', '!=', '>=', '<=', '>', '<'] as const;

export type CheckpointComparator = (typeof CHECKPOINT_COMPARATORS)[number];

export interface AnnotationTimelineWindow {
  start: string;
  inject: string;
  end: string;
}

export interface TimelineMetricPoint {
  at: string;
  value: number;
}

export interface TimelineMetric {
  id: string;
  entityRef: string;
  unit: string;
  points: TimelineMetricPoint[];
}

export interface TimelineLogBin {
  at: string;
  count: number;
}

export interface TimelineSpan {
  id: string;
  entityRef: string;
  name: string;
  start: string;
  end: string;
}

export interface TimelineMark {
  at: string;
  entityRef: string;
  label: string;
}

export interface AnnotationTimeline {
  window: AnnotationTimelineWindow;
  metrics: TimelineMetric[];
  logs: TimelineLogBin[];
  spans: TimelineSpan[];
  events: TimelineMark[];
  alerts: TimelineMark[];
}

export interface AnnotationCheckpoint {
  id: string;
  entityRef: string;
  expression: string;
  comparator: CheckpointComparator;
  value: number;
  unit: string;
  description: string;
}

export interface AnnotationChainStep {
  step: number;
  fromEntityId: string;
  toEntityId: string;
  mechanism: string;
  evidenceRefs: string[];
}

export interface AnnotationDraft {
  rootCauseEntityId: string;
  chain: AnnotationChainStep[];
  checkpoints: AnnotationCheckpoint[];
}

export interface AnnotationCase {
  caseId: string;
  /** Entity ids the case's graph carries; every reference resolves against this list. */
  entities: string[];
  timeline: AnnotationTimeline;
  draft: AnnotationDraft;
}

export interface AgreementItem {
  caseId: string;
  /** `null` when the first annotator abstained. */
  first: string | null;
  /** `null` when the second annotator abstained. */
  second: string | null;
}

export interface DualAnnotation {
  annotators: [string, string];
  items: AgreementItem[];
}

export interface AnnotationWorkbenchDocument {
  cases: AnnotationCase[];
  agreement?: DualAnnotation;
}

export interface AnnotationWorkbenchInput extends AnnotationWorkbenchDocument {
  title: string;
}

export type AnnotationIssueCode =
  | 'EMPTY_CHAIN'
  | 'STEP_SEQUENCE'
  | 'UNKNOWN_ROOT'
  | 'UNKNOWN_CHAIN_ENTITY'
  | 'EMPTY_MECHANISM'
  | 'STEP_WITHOUT_EVIDENCE'
  | 'UNKNOWN_EVIDENCE_REF'
  | 'DISCONNECTED_CHAIN'
  | 'ROOT_OFF_CHAIN'
  | 'DUPLICATE_CHECKPOINT'
  | 'EMPTY_CHECKPOINT_ID'
  | 'UNKNOWN_CHECKPOINT_ENTITY'
  | 'EMPTY_EXPRESSION'
  | 'NON_FINITE_VALUE'
  | 'EMPTY_UNIT'
  | 'EMPTY_DESCRIPTION'
  | 'UNCITED_CHECKPOINT';

export interface AnnotationIssue {
  code: AnnotationIssueCode;
  /** The field path the finding is about, in the form a reader can grep for. */
  where: string;
  message: string;
}

/**
 * Validate the editable layers of one annotation draft against its entities.
 *
 * A finding list rather than a boolean: the editor highlights fields, so every
 * finding carries the path it is about. An empty list means the chain is
 * numbered from one without gaps, every step connects to the previous one,
 * every endpoint and checkpoint entity resolves, every step cites at least one
 * declared checkpoint, every checkpoint is cited, and the root cause appears
 * somewhere on the chain.
 */
export function checkAnnotationDraft(draft: AnnotationDraft, entities: readonly string[]): AnnotationIssue[] {
  const issues: AnnotationIssue[] = [];
  const knownEntities = new Set(entities);

  if (!knownEntities.has(draft.rootCauseEntityId)) {
    issues.push({
      code: 'UNKNOWN_ROOT',
      where: 'rootCauseEntityId',
      message: `root cause '${draft.rootCauseEntityId}' resolves to no entity`,
    });
  }

  const knownCheckpoints = new Set<string>();
  draft.checkpoints.forEach((checkpoint, index) => {
    if (checkpoint.id.trim() === '') {
      issues.push({
        code: 'EMPTY_CHECKPOINT_ID',
        where: `checkpoints[${index}].id`,
        message: 'checkpoint id is empty',
      });
      return;
    }
    if (knownCheckpoints.has(checkpoint.id)) {
      issues.push({
        code: 'DUPLICATE_CHECKPOINT',
        where: `checkpoints[${index}].id`,
        message: `checkpoint id '${checkpoint.id}' is declared more than once`,
      });
      return;
    }
    knownCheckpoints.add(checkpoint.id);
    const where = `checkpoints[${index}]`;
    if (!knownEntities.has(checkpoint.entityRef)) {
      issues.push({
        code: 'UNKNOWN_CHECKPOINT_ENTITY',
        where: `${where}.entityRef`,
        message: `checkpoint '${checkpoint.id}' names entity '${checkpoint.entityRef}', which resolves to no entity`,
      });
    }
    if (checkpoint.expression.trim() === '') {
      issues.push({
        code: 'EMPTY_EXPRESSION',
        where: `${where}.expression`,
        message: `checkpoint '${checkpoint.id}' has no expression`,
      });
    }
    if (!Number.isFinite(checkpoint.value)) {
      issues.push({
        code: 'NON_FINITE_VALUE',
        where: `${where}.value`,
        message: `checkpoint '${checkpoint.id}' has a non-finite value`,
      });
    }
    if (checkpoint.unit.trim() === '') {
      issues.push({
        code: 'EMPTY_UNIT',
        where: `${where}.unit`,
        message: `checkpoint '${checkpoint.id}' has no unit`,
      });
    }
    if (checkpoint.description.trim() === '') {
      issues.push({
        code: 'EMPTY_DESCRIPTION',
        where: `${where}.description`,
        message: `checkpoint '${checkpoint.id}' has no description`,
      });
    }
  });

  if (draft.chain.length === 0) {
    issues.push({ code: 'EMPTY_CHAIN', where: 'chain', message: 'no causal step is recorded' });
  }

  const cited = new Set<string>();
  const visited = new Set<string>();
  draft.chain.forEach((step, index) => {
    const where = `chain[${index}]`;
    const expected = index + 1;
    if (step.step !== expected) {
      issues.push({
        code: 'STEP_SEQUENCE',
        where: `${where}.step`,
        message: `step must be numbered ${expected}; got ${step.step}`,
      });
    }
    if (!knownEntities.has(step.fromEntityId)) {
      issues.push({
        code: 'UNKNOWN_CHAIN_ENTITY',
        where: `${where}.fromEntityId`,
        message: `from entity '${step.fromEntityId}' resolves to no entity`,
      });
    }
    if (!knownEntities.has(step.toEntityId)) {
      issues.push({
        code: 'UNKNOWN_CHAIN_ENTITY',
        where: `${where}.toEntityId`,
        message: `to entity '${step.toEntityId}' resolves to no entity`,
      });
    }
    visited.add(step.fromEntityId);
    visited.add(step.toEntityId);
    if (step.mechanism.trim() === '') {
      issues.push({
        code: 'EMPTY_MECHANISM',
        where: `${where}.mechanism`,
        message: `step ${expected} has no mechanism`,
      });
    }
    if (step.evidenceRefs.length === 0) {
      issues.push({
        code: 'STEP_WITHOUT_EVIDENCE',
        where: `${where}.evidenceRefs`,
        message: `step ${expected} cites no evidence checkpoint`,
      });
    }
    step.evidenceRefs.forEach((ref, refIndex) => {
      if (!knownCheckpoints.has(ref)) {
        issues.push({
          code: 'UNKNOWN_EVIDENCE_REF',
          where: `${where}.evidenceRefs[${refIndex}]`,
          message: `evidence ref '${ref}' names no checkpoint`,
        });
      } else {
        cited.add(ref);
      }
    });
    if (index > 0) {
      const previous = draft.chain[index - 1]!;
      if (step.fromEntityId !== previous.toEntityId) {
        issues.push({
          code: 'DISCONNECTED_CHAIN',
          where: `${where}.fromEntityId`,
          message: `step ${expected} starts at '${step.fromEntityId}' but step ${index} ends at '${previous.toEntityId}'`,
        });
      }
    }
  });

  if (
    draft.chain.length > 0 &&
    knownEntities.has(draft.rootCauseEntityId) &&
    !visited.has(draft.rootCauseEntityId)
  ) {
    issues.push({
      code: 'ROOT_OFF_CHAIN',
      where: 'rootCauseEntityId',
      message: `root cause '${draft.rootCauseEntityId}' is not visited by the causal chain`,
    });
  }

  draft.checkpoints.forEach((checkpoint, index) => {
    if (checkpoint.id.trim() !== '' && knownCheckpoints.has(checkpoint.id) && !cited.has(checkpoint.id)) {
      issues.push({
        code: 'UNCITED_CHECKPOINT',
        where: `checkpoints[${index}].id`,
        message: `checkpoint '${checkpoint.id}' is cited by no causal step`,
      });
    }
  });

  return issues;
}

export interface AlignedMetricPoint {
  at: string;
  ratio: number;
  value: number;
}

export interface AlignedMetric {
  id: string;
  entityRef: string;
  unit: string;
  min: number;
  max: number;
  points: AlignedMetricPoint[];
}

export interface AlignedLogBin {
  at: string;
  ratio: number;
  count: number;
}

export interface AlignedSpan {
  id: string;
  entityRef: string;
  name: string;
  startRatio: number;
  endRatio: number;
}

export interface AlignedMark {
  at: string;
  ratio: number;
  entityRef: string;
  label: string;
}

export interface AlignedTimeline {
  window: AnnotationTimelineWindow & { injectRatio: number };
  metrics: AlignedMetric[];
  logs: AlignedLogBin[];
  logMax: number;
  spans: AlignedSpan[];
  events: AlignedMark[];
  alerts: AlignedMark[];
}

function readEpoch(value: string, field: string): number {
  try {
    return isoUtcToEpochMs(parseTimestamp(value, 'iso8601').isoUtc);
  } catch (error) {
    throw new Error(`invalid timeline timestamp at ${field}: ${(error as Error).message}`);
  }
}

/**
 * Place every modality on the case's single time window.
 *
 * Ratios are positions in [0, 1] from window start to window end. Anything
 * that cannot be placed inside the window is refused with the field it came
 * from: a silently clamped reading would move a point in time a human is
 * asked to reason about.
 */
export function alignTimeline(timeline: AnnotationTimeline): AlignedTimeline {
  const start = readEpoch(timeline.window.start, 'window.start');
  const inject = readEpoch(timeline.window.inject, 'window.inject');
  const end = readEpoch(timeline.window.end, 'window.end');
  if (!(start < inject && inject < end)) {
    throw new Error(
      `timeline window must satisfy start < inject < end; got ${timeline.window.start} / ${timeline.window.inject} / ${timeline.window.end}`,
    );
  }
  const span = end - start;
  const ratioOf = (epoch: number): number => (epoch - start) / span;

  const epochWithin = (value: string, field: string): number => {
    const epoch = readEpoch(value, field);
    if (epoch < start || epoch > end) {
      throw new Error(`timeline point ${field} lies outside the window`);
    }
    return epoch;
  };

  const metrics = timeline.metrics.map((metric, metricIndex) => {
    const points = metric.points.map((point, pointIndex) => {
      const epoch = epochWithin(point.at, `metrics[${metricIndex}].points[${pointIndex}].at`);
      if (!Number.isFinite(point.value)) {
        throw new Error(`metric '${metric.id}' has a non-finite value at ${point.at}`);
      }
      return { at: point.at, ratio: ratioOf(epoch), value: point.value };
    });
    const values = points.map((point) => point.value);
    const min = values.length === 0 ? 0 : Math.min(...values);
    const max = values.length === 0 ? 0 : Math.max(...values);
    return { id: metric.id, entityRef: metric.entityRef, unit: metric.unit, min, max, points };
  });

  const logs = timeline.logs.map((bin, index) => {
    const epoch = epochWithin(bin.at, `logs[${index}].at`);
    if (!Number.isFinite(bin.count) || bin.count < 0) {
      throw new Error(`log density count must be a non-negative finite number; got ${String(bin.count)}`);
    }
    return { at: bin.at, ratio: ratioOf(epoch), count: bin.count };
  });
  const logMax = logs.reduce((max, bin) => Math.max(max, bin.count), 0);

  const spans = timeline.spans.map((item, index) => {
    const spanStart = epochWithin(item.start, `spans[${index}].start`);
    const spanEnd = epochWithin(item.end, `spans[${index}].end`);
    if (spanEnd < spanStart) {
      throw new Error(`span '${item.id}' ends before it starts`);
    }
    return {
      id: item.id,
      entityRef: item.entityRef,
      name: item.name,
      startRatio: ratioOf(spanStart),
      endRatio: ratioOf(spanEnd),
    };
  });

  const alignMarks = (source: readonly TimelineMark[], name: string): AlignedMark[] =>
    source.map((mark, index) => {
      const epoch = epochWithin(mark.at, `${name}[${index}].at`);
      return { at: mark.at, ratio: ratioOf(epoch), entityRef: mark.entityRef, label: mark.label };
    });

  return {
    window: {
      start: timeline.window.start,
      inject: timeline.window.inject,
      end: timeline.window.end,
      injectRatio: ratioOf(inject),
    },
    metrics,
    logs,
    logMax,
    spans,
    events: alignMarks(timeline.events, 'events'),
    alerts: alignMarks(timeline.alerts, 'alerts'),
  };
}

export type AgreementUndefinedReason = 'no-paired-items' | 'expected-agreement-one';

export interface AgreementLabelCount {
  label: string;
  first: number;
  second: number;
}

export interface AgreementDisagreement {
  caseId: string;
  first: string;
  second: string;
}

export interface AgreementResult {
  items: number;
  paired: number;
  excluded: number;
  agreed: number;
  observed: number;
  expected: number;
  /**
   * Cohen's kappa, or `null` when it is undefined. Undefined is not zero:
   * zero means agreement at chance level, while undefined means the table
   * cannot distinguish agreement from chance.
   */
  kappa: number | null;
  undefinedReason: AgreementUndefinedReason | null;
  labels: AgreementLabelCount[];
  disagreements: AgreementDisagreement[];
}

/**
 * Cohen's kappa over paired categorical labels.
 *
 * An abstention (`null`) on either side excludes the item from every count and
 * is reported in `excluded`; filling an abstention with a guess would turn a
 * missing answer into an agreement. When no item is paired, or when both
 * annotators put every paired item in one label so expected agreement is 1,
 * kappa has no value: the result carries `null` and the reason.
 */
export function cohenKappa(items: readonly AgreementItem[]): AgreementResult {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.caseId)) {
      throw new Error(`agreement item '${item.caseId}' appears more than once`);
    }
    seen.add(item.caseId);
  }

  const paired: { caseId: string; first: string; second: string }[] = [];
  for (const item of items) {
    if (item.first !== null && item.second !== null) {
      paired.push({ caseId: item.caseId, first: item.first, second: item.second });
    }
  }
  const excluded = items.length - paired.length;

  if (paired.length === 0) {
    return {
      items: items.length,
      paired: 0,
      excluded,
      agreed: 0,
      observed: 0,
      expected: 0,
      kappa: null,
      undefinedReason: 'no-paired-items',
      labels: [],
      disagreements: [],
    };
  }

  const firstCounts = new Map<string, number>();
  const secondCounts = new Map<string, number>();
  let agreed = 0;
  for (const item of paired) {
    if (item.first === item.second) agreed += 1;
    firstCounts.set(item.first, (firstCounts.get(item.first) ?? 0) + 1);
    secondCounts.set(item.second, (secondCounts.get(item.second) ?? 0) + 1);
  }
  const names = [...new Set([...firstCounts.keys(), ...secondCounts.keys()])].sort();
  const labels = names.map((label) => ({
    label,
    first: firstCounts.get(label) ?? 0,
    second: secondCounts.get(label) ?? 0,
  }));
  const observed = agreed / paired.length;
  let expected = 0;
  for (const label of labels) {
    expected += (label.first * label.second) / (paired.length * paired.length);
  }
  const disagreements = paired
    .filter((item) => item.first !== item.second)
    .map((item) => ({ caseId: item.caseId, first: item.first, second: item.second }));

  if (expected === 1) {
    return {
      items: items.length,
      paired: paired.length,
      excluded,
      agreed,
      observed,
      expected,
      kappa: null,
      undefinedReason: 'expected-agreement-one',
      labels,
      disagreements,
    };
  }

  return {
    items: items.length,
    paired: paired.length,
    excluded,
    agreed,
    observed,
    expected,
    kappa: (observed - expected) / (1 - expected),
    undefinedReason: null,
    labels,
    disagreements,
  };
}

const FINITE_NUMBER = z.number().finite();
const TIMESTAMP = z.string().min(1);

const METRIC_SCHEMA = z
  .object({
    id: z.string().min(1),
    entityRef: z.string().min(1),
    unit: z.string().min(1),
    points: z.array(z.object({ at: TIMESTAMP, value: FINITE_NUMBER }).strict()),
  })
  .strict();

const TIMELINE_SCHEMA = z
  .object({
    window: z
      .object({ start: TIMESTAMP, inject: TIMESTAMP, end: TIMESTAMP })
      .strict(),
    metrics: z.array(METRIC_SCHEMA),
    logs: z.array(z.object({ at: TIMESTAMP, count: FINITE_NUMBER }).strict()),
    spans: z.array(
      z
        .object({
          id: z.string().min(1),
          entityRef: z.string().min(1),
          name: z.string().min(1),
          start: TIMESTAMP,
          end: TIMESTAMP,
        })
        .strict(),
    ),
    events: z.array(
      z.object({ at: TIMESTAMP, entityRef: z.string().min(1), label: z.string().min(1) }).strict(),
    ),
    alerts: z.array(
      z.object({ at: TIMESTAMP, entityRef: z.string().min(1), label: z.string().min(1) }).strict(),
    ),
  })
  .strict();

const CHECKPOINT_SCHEMA = z
  .object({
    id: z.string(),
    entityRef: z.string(),
    expression: z.string(),
    comparator: z.enum(CHECKPOINT_COMPARATORS),
    value: FINITE_NUMBER,
    unit: z.string(),
    description: z.string(),
  })
  .strict();

const DRAFT_SCHEMA = z
  .object({
    rootCauseEntityId: z.string(),
    chain: z.array(
      z
        .object({
          step: z.number().int(),
          fromEntityId: z.string(),
          toEntityId: z.string(),
          mechanism: z.string(),
          evidenceRefs: z.array(z.string()),
        })
        .strict(),
    ),
    checkpoints: z.array(CHECKPOINT_SCHEMA),
  })
  .strict();

const CASE_SCHEMA = z
  .object({
    caseId: z.string().min(1),
    entities: z.array(z.string().min(1)),
    timeline: TIMELINE_SCHEMA,
    draft: DRAFT_SCHEMA,
  })
  .strict();

const AGREEMENT_SCHEMA = z
  .object({
    annotators: z.tuple([z.string().min(1), z.string().min(1)]),
    items: z.array(
      z
        .object({
          caseId: z.string().min(1),
          first: z.string().nullable(),
          second: z.string().nullable(),
        })
        .strict(),
    ),
  })
  .strict();

const DOCUMENT_SCHEMA = z
  .object({
    cases: z.array(CASE_SCHEMA),
    agreement: AGREEMENT_SCHEMA.optional(),
  })
  .strict();

function describeInvalid(error: z.ZodError): string {
  const issue = error.issues[0]!;
  const path = issue.path.length === 0 ? '(root)' : issue.path.join('.');
  return `invalid annotation document at ${path}: ${issue.message}`;
}

/**
 * Parse a workbench document, refusing the first malformed field by path.
 *
 * The schemas are strict and only check shape; semantic verdicts about the
 * draft belong to `checkAnnotationDraft`, so an annotator's in-progress edit
 * can still be rendered with its findings listed. Case ids are unique because
 * one page showing two cases under one id would make every agreement row
 * ambiguous.
 */
export function parseAnnotationDocument(value: unknown): AnnotationWorkbenchDocument {
  const parsed = DOCUMENT_SCHEMA.safeParse(value);
  if (!parsed.success) throw new Error(describeInvalid(parsed.error));
  const seen = new Set<string>();
  parsed.data.cases.forEach((item, index) => {
    if (seen.has(item.caseId)) {
      throw new Error(
        `invalid annotation document at cases.${index}.caseId: duplicate case id '${item.caseId}'`,
      );
    }
    seen.add(item.caseId);
  });
  return parsed.data;
}

const SVG_WIDTH = 720;
const CHART_LEFT = 170;
const CHART_WIDTH = 540;

const STYLE =
  'body{font-family:system-ui,sans-serif;margin:2rem;color:#1a1a1a}'
  + 'table{border-collapse:collapse;margin:0.5rem 0 1.5rem;width:100%}'
  + 'th,td{border:1px solid #ddd;padding:0.4rem 0.6rem;text-align:left;vertical-align:top}'
  + 'th{background:#f4f4f4}'
  + '.ok{color:#0a7d33}.warn{color:#b36b00}.bad{color:#c0392b}'
  + '.empty{color:#888;font-style:italic}'
  + '.scope{color:#555;font-size:0.9rem}'
  + 'h1{border-bottom:2px solid #eee;padding-bottom:0.5rem}'
  + 'svg{border:1px solid #ddd;background:#fff;margin:0.5rem 0}'
  + '.tick{font-size:9px;fill:#555}.lane-label{font-size:10px;fill:#222}'
  + 'text.empty{fill:#888;font-style:italic}'
  + '.metric{fill:none;stroke:#2b6cb0;stroke-width:1.5}'
  + '.metric-point{fill:#2b6cb0}.log-bar{fill:#b7791f}.span{fill:#6b46c1}'
  + '.event-mark{fill:#2f855a}.alert-mark{fill:#c53030}'
  + '.inject{stroke:#c53030;stroke-width:1}.lane-bg{fill:#fafafa}';

function text(value: string): string {
  return escapeHtml(value);
}

/** Render a table whose rows are always non-empty; callers state the empty case themselves. */
function table(headers: string[], rows: string[]): string {
  const head = headers.map((header) => `<th>${header}</th>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function xOf(ratio: number): string {
  return (CHART_LEFT + ratio * CHART_WIDTH).toFixed(1);
}

function renderMarks(
  rows: string[],
  marks: readonly AlignedMark[],
  kind: 'event' | 'alert',
  cursor: number,
): number {
  if (marks.length === 0) {
    rows.push(
      `<text x="${CHART_LEFT}" y="${(cursor + 16).toFixed(1)}" class="empty">No ${kind} recorded.</text>`,
    );
    return cursor + 24;
  }
  rows.push(
    `<text x="0" y="${(cursor + 18).toFixed(1)}" class="lane-label">${kind}s</text>`,
  );
  for (const mark of marks) {
    const x = CHART_LEFT + mark.ratio * CHART_WIDTH;
    const title = `<title>${text(`${mark.label} — ${mark.entityRef} @ ${mark.at}`)}</title>`;
    if (kind === 'event') {
      rows.push(
        `<circle class="event-mark" cx="${x.toFixed(1)}" cy="${(cursor + 14).toFixed(1)}" r="4">${title}</circle>`,
      );
    } else {
      const top = (cursor + 8).toFixed(1);
      const bottom = (cursor + 18).toFixed(1);
      const left = (x - 5).toFixed(1);
      const right = (x + 5).toFixed(1);
      rows.push(
        `<polygon class="alert-mark" points="${left},${bottom} ${right},${bottom} ${x.toFixed(1)},${top}">${title}</polygon>`,
      );
    }
  }
  return cursor + 30;
}

function renderTimeline(aligned: AlignedTimeline): string {
  const rows: string[] = [];
  let cursor = 26;

  rows.push(
    `<line class="axis" x1="${CHART_LEFT}" y1="20" x2="${CHART_LEFT + CHART_WIDTH}" y2="20"/>`,
  );
  rows.push(`<text x="${CHART_LEFT}" y="11" class="tick">${text(aligned.window.start)}</text>`);
  rows.push(
    `<text x="${CHART_LEFT + CHART_WIDTH}" y="11" text-anchor="end" class="tick">${text(aligned.window.end)}</text>`,
  );

  if (aligned.metrics.length === 0) {
    rows.push(
      `<text x="${CHART_LEFT}" y="${(cursor + 14).toFixed(1)}" class="empty">No metric series recorded.</text>`,
    );
    cursor += 24;
  } else {
    for (const metric of aligned.metrics) {
      const laneTop = cursor;
      const laneHeight = 44;
      rows.push(
        `<rect class="lane-bg" x="0" y="${laneTop}" width="${SVG_WIDTH}" height="${laneHeight}"/>`,
      );
      rows.push(
        `<text x="0" y="${(laneTop + 24).toFixed(1)}" class="lane-label">${text(`${metric.id} (${metric.entityRef}, ${metric.unit})`)}</text>`,
      );
      if (metric.points.length === 0) {
        rows.push(
          `<text x="${CHART_LEFT + 4}" y="${(laneTop + 26).toFixed(1)}" class="empty">No data point recorded.</text>`,
        );
      } else {
        const yOf = (value: number): number => {
          if (metric.max === metric.min) return laneTop + laneHeight / 2;
          return laneTop + laneHeight - 4 - ((value - metric.min) / (metric.max - metric.min)) * 36;
        };
        if (metric.points.length >= 2) {
          const points = metric.points
            .map((point) => `${xOf(point.ratio)},${yOf(point.value).toFixed(1)}`)
            .join(' ');
          rows.push(`<polyline class="metric" points="${points}"/>`);
        }
        for (const point of metric.points) {
          rows.push(
            `<circle class="metric-point" cx="${xOf(point.ratio)}" cy="${yOf(point.value).toFixed(1)}" r="2">`
            + `<title>${text(`${metric.id} ${point.value} ${metric.unit} @ ${point.at}`)}</title></circle>`,
          );
        }
      }
      cursor += laneHeight + 4;
    }
  }

  if (aligned.logs.length === 0) {
    rows.push(
      `<text x="${CHART_LEFT}" y="${(cursor + 16).toFixed(1)}" class="empty">No log density recorded.</text>`,
    );
    cursor += 24;
  } else {
    const laneTop = cursor;
    const laneHeight = 44;
    rows.push(
      `<rect class="lane-bg" x="0" y="${laneTop}" width="${SVG_WIDTH}" height="${laneHeight}"/>`,
    );
    rows.push(
      `<text x="0" y="${(laneTop + 24).toFixed(1)}" class="lane-label">logs (${aligned.logs.length} bin(s))</text>`,
    );
    const barWidth = CHART_WIDTH / aligned.logs.length;
    aligned.logs.forEach((bin, index) => {
      const height = aligned.logMax === 0 ? 0 : (bin.count / aligned.logMax) * 34;
      const x = CHART_LEFT + index * barWidth;
      const y = laneTop + laneHeight - 4 - height;
      rows.push(
        `<rect class="log-bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" `
        + `width="${(barWidth - 1).toFixed(1)}" height="${height.toFixed(1)}">`
        + `<title>${text(`${bin.count} log(s) @ ${bin.at}`)}</title></rect>`,
      );
    });
    cursor += laneHeight + 4;
  }

  if (aligned.spans.length === 0) {
    rows.push(
      `<text x="${CHART_LEFT}" y="${(cursor + 16).toFixed(1)}" class="empty">No span recorded.</text>`,
    );
    cursor += 24;
  } else {
    for (const span of aligned.spans) {
      rows.push(
        `<text x="0" y="${(cursor + 14).toFixed(1)}" class="lane-label">${text(`${span.name} (${span.entityRef})`)}</text>`,
      );
      const x = CHART_LEFT + span.startRatio * CHART_WIDTH;
      const width = Math.max(1, (span.endRatio - span.startRatio) * CHART_WIDTH);
      rows.push(
        `<rect class="span" x="${x.toFixed(1)}" y="${(cursor + 4).toFixed(1)}" width="${width.toFixed(1)}" height="12">`
        + `<title>${text(`${span.name} — ${span.entityRef} (${span.id})`)}</title></rect>`,
      );
      cursor += 20;
    }
  }

  cursor = renderMarks(rows, aligned.events, 'event', cursor);
  cursor = renderMarks(rows, aligned.alerts, 'alert', cursor);

  const injectX = xOf(aligned.window.injectRatio);
  rows.push(
    `<line class="inject" x1="${injectX}" y1="20" x2="${injectX}" y2="${cursor}" stroke-dasharray="4 3"/>`,
  );
  rows.push(
    `<text x="${injectX}" y="11" text-anchor="middle" class="tick">inject ${text(aligned.window.inject)}</text>`,
  );

  const height = cursor + 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_WIDTH} ${height}" `
    + `width="${SVG_WIDTH}" height="${height}" role="img" aria-label="Case timeline">${rows.join('')}</svg>`;
}

function evidenceCell(refs: readonly string[]): string {
  return refs.length === 0
    ? '<span class="empty">none</span>'
    : refs.map((ref) => text(ref)).join(', ');
}

function caseSection(annotationCase: AnnotationCase): string {
  const aligned = alignTimeline(annotationCase.timeline);
  const issues = checkAnnotationDraft(annotationCase.draft, annotationCase.entities);
  const draftState = issues.length === 0
    ? 'Draft checks: <span class="ok">no issue</span>'
    : `Draft checks: <span class="bad">${issues.length} issue(s)</span>`;
  const parts: string[] = [];

  parts.push(`<section class="case"><h2>${text(annotationCase.caseId)}</h2>`);
  parts.push(
    `<p class="scope">Window ${text(annotationCase.timeline.window.start)} → `
    + `${text(annotationCase.timeline.window.end)}, inject ${text(annotationCase.timeline.window.inject)}; `
    + `${draftState}.</p>`,
  );
  if (issues.length > 0) {
    parts.push(
      table(
        ['Code', 'Where', 'Message'],
        issues.map(
          (issue) =>
            `<tr><td>${text(issue.code)}</td><td>${text(issue.where)}</td><td>${text(issue.message)}</td></tr>`,
        ),
      ),
    );
  }

  parts.push('<h3>Timeline</h3>');
  parts.push(renderTimeline(aligned));

  parts.push('<h3>Causal chain</h3>');
  if (annotationCase.draft.chain.length === 0) {
    parts.push('<p class="empty">No causal step recorded.</p>');
  } else {
    parts.push(
      table(
        ['Step', 'From', 'To', 'Mechanism', 'Evidence'],
        annotationCase.draft.chain.map(
          (step) =>
            `<tr><td>${step.step}</td><td>${text(step.fromEntityId)}</td><td>${text(step.toEntityId)}</td>`
            + `<td>${text(step.mechanism)}</td><td>${evidenceCell(step.evidenceRefs)}</td></tr>`,
        ),
      ),
    );
  }

  parts.push('<h3>Evidence checkpoints</h3>');
  if (annotationCase.draft.checkpoints.length === 0) {
    parts.push('<p class="empty">No evidence checkpoint recorded.</p>');
  } else {
    parts.push(
      table(
        ['Id', 'Entity', 'Assertion', 'Description', 'Cited by'],
        annotationCase.draft.checkpoints.map((checkpoint) => {
          const cited = annotationCase.draft.chain
            .filter((step) => step.evidenceRefs.includes(checkpoint.id))
            .map((step) => String(step.step));
          const assertion = `${checkpoint.expression} ${checkpoint.comparator} ${checkpoint.value} ${checkpoint.unit}`;
          return (
            `<tr><td>${text(checkpoint.id)}</td><td>${text(checkpoint.entityRef)}</td>`
            + `<td>${text(assertion)}</td><td>${text(checkpoint.description)}</td>`
            + `<td>${cited.length === 0 ? '—' : text(cited.join(', '))}</td></tr>`
          );
        }),
      ),
    );
  }

  parts.push('</section>');
  return parts.join('\n');
}

function agreementSection(agreement: DualAnnotation | undefined): string {
  const parts = ['<section><h2>Dual annotation agreement</h2>'];
  if (agreement === undefined) {
    parts.push('<p class="empty">No dual annotation recorded.</p>');
    parts.push('</section>');
    return parts.join('\n');
  }

  const result = cohenKappa(agreement.items);
  const [first, second] = agreement.annotators;
  const kappaText = result.kappa === null
    ? `not defined (${result.undefinedReason === 'no-paired-items' ? 'no paired items' : 'expected agreement is 1'})`
    : result.kappa.toFixed(3);
  parts.push(
    `<p class="scope">Annotators: ${text(first)} vs ${text(second)}. `
    + `${result.paired} paired, ${result.excluded} excluded (${result.items} item(s)); `
    + `observed agreement ${(result.observed * 100).toFixed(1)}%, `
    + `expected ${(result.expected * 100).toFixed(1)}%, Cohen's κ ${kappaText}.</p>`,
  );

  if (result.labels.length === 0) {
    parts.push('<p class="empty">No paired label.</p>');
  } else {
    parts.push(
      table(
        ['Label', text(first), text(second)],
        result.labels.map(
          (label) =>
            `<tr><td>${text(label.label)}</td><td>${label.first}</td><td>${label.second}</td></tr>`,
        ),
      ),
    );
  }

  if (result.paired > 0) {
    if (result.disagreements.length === 0) {
      parts.push('<p class="empty">No disagreement on paired items.</p>');
    } else {
      parts.push(
        table(
          ['Case', text(first), text(second)],
          result.disagreements.map(
            (item) =>
              `<tr><td>${text(item.caseId)}</td><td>${text(item.first)}</td><td>${text(item.second)}</td></tr>`,
          ),
        ),
      );
    }
  }

  parts.push('</section>');
  return parts.join('\n');
}

/**
 * Render the V2 annotation workbench as a self-contained HTML page.
 *
 * The page is pure output: a timeline per case on one aligned axis, the
 * editable chain and checkpoints with their validation findings, and the
 * two-annotator agreement result. Every user-controlled value is escaped.
 */
export function renderAnnotationWorkbench(input: AnnotationWorkbenchInput): string {
  const itemCount = input.agreement === undefined ? 0 : input.agreement.items.length;
  const sections: string[] = [`<p class="scope">${input.cases.length} case(s); ${itemCount} agreement item(s).</p>`];
  if (input.cases.length === 0) {
    sections.push('<p class="empty">No case recorded.</p>');
  } else {
    for (const annotationCase of input.cases) {
      sections.push(caseSection(annotationCase));
    }
  }
  sections.push(agreementSection(input.agreement));

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${text(input.title)}</title>`,
    `<style>${STYLE}</style>`,
    '</head>',
    '<body>',
    `<h1>${text(input.title)}</h1>`,
    sections.join('\n'),
    '</body>',
    '</html>',
  ].join('\n');
}
