import { describe, expect, it } from 'vitest';
import {
  alignTimeline,
  checkAnnotationDraft,
  cohenKappa,
  parseAnnotationDocument,
  renderAnnotationWorkbench,
} from '../src/report/annotation.js';
import type {
  AnnotationCase,
  AnnotationCheckpoint,
  AnnotationDraft,
  AnnotationTimeline,
  AnnotationTimelineWindow,
} from '../src/report/annotation.js';

const WINDOW: AnnotationTimelineWindow = {
  start: '2026-01-01T00:00:00.000Z',
  inject: '2026-01-01T00:05:00.000Z',
  end: '2026-01-01T00:10:00.000Z',
};

function checkpoint(overrides: Partial<AnnotationCheckpoint> = {}): AnnotationCheckpoint {
  return {
    id: 'cp-latency',
    entityRef: 'checkout-api',
    expression: 'request_duration_ms.p95',
    comparator: '>=',
    value: 500,
    unit: 'ms',
    description: 'p95 reaches half a second',
    ...overrides,
  };
}

function draft(overrides: Partial<AnnotationDraft> = {}): AnnotationDraft {
  return {
    rootCauseEntityId: 'checkout-api-0',
    chain: [
      {
        step: 1,
        fromEntityId: 'checkout-api-0',
        toEntityId: 'checkout-api',
        mechanism: 'throttled pod slows every request',
        evidenceRefs: ['cp-latency'],
      },
    ],
    checkpoints: [checkpoint()],
    ...overrides,
  };
}

function timeline(overrides: Partial<AnnotationTimeline> = {}): AnnotationTimeline {
  return {
    window: WINDOW,
    metrics: [
      {
        id: 'latency-ms',
        entityRef: 'checkout-api',
        unit: 'ms',
        points: [
          { at: '2026-01-01T00:00:00.000Z', value: 180 },
          { at: '2026-01-01T00:05:00.000Z', value: 4300 },
          { at: '2026-01-01T00:10:00.000Z', value: 4100 },
        ],
      },
    ],
    logs: [
      { at: '2026-01-01T00:01:00.000Z', count: 3 },
      { at: '2026-01-01T00:06:00.000Z', count: 9 },
    ],
    spans: [
      {
        id: 'span-1',
        entityRef: 'checkout-api',
        name: 'POST /checkout',
        start: '2026-01-01T00:04:00.000Z',
        end: '2026-01-01T00:08:00.000Z',
      },
    ],
    events: [{ at: '2026-01-01T00:05:00.000Z', entityRef: 'checkout-api-0', label: 'container throttled' }],
    alerts: [{ at: '2026-01-01T00:06:00.000Z', entityRef: 'checkout-api', label: 'p99 alert' }],
    ...overrides,
  };
}

function annotationCase(overrides: Partial<AnnotationCase> = {}): AnnotationCase {
  return {
    caseId: 'case-1',
    entities: ['checkout-api-0', 'checkout-api', 'payments'],
    timeline: timeline(),
    draft: draft(),
    ...overrides,
  };
}

