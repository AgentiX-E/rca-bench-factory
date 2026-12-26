# @agentix-e/rca-bench-factory-cli

The `rca-bench` command-line interface for `rca-bench-factory`. It drives the
core library over real files: ingest telemetry, apply transform rules, run the
quality gates, export a target format, score the export, and manage evolution
proposals.

- **Runtime**: Node.js `>= 20`, ESM only.
- **Binary**: `rca-bench` (installed from `dist/main.js`).
- **Programmatic entry**: `import { run } from '@agentix-e/rca-bench-factory-cli'`.

## Install

```bash
npm install --global @agentix-e/rca-bench-factory-cli@1.0.0
rca-bench version
rca-bench --help
```

Pin `@1.0.0` (or a later release): the `0.0.0` version on npm is a name-reservation
placeholder with no code. The matching `@agentix-e/rca-bench-factory-core` package is
installed automatically.

## Quick start

Run the eight-step walkthrough with the example inputs from the
[User guide](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/user-guide.md#5-end-to-end-walkthrough),
or use your own files:

```bash
rca-bench source --path metrics.csv --signal-kind metric --assume-offset-minutes 480
rca-bench transform --input records.json --rules rules.json
rca-bench case --input draft.json --output bundle.json
rca-bench gate --input bundle.json --target rca100
rca-bench export --target rca100 --input bundle.json --out-dir ./out
rca-bench score --target rca100 --dir ./out
rca-bench report --input bundle.json --target rca100 --output report.html
```

Every command supports `--help` (`rca-bench <command> --help`), and
`rca-bench help <command>` prints the same reference no matter how it is spelled.

## Commands

| Command | What it does |
| --- | --- |
| `help`, `version` | Print usage or the semantic version |
| `pull` | Pull live telemetry from a T2 backend (Prometheus, Jaeger, Loki, Elasticsearch, ClickHouse, Kubernetes) |
| `source` | Ingest a flat CSV/TSV/JSONL/JSON file into IR signals |
| `ingest` | Ingest an official benchmark dataset slice into an IR bundle |
| `transform` | Apply the seven transform strategies to source records |
| `case` | Assemble a validated IR bundle from a case draft |
| `gate` | Run the G1–G5 quality gates on a bundle for a target |
| `export` | Export a bundle to OpenRCA 1.0/2.0, RCAEval RE1–RE3, RCA100, AIOps2025, Cloud-OpsBench or ITBench |
| `score` | Verify an exported directory against a target field contract |
| `official` | Run the target's published metric (oracle + mutation grid) |
| `report` | Render coverage, gates and score into a self-contained HTML report |
| `dashboard` | Render a quality-gate dashboard from recorded gate reports |
| `hitl-budget` | Check recorded HITL timings against the person-day budget |
| `mapping` | Render the mapping workbench (rule diff, sample preview, batch approval) |
| `annotation` | Render the annotation workbench (timeline, causal chain, checkpoints, agreement) |
| `pack` | Pack a directory into a byte-reproducible `tar.gz` with a SHA-256 manifest |
| `evolve` | Propose, approve, reject, apply or roll back a self-evolution proposal |

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Invocation or data error (bad flag, missing file, invalid bundle, failing score) |

Warnings that report skipped cases or quarantined records are printed on stderr without
changing a successful exit code; errors name the offending flag, path or field and write
nothing.

## Documentation

- [User guide](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/user-guide.md)
- [CLI reference](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/cli-reference.md)
- [Release notes and package layout](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/release.md)
- [Interactive site](https://agentix-e.github.io/rca-bench-factory/)

## License

Apache-2.0.
