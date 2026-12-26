import { describe, expect, it } from 'vitest';
import { exportOpenRca } from '../src/export/openrca.js';
import { exportRcaEval } from '../src/export/rcaeval.js';
import { exportRca100, UMODEL_TYPES } from '../src/export/rca100.js';
import { exportAioPs2025 } from '../src/export/aiops2025.js';
import { AIOPS2025_CATEGORIES } from '../src/export/aiops2025.js';
import { exportCloudOpsBench, CLOUD_OPSBENCH_TAXONOMIES } from '../src/export/cloudopsbench.js';
import { DIFFICULTIES } from '../src/export/difficulty.js';
import { exportOpenRca2 } from '../src/export/openrca2.js';
import { exportItBench, ITBENCH_SCENARIO_CLASSES } from '../src/export/itbench.js';
import {
  AIOPS2025_INSTANCE_TYPES,
  checkAioPs2025Structure,
  checkCloudOpsBenchStructure,
  checkItBenchStructure,
  checkOpenRcaStructure,
  checkOpenRca2Structure,
  checkRca100Structure,
  checkRcaEvalStructure,
  ITBENCH_SCENARIO_DOMAINS,
  RCA100_UMODEL_TYPES,
  scoreExport,
  sha256,
  verifyChecksums,
} from '../src/score/score.js';
import type { RcaEvalSuite } from '../src/export/rcaeval.js';
import { validBundle } from './fixtures.js';

/**
 * Score module tests.
 *
 * Structure checks run against real exporter output (no hand-written CSV), and
 * checksum verification runs against the module's own `sha256` so the anchors are
 * deterministic. The suite asserts that a fully valid export scores 100 and that
 * every individual defect lowers the score.
 */

const openrcaFiles = (): Record<string, string> => exportOpenRca(validBundle()).files;

