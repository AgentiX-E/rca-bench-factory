import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * The label half of the OpenRCA 1.0 round trip.
 *
 * A slice ships telemetry only. Its labels are two unkeyed CSV tables upstream
 * keeps beside the telemetry, and `gen-openrca-cases.mjs` refuses to pair them
 * unless they are named `query.csv` and `record.csv` in one directory. The
 * registry's assets download under their asset id (`<id>.csv`), so the name
 * the join needs and the name a download produces disagree, and this script is
 * the one place that disagreement is resolved: it maps a slice to the label
 * files of its system, fetches both through `fetch-official.mjs` (so the pins
 * and the digests are verified by the one fetcher rather than a second copy),
 * and renames them to the two names the join reads.
 *
 * ## What is asserted, and why each half can fail on its own
 *
 * The mapping is asserted against the committed registry, not against a fixture:
 * a label asset id the script prints that the registry does not hold would fetch
 * nothing, and a label file the registry holds that the script never asks for is
 * a pin nothing checks. The network half is answered by a loopback server, with
 * `--registry` pointing at a fixture registry, so the script is run the way the
 * workflow runs it and the files on disk are compared byte for byte.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'fetch-openrca-labels.mjs');

/**
 * The scripts this file executes. Rule 7 of `gate-sites-are-proven.test.ts`
 * reconciles this declaration against the spawn calls below.
 */
const DRIVES = ['scripts/fetch-openrca-labels.mjs'];
const REGISTRY = resolve(ROOT, 'golden-master', 'official-assets.json');

/** Suite budget: one spawn per case plus the fetches over loopback. */
const FILE_TIMEOUT_MS = 60_000;

const QUERY = 'instruction_id,query,occurrence_window\n1,"task",2020-04-11 10:00:00 to 2020-04-11 10:30:00\n';
const RECORD = 'instruction_id,prediction\n1,"{}"\n';

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

interface Outcome {
  status: number;
  stdout: string;
  stderr: string;
}