describe('checkAnnotationDraft', () => {
  it('accepts a complete draft without issues', () => {
    expect(checkAnnotationDraft(draft(), ['checkout-api-0', 'checkout-api'])).toEqual([]);
  });

  it('reports a root cause that resolves to no entity', () => {
    const issues = checkAnnotationDraft(draft({ rootCauseEntityId: 'ghost' }), ['checkout-api-0', 'checkout-api']);
    expect(issues).toEqual([
      {
        code: 'UNKNOWN_ROOT',
        where: 'rootCauseEntityId',
        message: "root cause 'ghost' resolves to no entity",
      },
    ]);
  });

  it('reports an empty chain and every checkpoint left uncited', () => {
    const issues = checkAnnotationDraft(draft({ chain: [] }), ['checkout-api-0', 'checkout-api']);
    expect(issues.map((issue) => issue.code)).toEqual(['EMPTY_CHAIN', 'UNCITED_CHECKPOINT']);
    expect(issues[0]).toEqual({ code: 'EMPTY_CHAIN', where: 'chain', message: 'no causal step is recorded' });
    expect(issues[1]?.message).toBe("checkpoint 'cp-latency' is cited by no causal step");
  });

  it('reports a step whose number does not match its position', () => {
    const issues = checkAnnotationDraft(
      draft({
        chain: [{ ...draft().chain[0]!, step: 2 }],
      }),
      ['checkout-api-0', 'checkout-api'],
    );
    expect(issues).toEqual([
      {
        code: 'STEP_SEQUENCE',
        where: 'chain[0].step',
        message: 'step must be numbered 1; got 2',
      },
    ]);
  });

  it('reports unknown endpoints, an empty mechanism and a step with no evidence', () => {
    const issues = checkAnnotationDraft(
      draft({
        chain: [
          {
            step: 1,
            fromEntityId: 'ghost-a',
            toEntityId: 'ghost-b',
            mechanism: ' ',
            evidenceRefs: [],
          },
        ],
        checkpoints: [],
      }),
      ['checkout-api-0', 'checkout-api'],
    );
    expect(issues.map((issue) => issue.code)).toEqual([
      'UNKNOWN_CHAIN_ENTITY',
      'UNKNOWN_CHAIN_ENTITY',
      'EMPTY_MECHANISM',
      'STEP_WITHOUT_EVIDENCE',
      'ROOT_OFF_CHAIN',
    ]);
    expect(issues[0]?.where).toBe('chain[0].fromEntityId');
    expect(issues[1]?.where).toBe('chain[0].toEntityId');
  });

  it('reports an evidence reference that names no checkpoint', () => {
    const issues = checkAnnotationDraft(
      draft({
        chain: [{ ...draft().chain[0]!, evidenceRefs: ['cp-missing'] }],
      }),
      ['checkout-api-0', 'checkout-api'],
    );
    expect(issues.map((issue) => issue.code)).toEqual(['UNKNOWN_EVIDENCE_REF', 'UNCITED_CHECKPOINT']);
    expect(issues[0]).toEqual({
      code: 'UNKNOWN_EVIDENCE_REF',
      where: 'chain[0].evidenceRefs[0]',
      message: "evidence ref 'cp-missing' names no checkpoint",
    });
  });

  it('reports a chain whose consecutive steps do not connect', () => {
    const issues = checkAnnotationDraft(
      draft({
        chain: [
          draft().chain[0]!,
          {
            step: 2,
            fromEntityId: 'payments',
            toEntityId: 'checkout-api',
            mechanism: 'payment service calls back',
            evidenceRefs: ['cp-latency'],
          },
        ],
      }),
      ['checkout-api-0', 'checkout-api', 'payments'],
    );
    expect(issues).toEqual([
      {
        code: 'DISCONNECTED_CHAIN',
        where: 'chain[1].fromEntityId',
        message: "step 2 starts at 'payments' but step 1 ends at 'checkout-api'",
      },
    ]);
  });

  it('reports a root cause that the causal chain never visits', () => {
    const issues = checkAnnotationDraft(
      draft({
        rootCauseEntityId: 'payments',
      }),
      ['checkout-api-0', 'checkout-api', 'payments'],
    );
    expect(issues).toEqual([
      {
        code: 'ROOT_OFF_CHAIN',
        where: 'rootCauseEntityId',
        message: "root cause 'payments' is not visited by the causal chain",
      },
    ]);
  });

  it('reports malformed checkpoint identifiers and fields', () => {
    const issues = checkAnnotationDraft(
      draft({
        chain: [{ ...draft().chain[0]!, evidenceRefs: ['cp-bad', 'cp-latency'] }],
        checkpoints: [
          checkpoint({ id: '' }),
          checkpoint({ id: 'cp-latency' }),
          checkpoint({ id: 'cp-latency' }),
          checkpoint({
            id: 'cp-bad',
            entityRef: 'ghost',
            expression: ' ',
            value: Number.NaN,
            unit: '',
            description: ' ',
          }),
        ],
      }),
      ['checkout-api-0', 'checkout-api'],
    );
    expect(issues.map((issue) => issue.code)).toEqual([
      'EMPTY_CHECKPOINT_ID',
      'DUPLICATE_CHECKPOINT',
      'UNKNOWN_CHECKPOINT_ENTITY',
      'EMPTY_EXPRESSION',
      'NON_FINITE_VALUE',
      'EMPTY_UNIT',
      'EMPTY_DESCRIPTION',
    ]);
    expect(issues[0]?.where).toBe('checkpoints[0].id');
    expect(issues[1]?.message).toBe("checkpoint id 'cp-latency' is declared more than once");
    expect(issues[2]?.where).toBe('checkpoints[3].entityRef');
  });
});

