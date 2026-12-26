# @agentix-e/rca-bench-factory-core

Core library of `rca-bench-factory`: the four-layer IR, the deterministic
seven-strategy transform engine, entity normalization, the G1–G5 quality gates,
the exporters for the seven supported RCA benchmarks, and the official-metric
scorers.

- **Runtime**: Node.js `>= 20`, ESM only (`"type": "module"`).
- **Entry point**: `import { … } from '@agentix-e/rca-bench-factory-core'` (`dist/index.js`,
  types in `dist/index.d.ts`).
- **Deterministic core**: transforms, gates, exporters and scorers are pure
  functions over explicit inputs; provider adapters are constructed explicitly.

## Install

```bash
npm install @agentix-e/rca-bench-factory-core@1.0.0
```

Pin `@1.0.0` (or a later release): the `0.0.0` version on npm is a name-reservation
placeholder with no code.

## Quick start

```ts
import {
  assembleBundle,
  describeScore,
  exportRca100,
  runAllGates,
  scoreExport,
} from '@agentix-e/rca-bench-factory-core';

// A draft is loose, untrusted input: graph + case + signals.
const assembled = assembleBundle(draft);            // { ok: true, bundle } | { ok: false, error }
if (!assembled.ok) throw new Error(assembled.error);

// G1–G5 gates; finalStatus is admitted, quarantined or rejected.
const { report } = runAllGates(assembled.bundle, { g1: { requiresQuery: false, requiredSignals: ['metric'] } });

// Exporters take the bundle (topology + case signals), never (case, signals).
const { files, skipped } = exportRca100(assembled.bundle);
const score = scoreExport('rca100', files);         // field-contract score + terms + per-check detail
console.log(describeScore(score));                  // 'score 100 of 100 over 9 structure check(s)'
```

For reading telemetry files, live backends or an official corpus, the companion
[`@agentix-e/rca-bench-factory-cli`](https://www.npmjs.com/package/@agentix-e/rca-bench-factory-cli)
package wraps this library; the complete guide, field contracts and examples live in
the [rca-bench-factory repository](https://github.com/AgentiX-E/rca-bench-factory):

- [User guide](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/user-guide.md)
- [Data model](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/data-model.md)
- [Target formats](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/target-formats.md)
- [Architecture](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/architecture.md)
- [Interactive site](https://agentix-e.github.io/rca-bench-factory/)

## What it contains

| Module | Responsibility |
| --- | --- |
| `ir/` | Bundle model, Zod schemas, type guards and the bundle assembler |
| `ingest/` | Flat-file and OTLP JSON ingest, plus the T2 backend readers |
| `transform/` | Seven strategies and the batch engine with quarantine accounting |
| `entity/` | Entity graph index and alias resolution |
| `gates/` | G1 structural, G2 temporal, G3 validity, G4 coverage and G5 anti-pollution gates |
| `export/` | OpenRCA 1.0 / 2.0, RCAEval RE1–RE3, RCA100, AIOps2025, Cloud-OpsBench and ITBench exporters |
| `score/` | Structure checks, checksum verification and each target's official metric |
| `fault/` | Fault collector and historical importer |
| `evolution/` | Self-evolution governance (HITL checkpoints and red lines) |
| `pack/` | Reproducible `tar.gz` writer and manifest |
| `report/` | Static HTML report renderers |

## Guarantees

- Every non-empty source record becomes a signal or a quarantine entry; the transform
  engine maintains `inputCount === outputCount + quarantineCount`.
- Exporters report skipped cases with a reason instead of repairing them silently.
- Gates and scorers are deterministic functions over explicit inputs.

## License

Apache-2.0. The IR schema and field contracts are CC BY 4.0; no upstream benchmark
data is redistributed.
