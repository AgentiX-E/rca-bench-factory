#!/usr/bin/env node
/**
 * Apply the five Chaos Mesh documents the planner emits to a real cluster.
 *
 * `injector.test.ts` and `injector-crd.test.ts` hold the mapping against a
 * literal table and against Chaos Mesh's published OpenAPI schemas. Neither
 * asks the controller whether the document is an experiment it will inject:
 * the CRD walker checks field names and bounds, not whether `NetworkChaos`
 * with `direction: to` has a target, and a schema is not a status writer. This
 * script is the missing third leg -- it applies one document per fault kind,
 * reads the controller's own status and reports what the cluster said.
 *
 * It needs a running cluster with Chaos Mesh installed (the workflow
 * `.github/workflows/injection-cluster.yml` provisions one), and it refuses to
 * run without `--namespace` and `--target` so a mis-typed invocation cannot
 * point an experiment at the runner's own namespace.
 *
 * The verdict is printed as JSON, and `--report <path>` also writes it to a file;
 * the script itself neither exits nor sets a status, because the workflow reads
 * the report and decides -- that is the same separation every tool in this tree
 * keeps from the inventory of gate exits.
 *
 *   node scripts/verify-injection-on-cluster.mjs --namespace injection-demo --target checkout --report /tmp/report.json
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (value === undefined || value.startsWith('--')) return undefined;
  return value;
}

function kubectl(args) {
  try {
    return {
      ok: true,
      stdout: execFileSync('kubectl', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
      stderr: '',
    };
  } catch (error) {
    const stderr = typeof error.stderr === 'string' ? error.stderr : String(error.stderr ?? '');
    const stdout = typeof error.stdout === 'string' ? error.stdout : String(error.stdout ?? '');
    return { ok: false, stdout, stderr: stderr || stdout || error.message };
  }
}

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

async function main() {
  const namespace = argValue('--namespace');
  const target = argValue('--target');
  if (namespace === undefined || target === undefined) {
    console.error('usage: verify-injection-on-cluster.mjs --namespace <ns> --target <label-value>');
    return undefined;
  }
  const reportPath = argValue('--report');
  const durationSeconds = Number(argValue('--duration') ?? 20);
  const { planInjection, readInjectionStatus, CHAOS_MESH_FAULT_TYPES } = await import(
    pathToFileURL(resolve(ROOT, 'packages/core/dist/index.js')).href
  );
  const workDir = mkdtempSync(join(tmpdir(), 'rca-injection-'));
  const results = [];

  for (const faultType of CHAOS_MESH_FAULT_TYPES) {
    const planned = planInjection({
      faultType,
      targetEntityId: target,
      namespace,
      durationSeconds,
      parameters: faultType === 'disk' ? { volumePath: '/data', percent: 100 } : undefined,
    });
    if (!planned.ok) {
      results.push({ faultType, ok: false, stage: 'plan', detail: planned.error });
      console.log(`FAIL ${faultType}: plan refused: ${planned.error}`);
      continue;
    }
    const { kind, manifest } = planned.plan;
    const name = manifest.metadata.name;
    const manifestPath = join(workDir, `${faultType}.json`);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

    const applied = kubectl(['apply', '-f', manifestPath]);
    if (!applied.ok) {
      results.push({ faultType, ok: false, stage: 'apply', detail: (applied.stderr || applied.stdout).trim() });
      console.log(`FAIL ${faultType} (${kind}): apply refused: ${(applied.stderr || applied.stdout).trim()}`);
      continue;
    }

    let reading = null;
    let statusSeen = null;
    let failure = null;
    const deadline = Date.now() + 90_000;
    while (Date.now() < deadline) {
      const got = kubectl(['get', kind, name, '-n', namespace, '-o', 'json']);
      if (got.ok) {
        const object = JSON.parse(got.stdout);
        statusSeen = object.status ?? null;
        reading = readInjectionStatus(statusSeen);
        if (reading.applied === true) break;
        if (reading.applied === false) {
          failure = `controller reported ${String(reading.phase)}`;
          break;
        }
      }
      await sleep(2_000);
    }

    if (reading?.applied === true) {
      results.push({ faultType, kind, ok: true, phase: reading.phase, status: statusSeen });
      console.log(`PASS ${faultType} (${kind}): ${String(reading.phase)}`);
    } else {
      const detail = failure ?? `no applied status within 90s: ${JSON.stringify(statusSeen)}`;
      results.push({ faultType, kind, ok: false, stage: 'status', detail, status: statusSeen });
      console.log(`FAIL ${faultType} (${kind}): ${detail}`);
      console.log('  status:', JSON.stringify(statusSeen));
      const describe = kubectl(['describe', kind, name, '-n', namespace]);
      if (describe.ok || describe.stdout || describe.stderr) {
        console.log('  describe:', (describe.stdout || describe.stderr).split('\n').slice(-25).join('\n'));
      }
    }

    kubectl(['delete', kind, name, '-n', namespace, '--ignore-not-found', '--wait=false']);
    // Let the controller recover the pod before the next experiment targets it.
    await sleep(3_000);
  }

  const failed = results.filter((r) => !r.ok);
  const report = { namespace, target, total: results.length, passed: results.length - failed.length, results };
  console.log(JSON.stringify(report, null, 2));
  if (reportPath !== undefined) writeFileSync(reportPath, JSON.stringify(report, null, 2));
  return undefined;
}

await main();
