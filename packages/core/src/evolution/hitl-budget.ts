import { z } from 'zod';
import type { HitlGate } from './hitl.js';

/**
 * HITL time-budget criterion (M4).
 *
 * The technical plan budgets the six HITL checkpoints at 12-22.5 person-days per
 * 1,000 cases, with a hard design-failure line above 25 (acceptance 7.3). This
 * module turns recorded review timings into that judgement: a sample states how
 * many cases a checkpoint session covered and how many minutes it took, and the
 * summary normalises each checkpoint to person-days per 1,000 cases.
 *
 * The instrument refuses to vouch for an unmeasured workflow. Every checkpoint
 * must carry at least one sample before a total exists, because a sum over the
 * checkpoints somebody happened to time would read as complete while describing
 * a fraction of the review.
 *
 * It is IO-free and has no timer: it never invents an elapsed minute.
 */

/** The six checkpoints in their documented order. */
const HITL_GATES: readonly HitlGate[] = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'];

/** Documented per-checkpoint budget range, in person-days per 1,000 cases. */
const CHECKPOINT_BUDGETS: Record<HitlGate, { min: number; max: number }> = {
  H1: { min: 1, max: 2 },
  H2: { min: 0.5, max: 1 },
  H3: { min: 8, max: 14 },
  H4: { min: 1, max: 2 },
  H5: { min: 1, max: 2 },
  H6: { min: 0.5, max: 0.5 },
};

/** Total budget ceiling per 1,000 cases (acceptance 7.3). */
const TOTAL_TARGET_PERSON_DAYS = 22.5;

/** Above this total the workflow itself is judged a design failure. */
const DESIGN_FAILURE_PERSON_DAYS = 25;

/** One person working day, in hours. */
const HOURS_PER_PERSON_DAY = 8;

/** One recorded review session: how many cases, how many minutes. */
export interface HitlTimingSample {
  gate: HitlGate;
  /** Cases covered by this session; a positive integer. */
  cases: number;
  /** Recorded clock time; a positive finite number of minutes. */
  elapsedMinutes: number;
}

/** One checkpoint's measured effort, normalised to 1,000 cases. */
export interface HitlGateBudgetRow {
  gate: HitlGate;
  samples: number;
  cases: number;
  elapsedMinutes: number;
  budgetMinPersonDays: number;
  budgetMaxPersonDays: number;
  personDaysPerThousandCases: number;
  /** True when the measured rate exceeds this checkpoint's documented maximum. */
  overBudget: boolean;
}

/** The criterion's verdict over a recorded timing log. */
export interface HitlBudgetReport {
  verdict: 'within-budget' | 'over-budget' | 'design-failure' | 'unmeasured';
  /** True only when every checkpoint is measured and the total is at or below target. */
  passed: boolean;
  targetPersonDaysPerThousandCases: number;
  designFailurePersonDaysPerThousandCases: number;
  /** Measured checkpoints in H1..H6 order. */
  gates: HitlGateBudgetRow[];
  missingGates: HitlGate[];
  /** Total across measured checkpoints, or null while any checkpoint is unmeasured. */
  totalPersonDaysPerThousandCases: number | null;
}

const TIMING_SCHEMA = z.array(
  z.object({
    gate: z.enum(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']),
    cases: z.number().int().positive(),
    elapsedMinutes: z.number().positive(),
  }),
);

/**
 * Validate a decoded timing log.
 *
 * A malformed log is refused with the path of the first offending field rather
 * than filtered down to zeroes; a dropped sample would silently reduce the
 * measured effort and help the workflow pass.
 */
export function parseHitlTimings(value: unknown): HitlTimingSample[] {
  const parsed = TIMING_SCHEMA.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    const path = issue.path.length === 0 ? '(root)' : issue.path.join('.');
    throw new Error(`invalid hitl timings at ${path}: ${issue.message}`);
  }
  return parsed.data;
}

/**
 * Sum recorded sessions per checkpoint and decide the budget verdict.
 *
 * Effort is weighted by covered cases: `sum(minutes) / sum(cases)` is the
 * measured minutes per case, scaled to 1,000 cases and divided by a 480-minute
 * person-day. The total exists only when all six checkpoints are measured.
 */
export function summarizeHitlBudget(samples: readonly HitlTimingSample[]): HitlBudgetReport {
  const totals = new Map<HitlGate, { samples: number; cases: number; elapsedMinutes: number }>();
  for (const sample of samples) {
    const current = totals.get(sample.gate) ?? { samples: 0, cases: 0, elapsedMinutes: 0 };
    current.samples += 1;
    current.cases += sample.cases;
    current.elapsedMinutes += sample.elapsedMinutes;
    totals.set(sample.gate, current);
  }

  const gates: HitlGateBudgetRow[] = [];
  const missingGates: HitlGate[] = [];
  for (const gate of HITL_GATES) {
    const measured = totals.get(gate);
    if (measured === undefined) {
      missingGates.push(gate);
      continue;
    }
    const budget = CHECKPOINT_BUDGETS[gate];
    const personDaysPerThousandCases =
      (measured.elapsedMinutes / measured.cases) * 1000 / (HOURS_PER_PERSON_DAY * 60);
    gates.push({
      gate,
      samples: measured.samples,
      cases: measured.cases,
      elapsedMinutes: measured.elapsedMinutes,
      budgetMinPersonDays: budget.min,
      budgetMaxPersonDays: budget.max,
      personDaysPerThousandCases,
      overBudget: personDaysPerThousandCases > budget.max,
    });
  }

  if (missingGates.length > 0) {
    return {
      verdict: 'unmeasured',
      passed: false,
      targetPersonDaysPerThousandCases: TOTAL_TARGET_PERSON_DAYS,
      designFailurePersonDaysPerThousandCases: DESIGN_FAILURE_PERSON_DAYS,
      gates,
      missingGates,
      totalPersonDaysPerThousandCases: null,
    };
  }

  const total = gates.reduce((sum, row) => sum + row.personDaysPerThousandCases, 0);
  const verdict = total > DESIGN_FAILURE_PERSON_DAYS
    ? 'design-failure'
    : total > TOTAL_TARGET_PERSON_DAYS ? 'over-budget' : 'within-budget';
  return {
    verdict,
    passed: verdict === 'within-budget',
    targetPersonDaysPerThousandCases: TOTAL_TARGET_PERSON_DAYS,
    designFailurePersonDaysPerThousandCases: DESIGN_FAILURE_PERSON_DAYS,
    gates,
    missingGates,
    totalPersonDaysPerThousandCases: total,
  };
}