/** Synchronous run, for the refusals that never touch the network. */
function run(args: string[]): Outcome {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', cwd: ROOT });
  return { status: result.status ?? -1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

/** Asynchronous run, so the loopback server in this process can answer the child. */
function runAsync(args: string[]): Promise<Outcome> {
  return new Promise((settle) => {
    const child = spawn(process.execPath, [SCRIPT, ...args], {
      cwd: ROOT,
      env: { ...process.env, RCA_BENCH_FETCH_BACKOFF: '0' },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', (error) => settle({ status: -1, stdout, stderr: error.message }));
    child.on('close', (code) => settle({ status: code ?? -1, stdout, stderr }));
  });
}

interface Asset {
  id: string;
  anchor: string;
  url: string;
  fetchable: boolean;
  sha256: string | null;
  bytes: number | null;
  extractsTo: string | null;
}

const registry = JSON.parse(readFileSync(REGISTRY, 'utf8')) as { assets: Asset[] };
const slices = registry.assets
  .filter((asset) => asset.anchor === 'openrca-1.0' && asset.extractsTo === asset.id)
  .map((asset) => asset.id);

/** The two asset ids the script plans for one slice, without fetching anything. */
function planFor(slice: string): string[] {
  const planned = run(['--plan', '--slice', slice]);
  expect(planned.status, planned.stderr).toBe(0);
  return planned.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

let server: ReturnType<typeof createServer>;
let origin = '';

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

server = createServer((request, response) => {
  if (request.url === '/Telecom/query.csv') {
    response.writeHead(200, { 'content-type': 'text/csv' }).end(QUERY);
    return;
  }
  if (request.url === '/Telecom/record.csv') {
    response.writeHead(200, { 'content-type': 'text/csv' }).end(RECORD);
    return;
  }
  response.writeHead(404, { 'content-type': 'text/plain' }).end('no');
});

describe('scripts/fetch-openrca-labels.mjs · the slice to label mapping', () => {
  it('covers all six OpenRCA 1.0 slices', () => {
    expect(slices).toHaveLength(6);
  });

  it('plans, for every slice, two label assets the registry actually holds', () => {
    for (const slice of slices) {
      const ids = planFor(slice);
      expect(ids, slice).toHaveLength(2);
      expect(ids[0]).toMatch(/-query$/);
      expect(ids[1]).toMatch(/-record$/);
      for (const id of ids) {
        const asset = registry.assets.find((candidate) => candidate.id === id);
        expect(asset, `${slice} plans '${id}', which the registry does not hold`).toBeDefined();
        expect(asset!.anchor).toBe('openrca-1.0');
        expect(asset!.fetchable).toBe(true);
        expect(asset!.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(asset!.bytes).toBeGreaterThan(0);
        expect(asset!.url.startsWith('https://huggingface.co/')).toBe(true);
      }
    }
  });

  it('pairs the two label files of one system in one upstream directory', () => {
    for (const slice of slices) {
      const [queryId, recordId] = planFor(slice);
      const query = registry.assets.find((asset) => asset.id === queryId)!;
      const record = registry.assets.find((asset) => asset.id === recordId)!;
      const queryParts = query.url.split('/');
      const recordParts = record.url.split('/');
      expect(queryParts.slice(0, -1)).toEqual(recordParts.slice(0, -1));
      expect(queryParts.at(-1)).toBe('query.csv');
      expect(recordParts.at(-1)).toBe('record.csv');
    }
  });

  it('gives early and late slices of one system the same labels, and separates the two Market clusters', () => {
    expect(planFor('openrca-telecom-dates-early')).toEqual(planFor('openrca-telecom-dates-late'));
    expect(planFor('openrca-bank-dates-early')).toEqual(planFor('openrca-bank-dates-late'));
    expect(planFor('openrca-market-cloudbed-1')).not.toEqual(planFor('openrca-market-cloudbed-2'));
  });
});

describe('scripts/fetch-openrca-labels.mjs · refusals', () => {
  it('requires --slice and names the slices it knows', () => {
    const missing = run([]);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toMatch(/--slice is required/);
    expect(missing.stderr).toContain('openrca-telecom-dates-early');
  });

  it('refuses a slice it does not know rather than guessing a label system', () => {
    const result = run(['--plan', '--slice', 'openrca-solaris']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/not an OpenRCA 1\.0 slice/);
    expect(result.stderr).toContain('openrca-telecom-dates-early');
  });

  it('refuses a flag without a value instead of reading the next flag as one', () => {
    const result = run(['--slice', '--plan']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/--slice requires a value/);
  });

  it('requires --out when it is asked to fetch rather than plan', () => {
    const result = run(['--slice', 'openrca-telecom-dates-early']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/--out is required/);
  });
});

describe('scripts/fetch-openrca-labels.mjs · fetching through the registry pins', { timeout: FILE_TIMEOUT_MS }, () => {
  it('downloads both label tables and writes them under the names the join reads', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fetch-openrca-labels-'));
    try {
      const registryPath = join(dir, 'registry.json');
      writeFileSync(
        registryPath,
        JSON.stringify({
          schema: 'rca-bench-official-assets/1',
          note: '',
          assets: [
            {
              id: 'openrca-labels-telecom-query',
              anchor: 'openrca-1.0',
              url: `${origin}/Telecom/query.csv`,
              license: 'MIT',
              licenseSource: 'https://example.invalid/LICENSE',
              fetchable: true,
              sha256: sha256(QUERY),
              bytes: Buffer.byteLength(QUERY),
              extractsTo: null,
            },
            {
              id: 'openrca-labels-telecom-record',
              anchor: 'openrca-1.0',
              url: `${origin}/Telecom/record.csv`,
              license: 'MIT',
              licenseSource: 'https://example.invalid/LICENSE',
              fetchable: true,
              sha256: sha256(RECORD),
              bytes: Buffer.byteLength(RECORD),
              extractsTo: null,
            },
          ],
          notFetchable: [],
        }),
      );
      const out = join(dir, 'labels');
      const result = await runAsync([
        '--slice',
        'openrca-telecom-dates-early',
        '--out',
        out,
        '--registry',
        registryPath,
      ]);
      expect(result.status, result.stderr).toBe(0);
      expect(readFileSync(join(out, 'query.csv'), 'utf8')).toBe(QUERY);
      expect(readFileSync(join(out, 'record.csv'), 'utf8')).toBe(RECORD);
      expect(existsSync(join(out, 'openrca-labels-telecom-query'))).toBe(false);
      expect(existsSync(join(out, 'openrca-labels-telecom-record'))).toBe(false);
      expect(result.stdout).toContain('LABELS');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails, and names the asset, when one of the two label tables cannot be fetched', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fetch-openrca-labels-'));
    try {
      const registryPath = join(dir, 'registry.json');
      writeFileSync(
        registryPath,
        JSON.stringify({
          schema: 'rca-bench-official-assets/1',
          note: '',
          assets: [
            {
              id: 'openrca-labels-telecom-query',
              anchor: 'openrca-1.0',
              url: `${origin}/Telecom/query.csv`,
              license: 'MIT',
              licenseSource: 'https://example.invalid/LICENSE',
              fetchable: true,
              sha256: sha256(QUERY),
              bytes: Buffer.byteLength(QUERY),
              extractsTo: null,
            },
            {
              id: 'openrca-labels-telecom-record',
              anchor: 'openrca-1.0',
              url: `${origin}/missing/record.csv`,
              license: 'MIT',
              licenseSource: 'https://example.invalid/LICENSE',
              fetchable: true,
              sha256: sha256(RECORD),
              bytes: Buffer.byteLength(RECORD),
              extractsTo: null,
            },
          ],
          notFetchable: [],
        }),
      );
      const out = join(dir, 'labels');
      const result = await runAsync([
        '--slice',
        'openrca-telecom-dates-early',
        '--out',
        out,
        '--registry',
        registryPath,
      ]);
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(/fetching 'openrca-labels-telecom-record' failed/);
      expect(existsSync(join(out, 'record.csv'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
