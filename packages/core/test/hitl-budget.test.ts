import { describe, expect, it } from 'vitest';
import { parseHitlTimings, summarizeHitlBudget } from '../src/evolution/hitl-budget.js';
import type { HitlGate } from '../src/evolution/hitl.js';

/**
 * The HITL time-budget criterion (M4).
 *
 * Acceptance 7.3 fixes per-checkpoint budgets for 1,000 cases and a total ceiling
 * of 22.5 person-days, with a design failure above 25. This suite drives the
 * instrument with recorded timings: it proves the normalisation from minutes to
 * person-days per 1,000 cases, the refusal of unmeasured checkpoints, and each
 * verdict boundary. The timings here are fixtures -- the tests prove the
 * arithmetic and the verdict, not what a team actually spent.
 */

function sample(gate: HitlGate, daysPerThousand: number, cases = 100) {
  return { gate, cases, elapsedMinutes: daysPerThousand * 0.48 * cases };
}

const WITHIN = [
  sample('H1', 1.5),
  sample('H2', 0.75),
  sample('H3', 11),
  sample('H4', 1.5),
  sample('H5', 1.5),
  sample('H6', 0.5),
];

describe('summarizeHitlBudget', () => {
  it('normalises recorded minutes to person-days per 1,000 cases', () => {
    const report = summarizeHitlBudget(WITHIN);
    expect(report.verdict).toBe('within-budget');
    expect(report.passed).toBe(true);
    expect(report.missingGates).toEqual([]);
    expect(report.targetPersonDaysPerThousandCases).toBe(22.5);
    expect(report.designFailurePersonDaysPerThousandCases).toBe(25);
    expect(report.totalPersonDaysPerThousandCases).toBeCloseTo(16.75);
    expect(report.gates.map((row) => row.gate)).toEqual(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);
    expect(report.gates[0]).toEqual({
      gate: 'H1',
      samples: 1,
      cases: 100,
      elapsedMinutes: 72,
      budgetMinPersonDays: 1,
      budgetMaxPersonDays: 2,
      personDaysPerThousandCases: 1.5,
      overBudget: false,
    });
    expect(report.gates[2].personDaysPerThousandCases).toBeCloseTo(11);
    expect(report.gates[5]).toEqual({
      gate: 'H6',
      samples: 1,
      cases: 100,
      elapsedMinutes: 24,
      budgetMinPersonDays: 0.5,
      budgetMaxPersonDays: 0.5,
      personDaysPerThousandCases: 0.5,
      overBudget: false,
    });
  });

  it('weights repeated samples of one checkpoint by the cases they covered', () => {
    const report = summarizeHitlBudget([
      { gate: 'H1', cases: 20, elapsedMinutes: 24 },
      { gate: 'H1', cases: 80, elapsedMinutes: 48 },
      ...WITHIN.slice(1),
    ]);
    expect(report.gates[0].samples).toBe(2);
    expect(report.gates[0].cases).toBe(100);
    expect(report.gates[0].elapsedMinutes).toBe(72);
    expect(report.gates[0].personDaysPerThousandCases).toBeCloseTo(1.5);
    expect(report.totalPersonDaysPerThousandCases).toBeCloseTo(16.75);
  });

  it('refuses to call a budget met while any checkpoint is unmeasured', () => {
    const report = summarizeHitlBudget(WITHIN.filter((s) => s.gate !== 'H3'));
    expect(report.verdict).toBe('unmeasured');
    expect(report.passed).toBe(false);
    expect(report.totalPersonDaysPerThousandCases).toBeNull();
    expect(report.missingGates).toEqual(['H3']);
    expect(report.gates.map((row) => row.gate)).toEqual(['H1', 'H2', 'H4', 'H5', 'H6']);
  });

  it('names every checkpoint missing from an empty record', () => {
    const report = summarizeHitlBudget([]);
    expect(report.verdict).toBe('unmeasured');
    expect(report.missingGates).toEqual(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);
    expect(report.gates).toEqual([]);
    expect(report.totalPersonDaysPerThousandCases).toBeNull();
  });

  it('passes a total exactly on the 22.5 ceiling', () => {
    const report = summarizeHitlBudget([
      sample('H1', 2),
      sample('H2', 1),
      sample('H3', 14),
      sample('H4', 2),
      sample('H5', 2),
      sample('H6', 1.5),
    ]);
    expect(report.totalPersonDaysPerThousandCases).toBeCloseTo(22.5);
    expect(report.verdict).toBe('within-budget');
    expect(report.passed).toBe(true);
    expect(report.gates[5].overBudget).toBe(true);
  });

  it('reports an over-budget total between the ceiling and the failure line', () => {
    const over = summarizeHitlBudget([
      sample('H1', 2),
      sample('H2', 1),
      sample('H3', 15),
      sample('H4', 2),
      sample('H5', 2),
      sample('H6', 1.5),
    ]);
    expect(over.totalPersonDaysPerThousandCases).toBeCloseTo(23.5);
    expect(over.verdict).toBe('over-budget');
    expect(over.passed).toBe(false);
    expect(over.gates[2].overBudget).toBe(true);
  });

  it('calls a total above 25 person-days a design failure', () => {
    const report = summarizeHitlBudget([
      sample('H1', 2),
      sample('H2', 1),
      sample('H3', 18),
      sample('H4', 2),
      sample('H5', 2),
      sample('H6', 0.5),
    ]);
    expect(report.totalPersonDaysPerThousandCases).toBeCloseTo(25.5);
    expect(report.verdict).toBe('design-failure');
    expect(report.passed).toBe(false);
  });

  it('does not round a total just above the ceiling down to a pass', () => {
    const report = summarizeHitlBudget([
      sample('H1', 2),
      sample('H2', 1),
      sample('H3', 14.51),
      sample('H4', 2),
      sample('H5', 2),
      sample('H6', 1.49),
    ]);
    expect(report.totalPersonDaysPerThousandCases!).toBeGreaterThan(22.5);
    expect(report.verdict).toBe('over-budget');
  });
});