describe('alignTimeline', () => {
  it('normalizes every modality onto one window and measures the inject point', () => {
    const aligned = alignTimeline(timeline());
    expect(aligned.window.injectRatio).toBe(0.5);
    expect(aligned.window.start).toBe(WINDOW.start);
    expect(aligned.window.end).toBe(WINDOW.end);
    expect(aligned.metrics).toHaveLength(1);
    const metric = aligned.metrics[0]!;
    expect(metric.min).toBe(180);
    expect(metric.max).toBe(4300);
    expect(metric.points.map((point) => point.ratio)).toEqual([0, 0.5, 1]);
    expect(metric.points.map((point) => point.value)).toEqual([180, 4300, 4100]);
    expect(aligned.logs.map((bin) => bin.ratio)).toEqual([0.1, 0.6]);
    expect(aligned.logMax).toBe(9);
    expect(aligned.spans[0]?.startRatio).toBeCloseTo(0.4, 10);
    expect(aligned.spans[0]?.endRatio).toBeCloseTo(0.8, 10);
    expect(aligned.events[0]?.ratio).toBe(0.5);
    expect(aligned.alerts[0]?.ratio).toBeCloseTo(0.6, 10);
  });

  it('accepts a timeline with every modality empty', () => {
    const aligned = alignTimeline(
      timeline({ metrics: [], logs: [], spans: [], events: [], alerts: [] }),
    );
    expect(aligned).toMatchObject({
      metrics: [],
      logs: [],
      logMax: 0,
      spans: [],
      events: [],
      alerts: [],
    });
  });

  it('refuses a window that does not place inject strictly inside', () => {
    const badWindows: AnnotationTimelineWindow[] = [
      { ...WINDOW, inject: WINDOW.start },
      { ...WINDOW, inject: WINDOW.end },
      { ...WINDOW, start: WINDOW.end, inject: WINDOW.inject, end: WINDOW.start },
    ];
    for (const window of badWindows) {
      expect(() => alignTimeline(timeline({ window }))).toThrow(/timeline window must satisfy start < inject < end/);
    }
  });

  it('refuses a timestamp it cannot parse and names the field', () => {
    expect(() => alignTimeline(timeline({ window: { ...WINDOW, start: 'nope' } }))).toThrow(
      /invalid timeline timestamp at window\.start/,
    );
    expect(() =>
      alignTimeline(
        timeline({
          events: [{ at: 'soon', entityRef: 'checkout-api', label: 'x' }],
        }),
      ),
    ).toThrow(/invalid timeline timestamp at events\[0\]\.at/);
  });

  it('refuses readings outside the window and malformed geometry', () => {
    expect(() =>
      alignTimeline(
        timeline({
          metrics: [
            {
              id: 'm',
              entityRef: 'checkout-api',
              unit: 'ms',
              points: [{ at: '2026-01-01T00:11:00.000Z', value: 1 }],
            },
          ],
        }),
      ),
    ).toThrow(/timeline point metrics\[0\]\.points\[0\]\.at lies outside the window/);
    expect(() =>
      alignTimeline(
        timeline({
          logs: [{ at: '2026-01-01T00:01:00.000Z', count: -1 }],
        }),
      ),
    ).toThrow(/log density count must be a non-negative finite number; got -1/);
    expect(() =>
      alignTimeline(
        timeline({
          logs: [{ at: '2026-01-01T00:01:00.000Z', count: Number.POSITIVE_INFINITY }],
        }),
      ),
    ).toThrow(/log density count must be a non-negative finite number; got Infinity/);
    expect(() =>
      alignTimeline(
        timeline({
          metrics: [
            {
              id: 'm',
              entityRef: 'checkout-api',
              unit: 'ms',
              points: [{ at: '2026-01-01T00:01:00.000Z', value: Number.NaN }],
            },
          ],
        }),
      ),
    ).toThrow(/metric 'm' has a non-finite value at 2026-01-01T00:01:00\.000Z/);
    expect(() =>
      alignTimeline(
        timeline({
          spans: [
            {
              id: 's',
              entityRef: 'checkout-api',
              name: 'x',
              start: '2026-01-01T00:08:00.000Z',
              end: '2026-01-01T00:04:00.000Z',
            },
          ],
        }),
      ),
    ).toThrow(/span 's' ends before it starts/);
    expect(() =>
      alignTimeline(
        timeline({
          spans: [
            {
              id: 's',
              entityRef: 'checkout-api',
              name: 'x',
              start: '2026-01-01T00:04:00.000Z',
              end: '2026-01-01T00:12:00.000Z',
            },
          ],
        }),
      ),
    ).toThrow(/timeline point spans\[0\]\.end lies outside the window/);
    expect(() =>
      alignTimeline(
        timeline({
          alerts: [{ at: '2026-01-01T00:12:00.000Z', entityRef: 'checkout-api', label: 'late' }],
        }),
      ),
    ).toThrow(/timeline point alerts\[0\]\.at lies outside the window/);
  });
});

