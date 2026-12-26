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

## Documentation

The full documentation lives in the repository at
[`AgentiX-E/rca-bench-factory`](https://github.com/AgentiX-E/rca-bench-factory):
[architecture](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/architecture.md),
[data model](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/data-model.md),
[target formats](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/target-formats.md)
and the [interactive site](https://agentix-e.github.io/rca-bench-factory/).

## License

Apache-2.0. The IR schema and field contracts are CC BY 4.0; no upstream benchmark
data is redistributed.