describe('parseHitlTimings', () => {
  it('accepts the recorded sample shape', () => {
    expect(parseHitlTimings(WITHIN)).toEqual(WITHIN);
    expect(parseHitlTimings([])).toEqual([]);
  });

  it('refuses a value that is not an array at the root', () => {
    expect(() => parseHitlTimings({ samples: WITHIN })).toThrow(/invalid hitl timings at \(root\)/);
  });

  it('refuses an unknown checkpoint and a non-positive count', () => {
    expect(() => parseHitlTimings([{ gate: 'H7', cases: 10, elapsedMinutes: 5 }])).toThrow(
      /invalid hitl timings at 0\.gate/,
    );
    expect(() => parseHitlTimings([{ gate: 'H1', cases: 0, elapsedMinutes: 5 }])).toThrow(
      /invalid hitl timings at 0\.cases/,
    );
    expect(() => parseHitlTimings([{ gate: 'H1', cases: 1.5, elapsedMinutes: 5 }])).toThrow(
      /invalid hitl timings at 0\.cases/,
    );
  });

  it('refuses non-positive or non-finite elapsed time and missing fields', () => {
    expect(() => parseHitlTimings([{ gate: 'H1', cases: 10, elapsedMinutes: 0 }])).toThrow(
      /invalid hitl timings at 0\.elapsedMinutes/,
    );
    expect(() => parseHitlTimings([{ gate: 'H1', cases: 10, elapsedMinutes: -1 }])).toThrow(
      /invalid hitl timings at 0\.elapsedMinutes/,
    );
    expect(() => parseHitlTimings([{ gate: 'H1', cases: 10 }])).toThrow(
      /invalid hitl timings at 0\.elapsedMinutes/,
    );
  });
});