describe('sha256', () => {
  it('returns the standard SHA-256 digest', () => {
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('checkOpenRcaStructure', () => {
  it('passes a well-formed OpenRCA export', () => {
    const report = checkOpenRcaStructure(openrcaFiles());
    expect(report.passed).toBe(true);
    expect(report.target).toBe('openrca-1.0');
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('fails when query.csv is missing', () => {
    const files = openrcaFiles();
    delete files['order-prod/query.csv'];
    const report = checkOpenRcaStructure(files);
    expect(report.passed).toBe(false);
    expect(report.checks.find((c) => c.id === 'query-csv')?.passed).toBe(false);
  });

  it('fails when record.csv is missing', () => {
    const files = openrcaFiles();
    delete files['order-prod/record.csv'];
    const report = checkOpenRcaStructure(files);
    expect(report.checks.find((c) => c.id === 'record-csv')?.passed).toBe(false);
  });

  it('fails when the answer key leaks into query.csv', () => {
    const files = openrcaFiles();
    files['order-prod/query.csv'] =
      'instruction_id,query,occurrence_window\ncase-001,"root cause component: order",2026-09-06 08:00:00 to 2026-09-06 08:30:00\n';
    const report = checkOpenRcaStructure(files);
    expect(report.checks.find((c) => c.id === 'answer-key-isolated')?.passed).toBe(false);
  });

  it('accepts a task that names the criterion it asks for, the way upstream writes one', () => {
    // Upstream OpenRCA's own task text: "Your task is to identify the root cause
    // reason for the failure during this period." The key name is what the task
    // asks for; the answer is the value beside it. The phrase rule used to read
    // the name alone as leakage, so the real corpus could not pass the guard.
    const files = openrcaFiles();
    files['order-prod/query.csv'] =
      'instruction_id,query,occurrence_window\ncase-001,"Your task is to identify the root cause reason for the failure during this period.",2026-09-06 08:00:00 to 2026-09-06 08:30:00\n';
    const report = checkOpenRcaStructure(files);
    expect(report.checks.find((c) => c.id === 'answer-key-isolated')?.passed).toBe(true);
  });

  it('still fails when the phrase sits beside the value it scores, even in prose', () => {
    const files = openrcaFiles();
    files['order-prod/query.csv'] =
      'instruction_id,query,occurrence_window\ncase-001,"The root cause component is order",2026-09-06 08:00:00 to 2026-09-06 08:30:00\n';
    const report = checkOpenRcaStructure(files);
    expect(report.checks.find((c) => c.id === 'answer-key-isolated')?.passed).toBe(false);
  });

  /**
   * The two isolation checks see different things, and the difference is the
   * whole finding: `answer-key-isolated` reads words, `task-carries-no-scored-value`
   * reads the answer key.
   */
  describe('task-carries-no-scored-value', () => {
    const queryPath = 'order-prod/query.csv';

    it('passes the real export, whose task file carries the window and not the onset', () => {
      const files = openrcaFiles();
      const report = checkOpenRcaStructure(files);
      expect(report.checks.find((c) => c.id === 'task-carries-no-scored-value')?.passed).toBe(true);
      // The file this check exists for: the column that used to hold the answer.
      expect(files[queryPath]).toContain('occurrence_window');
      expect(files[queryPath]).toContain('2026-09-06 08:00:00 to 2026-09-06 08:30:00');
      expect(files[queryPath]).not.toContain('2026-09-06 08:10:00');
    });

    it('fails when a task cell repeats the onset, and the phrase check does not notice', () => {
      const files = openrcaFiles();
      // Exactly the shape the exporter shipped: a column named for the instant,
      // holding the instant. No `root cause ...` token appears anywhere, so
      // `answer-key-isolated` is green while one of three criteria is answered.
      files[queryPath] =
        'instruction_id,query,occurrence_window\ncase-001,"find the root cause",2026-09-06 08:10:00\n';
      const report = checkOpenRcaStructure(files);
      expect(report.checks.find((c) => c.id === 'answer-key-isolated')?.passed).toBe(true);
      expect(report.checks.find((c) => c.id === 'task-carries-no-scored-value')?.passed).toBe(false);
      expect(report.passed).toBe(false);
    });

    it('fails on the component and on the reason as well as on the time', () => {
      for (const value of ['order', 'CPU saturation on the order service']) {
        const files = openrcaFiles();
        files[queryPath] = `instruction_id,query,occurrence_window\ncase-001,"find the root cause","${value}"\n`;
        const report = checkOpenRcaStructure(files);
        expect(
          report.checks.find((c) => c.id === 'task-carries-no-scored-value')?.passed,
          `${value} should not be admitted in a task cell`,
        ).toBe(false);
      }
    });

    it('names the column that leaked, and not the value', () => {
      const files = openrcaFiles();
      files[queryPath] =
        'instruction_id,query,occurrence_window\ncase-001,"find the root cause",2026-09-06 08:10:00\n';
      const detail = checkOpenRcaStructure(files).checks.find(
        (c) => c.id === 'task-carries-no-scored-value',
      )?.detail;
      expect(detail).toContain('occurrence_window');
      // A score report is a document a solver may be shown. It says where to look,
      // not what the answer is.
      expect(detail).not.toContain('2026-09-06 08:10:00');
    });

    it('skips a task row the key does not name, instead of inventing a verdict', () => {
      // `row-alignment` compares *counts*, so an id mismatch passes it. That makes
      // the skip here load-bearing: with no key row there is nothing to compare
      // against, and reporting a pass would be as wrong as reporting a failure.
      const files = openrcaFiles();
      const path = Object.keys(files).find((p) => p.endsWith('/record.csv'))!;
      files[path] = 'instruction_id,prediction\nother-999,"{""1"":{""root cause component"":""x""}}"\n';
      const report = checkOpenRcaStructure(files);
      expect(report.checks.find((c) => c.id === 'task-carries-no-scored-value')?.passed).toBe(true);
      expect(report.checks.find((c) => c.id === 'row-alignment')?.passed).toBe(true);
    });
  });

  it('fails when a ground-truth row declares no scoring points', () => {
    const files = openrcaFiles();
    const path = Object.keys(files).find((p) => p.endsWith('/groundtruth.csv'))!;
    // A row without the column the official evaluator reads would silently
    // divide by zero criterion and score the case 0.
    files[path] = 'task_index,instruction\n1,"find the root cause"\n';
    const report = checkOpenRcaStructure(files);
    expect(report.checks.find((c) => c.id === 'scoring-points-present')?.passed).toBe(false);
  });

  it('fails on a wrong metric header', () => {
    const files = openrcaFiles();
    const path = Object.keys(files).find((p) => p.includes('/telemetry/metric/'))!;
    files[path] = 'wrong,header,here\n';
    const report = checkOpenRcaStructure(files);
    expect(report.checks.find((c) => c.id === 'metric-header')?.passed).toBe(false);
  });

  it('fails when no telemetry files exist', () => {
    const report = checkOpenRcaStructure({ 'order-prod/query.csv': 'a\n', 'order-prod/record.csv': 'b\n' });
    expect(report.passed).toBe(false);
    expect(report.checks.find((c) => c.id === 'telemetry-present')?.passed).toBe(false);
  });
});

describe('checkRcaEvalStructure', () => {
  it('passes a well-formed RE2 export', () => {
    const files = exportRcaEval(validBundle(), 'RE2').files;
    const report = checkRcaEvalStructure(files, 'RE2');
    expect(report.passed).toBe(true);
  });

  it('passes a well-formed RE1 export with no logs or traces', () => {
    const files = exportRcaEval(validBundle(), 'RE1').files;
    const report = checkRcaEvalStructure(files, 'RE1');
    expect(report.passed).toBe(true);
  });

  it('fails RE1 when logs are present', () => {
    const files = exportRcaEval(validBundle(), 'RE2').files;
    const report = checkRcaEvalStructure(files, 'RE1');
    expect(report.checks.find((c) => c.id === 'modality-set')?.passed).toBe(false);
  });

  it('fails RE2 when logs are missing', () => {
    const files = exportRcaEval(validBundle(), 'RE1').files;
    const report = checkRcaEvalStructure(files, 'RE2');
    expect(report.checks.find((c) => c.id === 'modality-set')?.passed).toBe(false);
  });

  it('fails on a non-integer inject time', () => {
    const files = exportRcaEval(validBundle(), 'RE1').files;
    const path = Object.keys(files).find((p) => p.endsWith('inject_time.txt'))!;
    files[path] = 'not-an-integer';
    const report = checkRcaEvalStructure(files, 'RE1');
    expect(report.checks.find((c) => c.id === 'inject-time-format')?.passed).toBe(false);
  });

  it('fails when inject_time.txt is missing', () => {
    const files = exportRcaEval(validBundle(), 'RE1').files;
    const path = Object.keys(files).find((p) => p.endsWith('inject_time.txt'))!;
    delete files[path];
    const report = checkRcaEvalStructure(files, 'RE1');
    expect(report.checks.find((c) => c.id === 'inject-time-format')?.passed).toBe(false);
  });

  it('fails on a wrong logs header', () => {
    const files = exportRcaEval(validBundle(), 'RE2').files;
    const path = Object.keys(files).find((p) => p.endsWith('logs.csv'))!;
    files[path] = 'wrong,header\n';
    const report = checkRcaEvalStructure(files, 'RE2');
    expect(report.checks.find((c) => c.id === 'logs-header')?.passed).toBe(false);
  });
});

describe('verifyChecksums', () => {
  it('passes when every anchor matches', () => {
    const files = openrcaFiles();
    const anchors = Object.fromEntries(Object.entries(files).map(([p, c]) => [p, sha256(c)]));
    const report = verifyChecksums(files, anchors);
    expect(report.passed).toBe(true);
    expect(report.matched).toBe(Object.keys(files).length);
    expect(report.mismatched).toEqual([]);
    expect(report.missing).toEqual([]);
  });

  it('reports mismatched, missing and extra files', () => {
    const files = openrcaFiles();
    const anchors: Record<string, string> = {
      'some/file.csv': sha256('x'),
      'order-prod/query.csv': 'deadbeef',
    };
    const report = verifyChecksums(files, anchors);
    expect(report.passed).toBe(false);
    expect(report.mismatched).toContain('order-prod/query.csv');
    expect(report.missing).toContain('some/file.csv');
    expect(report.extra.length).toBeGreaterThan(0);
  });
});

describe('checkRca100Structure', () => {
  const rca100Files = (): Record<string, string> => exportRca100(validBundle()).files;

  it('passes a well-formed RCA100 export', () => {
    const report = checkRca100Structure(rca100Files());
    expect(report.passed).toBe(true);
    expect(report.target).toBe('rca100');
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('publishes the four vocabulary checks the probe requires, one per field', () => {
    // `scripts/probe-type-misses.mjs:269` throws when one of these is missing, and
    // it is exempt in the inventory because the ids come from the function that
    // publishes them -- the guard fires only if that function loses a check. This
    // is the claim that guard makes, measured: all four are published, once each,
    // on an export that passes. A check renamed or dropped reds here rather than
    // leaving a sentence in the inventory asserting it exists.
    //
    // The four are separate on purpose. `entity-set-in-vocabulary` is scoped to
    // `metrics.json`, the two type clauses read different fields, and
    // `topology-shape` is the structure they all sit in; one check wearing four
    // names would pass a spot check of any single id.
    const report = checkRca100Structure(rca100Files());
    const ids = report.checks.map((check) => check.id);
    for (const id of [
      'topology-shape',
      'entity-types-in-vocabulary',
      'edge-types-in-vocabulary',
      'entity-set-in-vocabulary',
    ]) {
      expect(ids.filter((seen) => seen === id), `${id} must be published exactly once`).toHaveLength(1);
    }
  });

  it('fails when there are no case directories', () => {
    const report = checkRca100Structure({});
    expect(report.checks.find((c) => c.id === 'case-present')?.passed).toBe(false);
  });

  it('fails when a case file is missing', () => {
    const files = rca100Files();
    delete files['cases/case-001/metrics.json'];
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'case-files-complete')?.passed).toBe(false);
  });

  it('fails when the answer key is missing', () => {
    const files = rca100Files();
    delete files['answer_key/case-001.gt.json'];
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'case-files-complete')?.passed).toBe(false);
    expect(report.checks.find((c) => c.id === 'gt-structure')?.passed).toBe(false);
  });

  it('fails on a malformed topology.json', () => {
    const files = rca100Files();
    files['cases/case-001/topology.json'] = 'not json';
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(false);
  });

  it('fails when the topology has empty entities', () => {
    const files = rca100Files();
    files['cases/case-001/topology.json'] = JSON.stringify({ entities: [], edges: [], stats: { entities_total: 0, edges_total: 0 } });
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(false);
  });

  it('fails when the topology lacks a stats object', () => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    delete topo.stats;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(false);
  });

  it('fails when the topology stats do not match the arrays', () => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    topo.stats.entities_total = 999;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(false);
  });

  it('fails when the topology carries no entities field', () => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    delete topo.entities;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(false);
  });

  it('fails when the topology carries no edges field', () => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    delete topo.edges;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(false);
  });

  it('skips a non-object entity entry and lets its references fail to resolve', () => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    topo.entities = ['not-an-entity'];
    topo.stats.entities_total = 1;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(true);
    expect(report.checks.find((c) => c.id === 'entity-refs-resolve')?.passed).toBe(false);
  });

  it('skips an entity without a string id so its modality references dangle', () => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    delete topo.entities[0].id;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(true);
    expect(report.checks.find((c) => c.id === 'root-cause-resolves')?.passed).toBe(true);
    expect(report.checks.find((c) => c.id === 'entity-refs-resolve')?.passed).toBe(false);
  });

  it('skips an entity without a string name so the root cause no longer resolves', () => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    delete topo.entities[0].name;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'topology-shape')?.passed).toBe(true);
    expect(report.checks.find((c) => c.id === 'root-cause-resolves')?.passed).toBe(false);
  });

  it('fails on a dangling entity_id in a modality table', () => {
    const files = rca100Files();
    files['cases/case-001/metrics.json'] = JSON.stringify([{ entity_id: 'ghost' }]);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'entity-refs-resolve')?.passed).toBe(false);
  });

  it('fails on a malformed modality table', () => {
    const files = rca100Files();
    files['cases/case-001/logs.json'] = 'not json';
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'entity-refs-resolve')?.passed).toBe(false);
  });

  it('ignores a modality row without an entity_id', () => {
    const files = rca100Files();
    files['cases/case-001/events.json'] = JSON.stringify([{ reason: 'x' }]);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'entity-refs-resolve')?.passed).toBe(true);
  });

  it('fails on a dangling root-cause entity name', () => {
    const files = rca100Files();
    const gt = JSON.parse(files['answer_key/case-001.gt.json']!);
    gt.root_cause_entities = ['ghost'];
    files['answer_key/case-001.gt.json'] = JSON.stringify(gt);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'root-cause-resolves')?.passed).toBe(false);
  });

  it('ignores a non-string root-cause entity entry', () => {
    const files = rca100Files();
    const gt = JSON.parse(files['answer_key/case-001.gt.json']!);
    gt.root_cause_entities = [42];
    files['answer_key/case-001.gt.json'] = JSON.stringify(gt);
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'root-cause-resolves')?.passed).toBe(true);
  });

  it('fails on a malformed answer key', () => {
    const files = rca100Files();
    files['answer_key/case-001.gt.json'] = 'not json';
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'gt-structure')?.passed).toBe(false);
  });

  it('fails on an answer key missing the four layers', () => {
    const files = rca100Files();
    files['answer_key/case-001.gt.json'] = JSON.stringify({ task_id: 'case-001' });
    const report = checkRca100Structure(files);
    expect(report.checks.find((c) => c.id === 'gt-structure')?.passed).toBe(false);
  });
});