describe('cohenKappa', () => {
  it('computes observed agreement, expected agreement and kappa', () => {
    const items = [
      ...['A', 'A', 'A', 'A', 'A', 'B', 'B', 'B'].map((label, i) => ({
        caseId: `c${i}`,
        first: label,
        second: label,
      })),
      { caseId: 'c8', first: 'A', second: 'B' },
      { caseId: 'c9', first: 'A', second: 'B' },
    ];
    const result = cohenKappa(items);
    expect(result.items).toBe(10);
    expect(result.paired).toBe(10);
    expect(result.excluded).toBe(0);
    expect(result.agreed).toBe(8);
    expect(result.observed).toBe(0.8);
    expect(result.expected).toBe(0.5);
    expect(result.kappa).toBeCloseTo(0.6, 12);
    expect(result.undefinedReason).toBeNull();
    expect(result.labels).toEqual([
      { label: 'A', first: 7, second: 5 },
      { label: 'B', first: 3, second: 5 },
    ]);
    expect(result.disagreements).toEqual([
      { caseId: 'c8', first: 'A', second: 'B' },
      { caseId: 'c9', first: 'A', second: 'B' },
    ]);
  });

  it('excludes abstentions from every count', () => {
    const result = cohenKappa([
      { caseId: 'c1', first: 'A', second: 'A' },
      { caseId: 'c2', first: 'B', second: 'A' },
      { caseId: 'c3', first: null, second: 'A' },
      { caseId: 'c4', first: 'B', second: null },
      { caseId: 'c5', first: null, second: null },
    ]);
    expect(result.items).toBe(5);
    expect(result.paired).toBe(2);
    expect(result.excluded).toBe(3);
    expect(result.observed).toBe(0.5);
    expect(result.expected).toBe(0.5);
    expect(result.kappa).toBe(0);
  });

  it('reports no paired item as an undefined kappa', () => {
    expect(cohenKappa([])).toEqual({
      items: 0,
      paired: 0,
      excluded: 0,
      agreed: 0,
      observed: 0,
      expected: 0,
      kappa: null,
      undefinedReason: 'no-paired-items',
      labels: [],
      disagreements: [],
    });
    expect(
      cohenKappa([{ caseId: 'c1', first: null, second: 'A' }]).undefinedReason,
    ).toBe('no-paired-items');
  });

  it('reports perfect one-label agreement as an undefined kappa', () => {
    const result = cohenKappa([
      { caseId: 'c1', first: 'A', second: 'A' },
      { caseId: 'c2', first: 'A', second: 'A' },
    ]);
    expect(result.observed).toBe(1);
    expect(result.expected).toBe(1);
    expect(result.kappa).toBeNull();
    expect(result.undefinedReason).toBe('expected-agreement-one');
    expect(result.disagreements).toEqual([]);
  });

  it('counts a label present on only one annotator side', () => {
    const result = cohenKappa([
      { caseId: 'c1', first: 'A', second: 'B' },
      { caseId: 'c2', first: 'A', second: 'C' },
    ]);
    expect(result.labels).toEqual([
      { label: 'A', first: 2, second: 0 },
      { label: 'B', first: 0, second: 1 },
      { label: 'C', first: 0, second: 1 },
    ]);
  });

  it('refuses duplicate case ids', () => {
    expect(() =>
      cohenKappa([
        { caseId: 'c1', first: 'A', second: 'A' },
        { caseId: 'c1', first: 'B', second: 'B' },
      ]),
    ).toThrow(/agreement item 'c1' appears more than once/);
  });
});

