import { normalizeFaultType } from '../fault/collector.js';
import type { EntityGraph, FaultCase, FaultCategory, IrBundle } from '../ir/types.js';
import type { ExportOutcome, ExportedFiles, SkippedCase } from './openrca.js';
import { assertExportableBundle } from './guard.js';
import { projectDifficulty } from './difficulty.js';

/**
 * Cloud-OpsBench exporter (outcome ground-truth contract).
 *
 * Cloud-OpsBench (arXiv 2603.00468) is an agentic, State-Snapshot benchmark. Its
 * per-case layout is:
 *
 *   benchmark/<system>/<fault_category>/<case_id>/
 *     metadata.json       # fault label + namespace + query + difficulty + ground truth
 *     tool_cache.json     # pre-rendered tool responses (the Digital Twin)
 *     code/               # trimmed source (Online Boutique only)
 *     raw_data/
 *       alert.json        # alert + anomaly evidence
 *       k8s_states.json   # Kubernetes object snapshots
 *       logs.json         # service/container logs
 *       metrics.csv       # time-series metrics (absent for early-lifecycle faults)
 *
 * The `result` object of `metadata.json` is the outcome ground truth
 * ⟨Stage, Component, Root Cause⟩ = ⟨fault_taxonomy, fault_object, root_cause⟩,
 * which drives the Component/ Fault-Type/ Joint-RCA accuracy scores.
 *
 * This exporter emits the verifiable, static part - `metadata.json` - and is
 * deliberately honest about the rest: `tool_cache.json`, `k8s_states.json` and
 * `code/` require a live Kubernetes snapshot, and `process-label/`/`golden-
 * trajectory/` require expert annotation, so they are not produced from a
 * per-case IR (same boundary as the AIOps2025 Parquet telemetry).
 */

export const CLOUD_OPSBENCH_TARGET_ID = 'cloud-opsbench';
export const CLOUD_OPSBENCH_CONTRACT_VERSION = 'v1';

/**
 * Map an IR fault *mechanism* category onto a Cloud-OpsBench *lifecycle-stage*
 * taxonomy. The two vocabularies are orthogonal, so this is a documented
 * best-effort mapping, not a one-to-one equivalence.
 *
 * ## Why these eight words
 *
 * The table used to publish `Service_Fault` and `Code_Fault` and to share
 * `Runtime_Fault` between two rows. None of those three words occurs in the
 * corpus: the 754 `metadata.json` files of `LLM4Ops/Cloud-OpsBench` (v1.0.1)
 * write eight distinct taxonomy values -- `Scheduling_Fault` (164),
 * `Runtime_Fault` (141), `Application_Code_Defect` (98), `Service_Routing_Fault`
 * (91), `Startup_Fault` (86), `Performance_Fault` (76), `Admission_Fault` (58)
 * and `Infrastructure_Fault` (40) -- so 411 of the 754 real files carried a word
 * the structure check refused (finding 797). A vocabulary that rejects the
 * benchmark it describes is not a projection, and three words the corpus never
 * writes are not contract either.
 *
 * Eight IR categories and eight stage words make the table a bijection: every
 * row is a word the corpus attests and every corpus word has a row, which is
 * what lets the round trip re-emit any case's taxonomy. Six rows are the
 * mechanism that names the stage (`resource` -> performance, `network` ->
 * infrastructure, `runtime` -> runtime, `middleware` -> service routing, `code`
 * -> application code defect, `config` -> startup). The last two cells are the
 * leftover cells of the projection rather than a claim about the corpus: a
 * missing prerequisite refused before the workload runs (`dependency` ->
 * admission) and an unclassified mechanism placed at the earliest stage that
 * can still refuse a workload (`unknown` -> scheduling).
 */
export const TAXONOMY_BY_CATEGORY: Record<FaultCategory, string> = {
  resource: 'Performance_Fault',
  network: 'Infrastructure_Fault',
  runtime: 'Runtime_Fault',
  middleware: 'Service_Routing_Fault',
  code: 'Application_Code_Defect',
  config: 'Startup_Fault',
  dependency: 'Admission_Fault',
  unknown: 'Scheduling_Fault',
};

/**
 * Every word `result.fault_taxonomy` can carry.
 *
 * This projection table's image. Composed from `Object.values` rather than
 * re-listed, so a row edit moves the vocabulary with it -- a hand-written copy
 * would be the third-source defect `validity.test.ts` names, and would silently
 * disagree the first time a row changed. The table is a bijection today, so the
 * `new Set` removes nothing; it stays so that a future shared row cannot double
 * a word in the vocabulary.
 */
export const CLOUD_OPSBENCH_TAXONOMIES: readonly string[] = [...new Set(Object.values(TAXONOMY_BY_CATEGORY))];

/** Normalise the fault type to Cloud-OpsBench's snake_case root-cause token. */
function rootCauseFor(faultType: string): string {
  return normalizeFaultType(faultType).replace(/-/g, '_');
}

/** Build the `metadata.json` object for one case. */
export function buildCloudOpsBenchMetadata(fc: FaultCase, graph: EntityGraph): Record<string, unknown> {
  const level = projectDifficulty({ case: fc, graph });
  return {
    namespace: fc.system,
    query: fc.query ?? fc.groundTruth.rootCauseReason,
    // The level the case claims, then the level its own structure supports. The second key is the
    // repair for finding 553: `difficulty` alone published a judgement in a field a consumer reads
    // as a measurement, and six of the thirty-four shipped cases claim above their floor.
    difficulty: level.difficulty,
    difficulty_floor: level.floor,
    result: {
      fault_taxonomy: TAXONOMY_BY_CATEGORY[fc.fault.category],
      fault_object: fc.groundTruth.rootCauseComponent,
      root_cause: rootCauseFor(fc.fault.type),
    },
  };
}


/**
 * Export a bundle to the Cloud-OpsBench `metadata.json` contract.
 *
 * Cases with no root-cause component are skipped with a reason, never silently
 * dropped (the outcome ground truth would be unanswerable without a component).
 */
export function exportCloudOpsBench(bundle: IrBundle): ExportOutcome {
  assertExportableBundle(bundle);
  const files: ExportedFiles = {};
  const skipped: SkippedCase[] = [];

  for (const fc of bundle.cases) {
    if (fc.groundTruth.rootCauseComponent === '') {
      skipped.push({ caseId: fc.caseId, reason: 'missing root-cause component' });
      continue;
    }
    files[`cases/${fc.caseId}/metadata.json`] =
      JSON.stringify(buildCloudOpsBenchMetadata(fc, bundle.graph), null, 2) + '\n';
  }

  return { files, skipped };
}