describe('RCA100 projects one UModel table onto four fields', () => {
  // `UMODEL_TYPE` is read at four sites in the exporter -- `entities[].type`,
  // `metrics.entity_set`, `edges[].src_type` and `edges[].dst_type` -- and before
  // this describe the structure check read *none* of them. It read `entities[].id`
  // and `.name` and nothing else; every edge field was never even touched, and
  // `entity_set` had its write site as its only occurrence in the whole package.
  //
  // Four fields, four ghosts, four legal controls. The controls are not padding:
  // a check that rejected every export would satisfy a bare "the ghost is
  // rejected" assertion, so each ghost is paired with the same export unedited.

  const rca100Files = (): Record<string, string> => exportRca100(validBundle()).files;

  /** Rewrite the first entity's `type`, leaving everything else intact. */
  const withEntityType = (type: string): Record<string, string> => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    topo.entities[0].type = type;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    return files;
  };

  /** Rewrite the first edge's `src_type`, `dst_type`, or both. */
  const withEdgeType = (type: string | null, endpoint: 'src' | 'dst' | 'both' = 'both'): Record<string, string> => {
    const files = rca100Files();
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    if (endpoint === 'src' || endpoint === 'both') topo.edges[0].src_type = type;
    if (endpoint === 'dst' || endpoint === 'both') topo.edges[0].dst_type = type;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    return files;
  };

  /** Rewrite the first row's `entity_set` (or delete it) in one modality table. */
  const withEntitySet = (value: string | undefined, file = 'metrics.json'): Record<string, string> => {
    const files = rca100Files();
    const rows = JSON.parse(files[`cases/case-001/${file}`]!);
    if (value === undefined) delete rows[0].entity_set;
    else rows[0].entity_set = value;
    files[`cases/case-001/${file}`] = JSON.stringify(rows);
    return files;
  };

  const checkById = (files: Record<string, string>, id: string): boolean | undefined =>
    checkRca100Structure(files).checks.find((c) => c.id === id)?.passed;

  it('is the exporter image, deduplicated, and not a second list', () => {
    // The composition claim, stated as a figure rather than trusted. Nine rows
    // produce seven words; the two collisions are `pod`/`container` on `k8s.pod`
    // and `node`/`host` on `k8s.node`. If this vocabulary were ever re-listed by
    // hand it would still have seven entries -- which is why the assertion is on
    // the *set* and on the dedup being load-bearing, not on the length alone.
    expect(RCA100_UMODEL_TYPES.length).toBe(7);
    expect(new Set(RCA100_UMODEL_TYPES).size).toBe(RCA100_UMODEL_TYPES.length);
    expect([...UMODEL_TYPES]).toEqual([...RCA100_UMODEL_TYPES]);
    expect(RCA100_UMODEL_TYPES).toContain('apm.service');
    expect(RCA100_UMODEL_TYPES).toContain('k8s.pod');
    expect(RCA100_UMODEL_TYPES).toContain('k8s.node');
  });

  it('accepts a well-formed export, so the checks are not rejecting everything', () => {
    const files = rca100Files();
    expect(checkById(files, 'entity-types-in-vocabulary')).toBe(true);
    expect(checkById(files, 'edge-types-in-vocabulary')).toBe(true);
    expect(checkById(files, 'entity-set-in-vocabulary')).toBe(true);
    expect(checkRca100Structure(files).passed).toBe(true);
  });

  it('rejects an entities[].type outside the vocabulary', () => {
    expect(checkById(withEntityType('GhostType'), 'entity-types-in-vocabulary')).toBe(false);
    // The wrong-field control: a ghost in the entity type must not be reported by
    // the edge check, or the two would be one check wearing two names.
    expect(checkById(withEntityType('GhostType'), 'edge-types-in-vocabulary')).toBe(true);
  });

  it('rejects an edges[].src_type outside the vocabulary', () => {
    // Only `src_type` moves, so this fails if and only if the src clause is real.
    expect(checkById(withEdgeType('GhostType', 'src'), 'edge-types-in-vocabulary')).toBe(false);
    expect(checkById(withEdgeType('GhostType', 'src'), 'entity-types-in-vocabulary')).toBe(true);
  });

  it('rejects an edges[].dst_type outside the vocabulary', () => {
    // Only `dst_type` moves, stated separately for the reason above: the first
    // version of this test moved both endpoints at once, and neutering either clause
    // on its own produced zero failures -- a single test standing in for two claims,
    // which is exactly the shape that reads as coverage without being any.
    expect(checkById(withEdgeType('GhostType', 'dst'), 'edge-types-in-vocabulary')).toBe(false);
    expect(checkById(withEdgeType('GhostType', 'dst'), 'entity-types-in-vocabulary')).toBe(true);
  });

  it('rejects a non-string edge type rather than coercing it', () => {
    const files = withEdgeType('k8s.pod', 'src');
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    topo.edges[0].src_type = 42;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    expect(checkById(files, 'edge-types-in-vocabulary')).toBe(false);
  });

  it('skips a non-object edge instead of reporting a type it could not read', () => {
    // The `!isRecord(edge)` guard above the two endpoint clauses. A topology whose
    // `edges` array carries a `null` is malformed, and the export contract refuses it
    // before a score is taken -- so what this pins is that the vocabulary check does
    // not read `.src_type` off `null` and report a *type* violation for a shape fault.
    // The two are different findings and the message is what a reader acts on.
    const files = withEdgeType('k8s.pod', 'src');
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    topo.edges = [null, ...topo.edges];
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    expect(checkById(files, 'edge-types-in-vocabulary')).toBe(true);
  });

  it('rejects an entity_set outside the vocabulary', () => {
    // The field with no consumer at all. This is the assertion that did not exist.
    expect(checkById(withEntitySet('GhostType'), 'entity-set-in-vocabulary')).toBe(false);
  });

  it('does not require entity_set on a table whose contract does not declare it', () => {
    // The check is scoped to `metrics.json`, and this is why. `entity_set` is
    // `required: true` for that one file and is *not declared at all* for
    // `logs.json`/`traces.json`/`events.json`/`alerts.json`; the emitter declines to
    // write it there and the contract agrees. The first version of the clause
    // required it on every modality row, and its only effect was to reject four
    // files whose contract never asked for the field.
    //
    // Asserted from both sides so this cannot drift into either failure: a table
    // that does not declare the field is accepted without it, and the one that does
    // is still checked.
    for (const file of ['logs.json', 'traces.json', 'events.json', 'alerts.json']) {
      const files = rca100Files();
      const rows = JSON.parse(files[`cases/case-001/${file}`]!);
      expect(rows.length, `${file} has rows to check`).toBeGreaterThan(0);
      expect(Object.hasOwn(rows[0], 'entity_set'), `${file} does not carry entity_set`).toBe(false);
      expect(checkById(files, 'entity-set-in-vocabulary'), file).toBe(true);
    }
    expect(checkById(withEntitySet('GhostType'), 'entity-set-in-vocabulary')).toBe(false);
  });

  it('requires entity_set on a row that carries an entity_id', () => {
    // `entity_set` is `required: true` in the published contract, so an absent one
    // is a defect rather than a skip. Without this case the check could be written
    // as "if present, validate" and pass every test above -- which is the
    // difference between validating a field and validating it when convenient.
    expect(checkById(withEntitySet(undefined), 'entity-set-in-vocabulary')).toBe(false);
  });

  it('rejects a non-string entity type rather than coercing it', () => {
    const files = withEntityType('k8s.pod');
    const topo = JSON.parse(files['cases/case-001/topology.json']!);
    topo.entities[0].type = 42;
    files['cases/case-001/topology.json'] = JSON.stringify(topo);
    expect(checkById(files, 'entity-types-in-vocabulary')).toBe(false);
  });

  it('still rejects a ghost while every other structure check stays green', () => {
    // Isolation, measured: a vocabulary failure must be attributable to the
    // vocabulary clause alone. If a ghost also broke `topology-shape`, a reader
    // could not tell which defect they were looking at.
    const files = withEntityType('GhostType');
    const report = checkRca100Structure(files);
    const failed = report.checks.filter((c) => !c.passed).map((c) => c.id);
    expect(failed).toEqual(['entity-types-in-vocabulary']);
  });
});