describe('parseAnnotationDocument', () => {
  const document = {
    cases: [annotationCase()],
    agreement: {
      annotators: ['alice', 'bob'] as [string, string],
      items: [{ caseId: 'case-1', first: 'checkout-api', second: 'checkout-api' }],
    },
  };

  it('accepts a workbench document with or without agreement', () => {
    expect(parseAnnotationDocument(document)).toEqual(document);
    expect(parseAnnotationDocument({ cases: [] })).toEqual({ cases: [] });
  });

  it('refuses a malformed document and names the offender', () => {
    expect(() => parseAnnotationDocument('not an object')).toThrow(/invalid annotation document at \(root\)/);
    expect(() => parseAnnotationDocument({ cases: {} })).toThrow(/invalid annotation document at cases/);
    expect(() =>
      parseAnnotationDocument({
        ...document,
        cases: [{ ...annotationCase(), timeline: { ...timeline(), window: { start: 'a', inject: 'b' } } }],
      }),
    ).toThrow(/at cases\.0\.timeline\.window\.end/);
    expect(() =>
      parseAnnotationDocument({
        ...document,
        cases: [
          {
            ...annotationCase(),
            draft: { ...draft(), checkpoints: [{ ...checkpoint(), comparator: '~' }] },
          },
        ],
      }),
    ).toThrow(/at cases\.0\.draft\.checkpoints\.0\.comparator/);
    expect(() =>
      parseAnnotationDocument({
        ...document,
        agreement: { annotators: ['alice'], items: [] },
      }),
    ).toThrow(/at agreement\.annotators/);
  });

  it('refuses duplicate case ids in the case list', () => {
    expect(() =>
      parseAnnotationDocument({ cases: [annotationCase(), annotationCase()] }),
    ).toThrow(/invalid annotation document at cases\.1\.caseId: duplicate case id 'case-1'/);
  });
});

