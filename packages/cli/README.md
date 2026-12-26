# @agentix-e/rca-bench-factory-cli

The `rca-bench` command-line interface for `rca-bench-factory`. It drives the
core library over real files: ingest telemetry, apply transform rules, run the
quality gates, export a target format, score the export, and manage evolution
proposals.

- **Runtime**: Node.js `>= 20`, ESM only.
- **Binary**: `rca-bench` (installed from `dist/main.js`).
- **Programmatic entry**: `import { run } from '@agentix-e/rca-bench-factory-cli'`.

## Install and run

```bash
npm install --global @agentix-e/rca-bench-factory-cli
rca-bench --help
rca-bench version
```

The CLI is a thin orchestration layer over `@agentix-e/rca-bench-factory-core`; the
command and flag reference lives in
[`docs/cli-reference.md`](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/cli-reference.md).

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Invocation or data error (bad flag, missing file, invalid bundle, failing score) |

The full command and flag reference is
[`docs/cli-reference.md`](https://github.com/AgentiX-E/rca-bench-factory/blob/master/docs/cli-reference.md).

## License

Apache-2.0.