describe('checkAioPs2025Structure', () => {
  const aiopsFiles = (): Record<string, string> => exportAioPs2025(validBundle()).files;

  it('passes a well-formed AIOps2025 export', () => {
    const report = checkAioPs2025Structure(aiopsFiles());
    expect(report.passed).toBe(true);
    expect(report.target).toBe('aiops2025');
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('fails when input.json is missing', () => {
    const files = aiopsFiles();
    delete files['input.json'];
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'input-present')?.passed).toBe(false);
  });

  it('fails when groundtruth.jsonl is missing', () => {
    const files = aiopsFiles();
    delete files['groundtruth.jsonl'];
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'groundtruth-present')?.passed).toBe(false);
    expect(report.checks.find((c) => c.id === 'groundtruth-shape')?.passed).toBe(false);
    expect(report.checks.find((c) => c.id === 'key-observations-shape')?.passed).toBe(false);
  });

  it('fails when input.json is not an array', () => {
    const files = aiopsFiles();
    files['input.json'] = '{}';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'entries-present')?.passed).toBe(false);
    expect(report.checks.find((c) => c.id === 'input-shape')?.passed).toBe(false);
  });

  it('fails when input.json is an empty array', () => {
    const files = aiopsFiles();
    files['input.json'] = '[]';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'entries-present')?.passed).toBe(false);
  });

  it('fails when an input entry is not an object', () => {
    const files = aiopsFiles();
    files['input.json'] = JSON.stringify(['not-an-object']);
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'input-shape')?.passed).toBe(false);
  });

  it.each(['uuid', 'description', 'start_time', 'end_time'] as const)(
    'fails when an input entry is missing %s',
    (field) => {
      const files = aiopsFiles();
      const entry: Record<string, string> = {
        uuid: 'case-001',
        description: 'find the root cause',
        start_time: '2026-09-06T00:00:00.000Z',
        end_time: '2026-09-06T00:20:00.000Z',
      };
      delete entry[field];
      files['input.json'] = JSON.stringify([entry]) + '\n';
      const report = checkAioPs2025Structure(files);
      expect(report.checks.find((c) => c.id === 'input-shape')?.passed).toBe(false);
    },
  );

  it('fails when a groundtruth line is malformed JSON', () => {
    const files = aiopsFiles();
    files['groundtruth.jsonl'] = 'not-json\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'groundtruth-shape')?.passed).toBe(false);
  });

  it.each([
    'uuid',
    'fault_category',
    'fault_type',
    'instance_type',
    'service',
    'instance',
    'start_time',
    'end_time',
    'fault_description',
  ] as const)('fails when a groundtruth entry is missing %s', (field) => {
    const files = aiopsFiles();
    const gt = JSON.parse(files['groundtruth.jsonl']!.trim()) as Record<string, unknown>;
    delete gt[field];
    files['groundtruth.jsonl'] = JSON.stringify(gt) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'groundtruth-shape')?.passed).toBe(false);
  });

  it('fails when instance_type is not in the vocabulary', () => {
    const files = aiopsFiles();
    const gt = JSON.parse(files['groundtruth.jsonl']!.trim()) as Record<string, unknown>;
    gt.instance_type = 'unknown';
    files['groundtruth.jsonl'] = JSON.stringify(gt) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'groundtruth-shape')?.passed).toBe(false);
  });

  it('fails when fault_category is not in the vocabulary', () => {
    // The symmetry case for `instance_type` above. A vocabulary is only a check
    // if a value outside it is rejected -- the field used to be validated by
    // `typeof` alone, which accepts every string ever written.
    const files = aiopsFiles();
    const gt = JSON.parse(files['groundtruth.jsonl']!.trim()) as Record<string, unknown>;
    gt.fault_category = 'ghost';
    files['groundtruth.jsonl'] = JSON.stringify(gt) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'groundtruth-shape')?.passed).toBe(false);
  });

  it.each([...AIOPS2025_CATEGORIES])('passes the emitter vocabulary word %s', (category) => {
    // And the other direction. A vocabulary that rejected a word the emitter
    // actually produces would turn a legal export into a scored failure, so
    // every admitted word is walked rather than a representative one.
    const files = aiopsFiles();
    const gt = JSON.parse(files['groundtruth.jsonl']!.trim()) as Record<string, unknown>;
    gt.fault_category = category;
    files['groundtruth.jsonl'] = JSON.stringify(gt) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'groundtruth-shape')?.passed).toBe(true);
  });

  it('fails when key_metrics is not an array', () => {
    const files = aiopsFiles();
    const gt = JSON.parse(files['groundtruth.jsonl']!.trim()) as Record<string, unknown>;
    gt.key_metrics = 'not-an-array';
    files['groundtruth.jsonl'] = JSON.stringify(gt) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'groundtruth-shape')?.passed).toBe(false);
  });

  it('fails when key_observations is not an object', () => {
    const files = aiopsFiles();
    const gt = JSON.parse(files['groundtruth.jsonl']!.trim()) as Record<string, unknown>;
    gt.key_observations = 'not-an-object';
    files['groundtruth.jsonl'] = JSON.stringify(gt) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'key-observations-shape')?.passed).toBe(false);
  });

  it.each(['log', 'metric', 'trace'] as const)('fails when key_observations.%s is not an array', (modality) => {
    const files = aiopsFiles();
    const gt = JSON.parse(files['groundtruth.jsonl']!.trim()) as Record<string, unknown>;
    gt.key_observations = { log: [], metric: [], trace: [], [modality]: 'not-an-array' };
    files['groundtruth.jsonl'] = JSON.stringify(gt) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'key-observations-shape')?.passed).toBe(false);
  });

  it('fails when the uuid sets diverge', () => {
    const files = aiopsFiles();
    const gt = JSON.parse(files['groundtruth.jsonl']!.trim()) as Record<string, unknown>;
    gt.uuid = 'case-other';
    files['groundtruth.jsonl'] = JSON.stringify(gt) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'uuid-alignment')?.passed).toBe(false);
  });

  it('fails when the uuid counts diverge', () => {
    const files = aiopsFiles();
    const input = JSON.parse(files['input.json']!) as Array<Record<string, unknown>>;
    input.push({ uuid: 'case-extra', description: 'x', start_time: '2026-09-06T00:00:00.000Z', end_time: '2026-09-06T00:20:00.000Z' });
    files['input.json'] = JSON.stringify(input, null, 2) + '\n';
    const report = checkAioPs2025Structure(files);
    expect(report.checks.find((c) => c.id === 'uuid-alignment')?.passed).toBe(false);
  });
});