describe('renderAnnotationWorkbench', () => {
  it('renders the timeline, causal chain, checkpoints and agreement', () => {
    const html = renderAnnotationWorkbench({
      title: 'Annotate',
      cases: [annotationCase()],
      agreement: {
        annotators: ['alice', 'bob'],
        items: [
          ...['A', 'A', 'A', 'A', 'A', 'B', 'B', 'B'].map((label, i) => ({
            caseId: `c${i}`,
            first: label,
            second: label,
          })),
          { caseId: 'c8', first: 'A', second: 'B' },
          { caseId: 'c9', first: 'A', second: 'B' },
        ],
      },
    });
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<h1>Annotate</h1>');
    expect(html).toContain('1 case(s); 10 agreement item(s).');
    expect(html).toContain('<h3>Timeline</h3>');
    expect(html).toContain('<svg');
    expect(html).toContain('<polyline');
    expect(html).toContain('latency-ms (checkout-api, ms)');
    expect(html).toContain('POST /checkout');
    expect(html).toContain('container throttled');
    expect(html).toContain('p99 alert');
    expect(html).toContain('<h3>Causal chain</h3>');
    expect(html).toContain('throttled pod slows every request');
    expect(html).toContain('<h3>Evidence checkpoints</h3>');
    expect(html).toContain('request_duration_ms.p95 &gt;= 500 ms');
    expect(html).toContain('Draft checks: <span class="ok">no issue</span>');
    expect(html).toContain('Dual annotation agreement');
    expect(html).toContain('alice');
    expect(html).toContain('bob');
    expect(html).toContain('10 paired, 0 excluded (10 item(s))');
    expect(html).toContain('observed agreement 80.0%');
    expect(html).toContain("Cohen's κ 0.600");
    expect(html).toContain('<td>A</td><td>7</td><td>5</td>');
    expect(html).toContain('<td>c8</td><td>A</td><td>B</td>');
  });

  it('escapes every user-controlled value in the page', () => {
    const hostile = '<script>alert(1)</script>';
    const html = renderAnnotationWorkbench({
      title: hostile,
      cases: [
        annotationCase({
          caseId: hostile,
          entities: ['checkout-api-0', 'checkout-api'],
          timeline: timeline({
            metrics: [
              {
                id: '<img src=x>',
                entityRef: '&',
                unit: '"',
                points: [{ at: WINDOW.start, value: 1 }],
              },
            ],
            logs: [{ at: WINDOW.start, count: 1 }],
            spans: [
              {
                id: 's',
                entityRef: 'e',
                name: hostile,
                start: WINDOW.start,
                end: WINDOW.end,
              },
            ],
            events: [{ at: WINDOW.start, entityRef: 'e', label: hostile }],
            alerts: [{ at: WINDOW.end, entityRef: 'e', label: hostile }],
          }),
          draft: draft({
            chain: [
              {
                step: 1,
                fromEntityId: '<b>from</b>',
                toEntityId: 'checkout-api',
                mechanism: hostile,
                evidenceRefs: ['cp-latency'],
              },
            ],
            checkpoints: [checkpoint({ description: hostile })],
          }),
        }),
      ],
      agreement: {
        annotators: [hostile, 'bob'],
        items: [
          { caseId: hostile, first: '<x>', second: '<y>' },
        ],
      },
    });
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img src=x>');
    expect(html).not.toContain('<b>from</b>');
    expect(html).toContain('&lt;img src=x&gt;');
  });

  it('states every empty modality, draft section and agreement absence explicitly', () => {
    const html = renderAnnotationWorkbench({
      title: 'Empty',
      cases: [
        annotationCase({
          timeline: timeline({ metrics: [], logs: [], spans: [], events: [], alerts: [] }),
          draft: { rootCauseEntityId: 'checkout-api-0', chain: [], checkpoints: [] },
        }),
      ],
    });
    expect(html).toContain('No metric series recorded.');
    expect(html).toContain('No log density recorded.');
    expect(html).toContain('No span recorded.');
    expect(html).toContain('No event recorded.');
    expect(html).toContain('No alert recorded.');
    expect(html).toContain('Draft checks: <span class="bad">1 issue(s)</span>');
    expect(html).toContain('EMPTY_CHAIN');
    expect(html).toContain('no causal step is recorded');
    expect(html).toContain('No causal step recorded.');
    expect(html).toContain('No evidence checkpoint recorded.');
    expect(html).toContain('No dual annotation recorded.');
  });

  it('renders a single-point metric, a flat metric and an empty series without a line', () => {
    const html = renderAnnotationWorkbench({
      title: 'Shapes',
      cases: [
        annotationCase({
          timeline: timeline({
            metrics: [
              {
                id: 'single',
                entityRef: 'checkout-api',
                unit: 'ms',
                points: [{ at: WINDOW.inject, value: 42 }],
              },
              {
                id: 'flat',
                entityRef: 'checkout-api',
                unit: 'ms',
                points: [
                  { at: WINDOW.start, value: 7 },
                  { at: WINDOW.end, value: 7 },
                ],
              },
              { id: 'empty', entityRef: 'checkout-api', unit: 'ms', points: [] },
            ],
            logs: [],
          }),
        }),
      ],
    });
    expect(html).toContain('single (checkout-api, ms)');
    expect(html).toContain('empty (checkout-api, ms)');
    expect(html).toContain('No data point recorded.');
    expect(html.match(/<polyline/g)).toHaveLength(1);
  });

  it('renders zero-count logs and a zero-length span without dividing by zero', () => {
    const html = renderAnnotationWorkbench({
      title: 'Quiet',
      cases: [
        annotationCase({
          timeline: timeline({
            metrics: [],
            logs: [{ at: WINDOW.start, count: 0 }],
            spans: [
              {
                id: 'instant',
                entityRef: 'checkout-api',
                name: 'instant',
                start: WINDOW.inject,
                end: WINDOW.inject,
              },
            ],
          }),
        }),
      ],
    });
    expect(html).toContain('<h3>Timeline</h3>');
    expect(html).toContain('instant');
    expect(html).toContain('width="1.0"');
  });

  it('renders an undefined kappa with its reason', () => {
    const noPairs = renderAnnotationWorkbench({
      title: 'No pairs',
      cases: [annotationCase()],
      agreement: {
        annotators: ['alice', 'bob'],
        items: [{ caseId: 'case-1', first: null, second: 'checkout-api' }],
      },
    });
    expect(noPairs).toContain('0 paired, 1 excluded (1 item(s))');
    expect(noPairs).toContain("Cohen's κ not defined (no paired items)");
    expect(noPairs).toContain('No paired label.');

    const oneLabel = renderAnnotationWorkbench({
      title: 'One label',
      cases: [annotationCase()],
      agreement: {
        annotators: ['alice', 'bob'],
        items: [{ caseId: 'case-1', first: 'A', second: 'A' }],
      },
    });
    expect(oneLabel).toContain("Cohen's κ not defined (expected agreement is 1)");
    expect(oneLabel).toContain('No disagreement on paired items.');
  });

  it('states an empty case list explicitly', () => {
    const html = renderAnnotationWorkbench({ title: 'None', cases: [] });
    expect(html).toContain('0 case(s); 0 agreement item(s).');
    expect(html).toContain('No case recorded.');
  });

  it('marks a step without evidence and a checkpoint nobody cites', () => {
    const html = renderAnnotationWorkbench({
      title: 'Gaps',
      cases: [
        annotationCase({
          draft: draft({
            chain: [{ ...draft().chain[0]!, evidenceRefs: [] }],
          }),
        }),
      ],
    });
    expect(html).toContain('STEP_WITHOUT_EVIDENCE');
    expect(html).toContain('<span class="empty">none</span>');
    expect(html).toContain('UNCITED_CHECKPOINT');
    expect(html).toContain('<td>—</td></tr>');
  });

  it('lists the steps citing a checkpoint', () => {
    const html = renderAnnotationWorkbench({
      title: 'Cited',
      cases: [
        annotationCase({
          draft: draft({
            chain: [
              draft().chain[0]!,
              {
                step: 2,
                fromEntityId: 'checkout-api',
                toEntityId: 'payments',
                mechanism: 'downstream sees slow calls',
                evidenceRefs: ['cp-latency'],
              },
            ],
          }),
        }),
      ],
    });
    expect(html).toContain('<td>1, 2</td>');
  });
});