describe('checkCloudOpsBenchStructure', () => {
  const cobFiles = (): Record<string, string> => exportCloudOpsBench(validBundle()).files;

  it('passes a well-formed Cloud-OpsBench export', () => {
    const report = checkCloudOpsBenchStructure(cobFiles());
    expect(report.passed).toBe(true);
    expect(report.target).toBe('cloud-opsbench');
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('fails when there are no metadata.json files', () => {
    const report = checkCloudOpsBenchStructure({});
    expect(report.checks.find((c) => c.id === 'case-present')?.passed).toBe(false);
  });

  it('fails on a malformed metadata.json', () => {
    const files = cobFiles();
    files['cases/case-001/metadata.json'] = 'not json';
    const report = checkCloudOpsBenchStructure(files);
    expect(report.checks.find((c) => c.id === 'metadata-shape')?.passed).toBe(false);
  });

  it('fails when the result triple is missing', () => {
    const files = cobFiles();
    files['cases/case-001/metadata.json'] = JSON.stringify({ namespace: 'order-prod', query: 'q', difficulty: 'medium' });
    const report = checkCloudOpsBenchStructure(files);
    expect(report.checks.find((c) => c.id === 'metadata-shape')?.passed).toBe(false);
  });

  it.each(['namespace', 'query', 'difficulty'] as const)('fails when metadata.%s is not a string', (field) => {
    const files = cobFiles();
    const meta = JSON.parse(files['cases/case-001/metadata.json']!) as Record<string, unknown>;
    delete meta[field];
    files['cases/case-001/metadata.json'] = JSON.stringify(meta);
    const report = checkCloudOpsBenchStructure(files);
    expect(report.checks.find((c) => c.id === 'metadata-shape')?.passed).toBe(false);
  });

  it.each(['fault_taxonomy', 'fault_object', 'root_cause'] as const)('fails when result.%s is not a string', (field) => {
    const files = cobFiles();
    const meta = JSON.parse(files['cases/case-001/metadata.json']!) as Record<string, unknown>;
    const result = meta.result as Record<string, unknown>;
    delete result[field];
    files['cases/case-001/metadata.json'] = JSON.stringify(meta);
    const report = checkCloudOpsBenchStructure(files);
    expect(report.checks.find((c) => c.id === 'metadata-shape')?.passed).toBe(false);
  });

  /**
   * `difficulty` and `result.fault_taxonomy` are enumerated fields with a
   * published domain, so each is checked against that domain rather than against
   * `typeof` alone -- the treatment `instance_type` and `fault_category` receive
   * in AIOps2025. Both directions are asserted: every word the exporter can
   * produce passes, and a word outside the contract does not. One direction
   * alone would not distinguish a check that works from one that rejects
   * everything.
   */
  const cobFilesWith = (patch: Record<string, unknown>, resultPatch: Record<string, unknown> = {}): Record<string, string> => {
    const files = cobFiles();
    const meta = JSON.parse(files['cases/case-001/metadata.json']!) as Record<string, unknown>;
    const result = meta.result as Record<string, unknown>;
    files['cases/case-001/metadata.json'] = JSON.stringify({ ...meta, ...patch, result: { ...result, ...resultPatch } });
    return files;
  };

  it.each(DIFFICULTIES)('accepts the emitted difficulty %s', (word) => {
    const report = checkCloudOpsBenchStructure(cobFilesWith({ difficulty: word }));
    expect(report.passed).toBe(true);
  });

  it('refuses a difficulty outside the vocabulary', () => {
    const report = checkCloudOpsBenchStructure(cobFilesWith({ difficulty: 'trivial' }));
    expect(report.checks.find((c) => c.id === 'metadata-shape')?.passed).toBe(false);
  });

  it.each(CLOUD_OPSBENCH_TAXONOMIES)('accepts the emitted fault_taxonomy %s', (word) => {
    const report = checkCloudOpsBenchStructure(cobFilesWith({}, { fault_taxonomy: word }));
    expect(report.passed).toBe(true);
  });

  it('refuses a fault_taxonomy outside the vocabulary', () => {
    const report = checkCloudOpsBenchStructure(cobFilesWith({}, { fault_taxonomy: 'Ghost_Fault' }));
    expect(report.checks.find((c) => c.id === 'metadata-shape')?.passed).toBe(false);
  });

  it('does not let a legal sibling field rescue an out-of-vocabulary one', () => {
    // The two clauses are independent. A payload that satisfies `difficulty` must
    // not be accepted while `fault_taxonomy` is a ghost, or the pair of checks
    // would collapse into one.
    const report = checkCloudOpsBenchStructure(
      cobFilesWith({ difficulty: DIFFICULTIES[0] }, { fault_taxonomy: 'Ghost_Fault' }),
    );
    expect(report.checks.find((c) => c.id === 'metadata-shape')?.passed).toBe(false);
  });
  /**
   * `difficulty_floor` is the extension v3.102 added beside the claim, and the check treats it the
   * way it treats `difficulty` in one direction and differently in the other: a present word is held
   * to the vocabulary, and an absent key is not a defect. The asymmetry is the whole contract -- a
   * `metadata.json` the upstream benchmark produced carries no such key, so demanding one would
   * score the reference corpus as malformed, while ignoring a present word outside the three would
   * let a payload this exporter cannot produce pass as conformant.
   */
  it.each(DIFFICULTIES)('accepts the emitted floor %s beside the claim', (word) => {
    expect(checkCloudOpsBenchStructure(cobFilesWith({ difficulty_floor: word })).passed).toBe(true);
  });

  it('refuses a floor outside the vocabulary, and a floor that is not a word', () => {
    for (const floor of ['trivial', 'L4', 3, null]) {
      const report = checkCloudOpsBenchStructure(cobFilesWith({ difficulty_floor: floor }));
      expect(report.checks.find((c) => c.id === 'metadata-shape')?.passed, String(floor)).toBe(false);
    }
  });

  it('does not demand the floor, because a file the upstream benchmark wrote has none', () => {
    const files = cobFiles();
    const meta = JSON.parse(files['cases/case-001/metadata.json']!) as Record<string, unknown>;
    delete meta.difficulty_floor;
    files['cases/case-001/metadata.json'] = JSON.stringify(meta);
    expect(checkCloudOpsBenchStructure(files).passed).toBe(true);
  });

});

describe('checkOpenRca2Structure', () => {
  const or2Files = (): Record<string, string> => exportOpenRca2(validBundle()).files;

  it('passes a well-formed OpenRCA 2.0 export', () => {
    const report = checkOpenRca2Structure(or2Files());
    expect(report.passed).toBe(true);
    expect(report.target).toBe('openrca-2.0');
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('fails when there are no causal_path.json files', () => {
    const report = checkOpenRca2Structure({});
    expect(report.checks.find((c) => c.id === 'case-present')?.passed).toBe(false);
  });

  it('fails on a malformed causal_path.json', () => {
    const files = or2Files();
    files['cases/case-001/causal_path.json'] = 'not json';
    const report = checkOpenRca2Structure(files);
    expect(report.checks.find((c) => c.id === 'causal-path-shape')?.passed).toBe(false);
  });

  it('fails when the root_cause is malformed', () => {
    const files = or2Files();
    files['cases/case-001/causal_path.json'] = JSON.stringify({ root_cause: {}, causal_path: [] });
    const report = checkOpenRca2Structure(files);
    expect(report.checks.find((c) => c.id === 'causal-path-shape')?.passed).toBe(false);
  });

  it('fails when causal_path is not an array', () => {
    const files = or2Files();
    const obj = JSON.parse(files['cases/case-001/causal_path.json']!);
    obj.causal_path = 'not-an-array';
    files['cases/case-001/causal_path.json'] = JSON.stringify(obj);
    const report = checkOpenRca2Structure(files);
    expect(report.checks.find((c) => c.id === 'causal-path-shape')?.passed).toBe(false);
  });

  it('fails when a step is missing its three-gate verification', () => {
    const files = or2Files();
    const obj = JSON.parse(files['cases/case-001/causal_path.json']!);
    delete obj.causal_path[0].verification;
    files['cases/case-001/causal_path.json'] = JSON.stringify(obj);
    const report = checkOpenRca2Structure(files);
    expect(report.checks.find((c) => c.id === 'causal-path-shape')?.passed).toBe(false);
  });

  it('fails when a step is not an object', () => {
    const files = or2Files();
    const obj = JSON.parse(files['cases/case-001/causal_path.json']!);
    obj.causal_path = [42];
    files['cases/case-001/causal_path.json'] = JSON.stringify(obj);
    const report = checkOpenRca2Structure(files);
    expect(report.checks.find((c) => c.id === 'causal-path-shape')?.passed).toBe(false);
  });
});

describe('checkItBenchStructure', () => {
  const itbFiles = (): Record<string, string> => exportItBench(validBundle()).files;

  it('passes a well-formed ITBench export', () => {
    const report = checkItBenchStructure(itbFiles());
    expect(report.passed).toBe(true);
    expect(report.target).toBe('itbench');
    expect(report.checks.every((c) => c.passed)).toBe(true);
  });

  it('fails when there are no scenario.json files', () => {
    const report = checkItBenchStructure({});
    expect(report.checks.find((c) => c.id === 'case-present')?.passed).toBe(false);
  });

  it('fails on a malformed scenario.json', () => {
    const files = itbFiles();
    files['scenarios/case-001/scenario.json'] = 'not json';
    const report = checkItBenchStructure(files);
    expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed).toBe(false);
  });

  it.each(['scenario_name', 'scenario_description', 'scenario_domain', 'scenario_class', 'scenario_complexity'] as const)(
    'fails when %s is not a string',
    (field) => {
      const files = itbFiles();
      const obj = JSON.parse(files['scenarios/case-001/scenario.json']!) as Record<string, unknown>;
      delete obj[field];
      files['scenarios/case-001/scenario.json'] = JSON.stringify(obj);
      const report = checkItBenchStructure(files);
      expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed).toBe(false);
    },
  );

  it('fails when scenario_groundtruth is not an object', () => {
    const files = itbFiles();
    const obj = JSON.parse(files['scenarios/case-001/scenario.json']!) as Record<string, unknown>;
    obj.scenario_groundtruth = 'not an object';
    files['scenarios/case-001/scenario.json'] = JSON.stringify(obj);
    const report = checkItBenchStructure(files);
    expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed).toBe(false);
  });

  it.each(['entities', 'fault_propagation_chain', 'fault_conditions'] as const)(
    'fails when diagnosis.%s is not an array',
    (field) => {
      const files = itbFiles();
      const obj = JSON.parse(files['scenarios/case-001/scenario.json']!) as Record<string, unknown>;
      const gt = obj.scenario_groundtruth as Record<string, unknown>;
      const diagnosis = gt.diagnosis as Record<string, unknown>;
      delete diagnosis[field];
      files['scenarios/case-001/scenario.json'] = JSON.stringify(obj);
      const report = checkItBenchStructure(files);
      expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed).toBe(false);
    },
  );

  /**
   * The three enumerated metadata fields carry a published domain, so each is
   * checked against that domain rather than against `typeof` alone. Both
   * directions are asserted for the same reason as Cloud-OpsBench's: accepting
   * everything and rejecting everything both pass an accepts-only suite.
   */
  const itbFilesWith = (field: string, value: unknown): Record<string, string> => {
    const files = itbFiles();
    const obj = JSON.parse(files['scenarios/case-001/scenario.json']!) as Record<string, unknown>;
    files['scenarios/case-001/scenario.json'] = JSON.stringify({ ...obj, [field]: value });
    return files;
  };

  it.each(ITBENCH_SCENARIO_DOMAINS)('accepts the emitted scenario_domain %s', (word) => {
    const report = checkItBenchStructure(itbFilesWith('scenario_domain', word));
    expect(report.passed).toBe(true);
  });

  it('refuses a scenario_domain outside the vocabulary', () => {
    // `CISO` and `FinOps` are real ITBench personas that this converter does not
    // target, so they are the exact words a widened check must still refuse.
    const report = checkItBenchStructure(itbFilesWith('scenario_domain', 'CISO'));
    expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed).toBe(false);
  });

  it.each(ITBENCH_SCENARIO_CLASSES)('accepts the emitted scenario_class %s', (word) => {
    const report = checkItBenchStructure(itbFilesWith('scenario_class', word));
    expect(report.passed).toBe(true);
  });

  it('refuses a scenario_class outside the vocabulary', () => {
    const report = checkItBenchStructure(itbFilesWith('scenario_class', 'GhostClass'));
    expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed).toBe(false);
  });

  it.each(DIFFICULTIES)('accepts the emitted scenario_complexity %s', (word) => {
    const report = checkItBenchStructure(itbFilesWith('scenario_complexity', word));
    expect(report.passed).toBe(true);
  });

  it('refuses a scenario_complexity outside the vocabulary', () => {
    const report = checkItBenchStructure(itbFilesWith('scenario_complexity', 'trivial'));
    expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed).toBe(false);
  });

  it('does not let a legal sibling field rescue an out-of-vocabulary one', () => {
    const files = itbFilesWith('scenario_domain', 'CISO');
    const obj = JSON.parse(files['scenarios/case-001/scenario.json']!) as Record<string, unknown>;
    obj.scenario_class = ITBENCH_SCENARIO_CLASSES[0];
    files['scenarios/case-001/scenario.json'] = JSON.stringify(obj);
    const report = checkItBenchStructure(files);
    expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed).toBe(false);
  });
  it.each(DIFFICULTIES)('accepts the emitted floor %s beside the complexity claim', (word) => {
    expect(checkItBenchStructure(itbFilesWith('scenario_complexity_floor', word)).passed).toBe(true);
  });

  it('refuses a floor outside the vocabulary, and does not demand one', () => {
    for (const floor of ['trivial', 'L4', 3]) {
      const report = checkItBenchStructure(itbFilesWith('scenario_complexity_floor', floor));
      expect(report.checks.find((c) => c.id === 'scenario-shape')?.passed, String(floor)).toBe(false);
    }
    const files = itbFiles();
    const obj = JSON.parse(files['scenarios/case-001/scenario.json']!) as Record<string, unknown>;
    delete obj.scenario_complexity_floor;
    files['scenarios/case-001/scenario.json'] = JSON.stringify(obj);
    expect(checkItBenchStructure(files).passed).toBe(true);
  });
});

describe('scoreExport', () => {
  it('scores 100 for a fully valid export with matching anchors', () => {
    const files = openrcaFiles();
    const anchors = Object.fromEntries(Object.entries(files).map(([p, c]) => [p, sha256(c)]));
    const report = scoreExport('openrca-1.0', files, anchors);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('scores lower when the structure fails', () => {
    const files = openrcaFiles();
    delete files['order-prod/record.csv'];
    const report = scoreExport('openrca-1.0', files);
    expect(report.passed).toBe(false);
    expect(report.score).toBeLessThan(100);
  });

  it('scores lower when a checksum mismatches', () => {
    const files = openrcaFiles();
    const anchors = Object.fromEntries(Object.entries(files).map(([p, c]) => [p, sha256(c)]));
    anchors['order-prod/query.csv'] = 'deadbeef';
    const report = scoreExport('openrca-1.0', files, anchors);
    expect(report.passed).toBe(false);
    expect(report.score).toBeLessThan(100);
  });

  it('scores 100 for a valid RCAEval export without anchors', () => {
    const files = exportRcaEval(validBundle(), 'RE2').files;
    const report = scoreExport('rcaeval-re2', files);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('scores 100 for a valid RE1 export', () => {
    const files = exportRcaEval(validBundle(), 'RE1').files;
    const report = scoreExport('rcaeval-re1', files);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('scores 100 for a valid RE3 export of a code-level fault', () => {
    const bundle = validBundle({ cases: [validBundle().cases[0]!] });
    bundle.cases[0]!.fault.category = 'code';
    const files = exportRcaEval(bundle, 'RE3').files;
    const report = scoreExport('rcaeval-re3', files);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('scores 100 for a valid RCA100 export', () => {
    const files = exportRca100(validBundle()).files;
    const report = scoreExport('rca100', files);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('scores 100 for a valid AIOps2025 export', () => {
    const files = exportAioPs2025(validBundle()).files;
    const report = scoreExport('aiops2025', files);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('scores 100 for a valid Cloud-OpsBench export', () => {
    const files = exportCloudOpsBench(validBundle()).files;
    const report = scoreExport('cloud-opsbench', files);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('scores 100 for a valid OpenRCA 2.0 export', () => {
    const files = exportOpenRca2(validBundle()).files;
    const report = scoreExport('openrca-2.0', files);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('scores 100 for a valid ITBench export', () => {
    const files = exportItBench(validBundle()).files;
    const report = scoreExport('itbench', files);
    expect(report.passed).toBe(true);
    expect(report.score).toBe(100);
  });

  it('throws for an unknown target (programmer error)', () => {
    expect(() => scoreExport('unknown' as never, {})).toThrow(/target/i);
  });
});
