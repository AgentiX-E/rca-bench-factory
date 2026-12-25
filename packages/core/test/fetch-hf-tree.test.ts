import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'fetch-hf-tree.mjs');
const REGISTRY = resolve(ROOT, 'golden-master', 'hf-trees.json');

/**
 * The scripts this file executes. Rule 7 of `gate-sites-are-proven.test.ts`
 * reconciles this declaration against the spawn calls below.
 */
const DRIVES = ['scripts/fetch-hf-tree.mjs'];

/** Suite budget: one spawn per case plus the fetches over loopback. */
const FILE_TIMEOUT_MS = 60_000;

interface Outcome {
  status: number;
  stdout: string;
  stderr: string;
}

function run(args: string[], env: Record<string, string> = {}): Outcome {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    cwd: ROOT,
    env: { ...process.env, ...env },
  });
  return { status: result.status ?? -1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function runAsync(args: string[], env: Record<string, string> = {}): Promise<Outcome> {
  return new Promise((settle) => {
    const child = spawn(process.execPath, [SCRIPT, ...args], {
      cwd: ROOT,
      env: { ...process.env, RCA_BENCH_TREE_BACKOFF: '0', ...env },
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

/**
 * The committed digest rule, written out independently of the script so the two
 * implementations can disagree: paths sorted, then one `path\\tsize\\tdigest\\n`
 * line per file, where `digest` is `sha256:<oid>` for an LFS pointer or
 * `git:<oid>` for a git blob.
 */
function listingDigest(entries: { path: string; size: number; digest: string }[]): string {
  const sorted = [...entries].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const canonical = sorted.map((e) => `${e.path}\t${e.size}\t${e.digest}\n`).join('');
  return createHash('sha256').update(canonical).digest('hex');
}

function sha256(content: Buffer | string): string {
  return createHash('sha256').update(content).digest('hex');
}

function gitBlobOid(content: Buffer | string): string {
  return createHash('sha1')
    .update(`blob ${Buffer.byteLength(content)}\0`)
    .update(content)
    .digest('hex');
}

interface Tree {
  id: string;
  anchor: string;
  host: string;
  repository: string;
  revision: string;
  files: number;
  bytes: number;
  treeSha256: string;
  license: string;
  licenseSource: string;
}

interface Registry {
  schema: string;
  note: string;
  trees: Tree[];
}

const registry = JSON.parse(readFileSync(REGISTRY, 'utf8')) as Registry;

describe('golden-master/hf-trees.json · the tree registry contract', () => {
  it('declares its schema and three trees keyed by unique ids', () => {
    expect(registry.schema).toBe('rca-bench-hf-trees/1');
    const ids = registry.trees.map((t) => t.id);
    expect(ids).toEqual(['openrca-2.0', 'cloud-opsbench', 'itbench']);
    expect(new Set(ids).size).toBe(ids.length);
    expect(registry.note.length).toBeGreaterThan(80);
  });

  it('anchors every tree to a target the scorer declares and fetches over HTTPS', () => {
    for (const tree of registry.trees) {
      expect(tree.anchor).toBe(tree.id);
      expect(tree.host).toBe('https://huggingface.co');
      expect(tree.revision).toMatch(/^[0-9a-f]{40}$/);
      expect(tree.treeSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(Number.isInteger(tree.files) && tree.files > 0).toBe(true);
      expect(Number.isInteger(tree.bytes) && tree.bytes > 0).toBe(true);
      expect(tree.license.length).toBeGreaterThan(0);
      expect(tree.licenseSource.startsWith('https://')).toBe(true);
    }
  });

  it('records the measured file counts that the first page of the API undercounted', () => {
    const byId = new Map(registry.trees.map((t) => [t.id, t]));
    expect(byId.get('openrca-2.0')!.files).toBe(6374);
    expect(byId.get('openrca-2.0')!.bytes).toBe(2872924770);
    expect(byId.get('cloud-opsbench')!.files).toBe(27110);
    expect(byId.get('itbench')!.files).toBe(3840);
    expect(byId.get('itbench')!.bytes).toBe(31034154126);
  });
});

describe('fetch-hf-tree.mjs · the plan and the refusals', () => {
  it('plans openrca-2.0 from the committed registry without touching the network', () => {
    const tree = registry.trees[0]!;
    const plan = run(['--tree', 'openrca-2.0', '--plan']);
    expect(plan.status, plan.stderr).toBe(0);
    expect(plan.stdout).toContain('openrca-2.0');
    expect(plan.stdout).toContain(`${tree.repository}@${tree.revision}`);
    expect(plan.stdout).toContain(`${String(tree.files)} file(s)`);
    expect(plan.stdout).toContain(`${String(tree.bytes)} byte(s)`);
    expect(plan.stdout).toContain(tree.treeSha256);
  });

  it('refuses a missing --tree and names the trees the registry holds', () => {
    const outcome = run(['--plan']);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('--tree is required');
    expect(outcome.stderr).toContain('openrca-2.0');
    expect(outcome.stderr).toContain('itbench');
  });

  it('refuses an unknown tree and lists the known ids', () => {
    const outcome = run(['--tree', 'openrca-9.9', '--plan']);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("'openrca-9.9' is not a pinned tree");
    expect(outcome.stderr).toContain('cloud-opsbench');
  });

  it('refuses --tree with no value rather than reading the next flag', () => {
    const outcome = run(['--tree', '--plan']);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('--tree requires a value');
  });

  it('refuses --out that lies inside the working tree', () => {
    const outcome = run(['--tree', 'openrca-2.0', '--out', 'tmp-tree-out']);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('inside the working tree');
    expect(existsSync(resolve(ROOT, 'tmp-tree-out'))).toBe(false);
  });

  it('refuses a non-empty --out before making a request', () => {
    const out = mkdtempSync(join(tmpdir(), 'hf-tree-nonempty-'));
    writeFileSync(join(out, 'stray.txt'), 'already here\n');
    const outcome = run(['--tree', 'openrca-2.0', '--out', out]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('is not empty');
    rmSync(out, { recursive: true, force: true });
  });

  it('refuses a backoff setting it cannot wait out, before any request is made', () => {
    const out = mkdtempSync(join(tmpdir(), 'hf-tree-backoff-'));
    const outcome = run(['--tree', 'openrca-2.0', '--out', out], { RCA_BENCH_TREE_BACKOFF: 'abc' });
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('RCA_BENCH_TREE_BACKOFF');
    expect(outcome.stderr).toContain('non-negative number');
    rmSync(out, { recursive: true, force: true });
  });

  it('refuses a --concurrency outside 1..32 or not a whole number, naming the range', async () => {
    // The 27,110-file Cloud-OpsBench tree is latency-bound at the default four
    // requests in flight, so the flag exists to raise it -- and a bound that
    // accepted 0, a fraction or a thousand would either stall or hammer the host.
    for (const bad of ['0', 'abc', '1.5', '33', '-1']) {
      const outcome = await runAsync(['--tree', 'fixture', '--registry', fixtureRegistry(), '--out', outDir(), '--concurrency', bad]);
      expect(outcome.status, bad).toBe(1);
      expect(outcome.stderr, bad).toContain('--concurrency');
      expect(outcome.stderr, bad).toContain('1 and 32');
    }
  });
});

/**
 * A fixture tree served from this process: three files, one of them LFS-shaped,
 * split across two listing pages joined by a `Link: rel="next"` header.
 */
const README = '# fixture tree\n';
const CASES_TXT = 'alpha\n';
const CASES_BIN = Buffer.from(Array.from({ length: 4096 }, (_, i) => (i * 131 + 17) % 256));
const FIXTURE_ENTRIES = [
  { path: 'README.md', size: Buffer.byteLength(README), digest: `git:${gitBlobOid(README)}` },
  { path: 'cases/a.txt', size: Buffer.byteLength(CASES_TXT), digest: `git:${gitBlobOid(CASES_TXT)}` },
  { path: 'cases/b.bin', size: CASES_BIN.length, digest: `sha256:${sha256(CASES_BIN)}` },
];
const FIXTURE_BYTES = FIXTURE_ENTRIES.reduce((sum, e) => sum + e.size, 0);
const FIXTURE_DIGEST = listingDigest(FIXTURE_ENTRIES);
const FIXTURE_REV = 'abcdef0123456789abcdef0123456789abcdef01';

interface FixtureState {
  requests: string[];
  failFirst: number;
  failAlways: number;
  corruptPath: string | null;
  overSizePath: string | null;
  extraEntry: Record<string, unknown> | null;
  pageOneOnly: boolean;
  delayMs: number;
  inFlight: number;
  maxInFlight: number;
}

let server: ReturnType<typeof createServer>;
let origin = '';
let state: FixtureState;

function makeServer(): void {
  server = createServer((req, res) => {
    state.requests.push(req.url ?? '');
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');

    if (url.pathname.startsWith('/api/datasets/fixture/tree/')) {
      const cursor = url.searchParams.get('cursor');
      const next = `${origin}/api/datasets/fixture/tree/${FIXTURE_REV}?recursive=true&expand=false&cursor=2`;
      if (cursor === null || cursor === '2') {
        const pageOne =
          cursor === null
            ? [
                { type: 'directory', path: 'cases' },
                {
                  type: 'file',
                  path: 'README.md',
                  size: Buffer.byteLength(README),
                  oid: gitBlobOid(README),
                },
                ...(state.extraEntry === null ? [] : [state.extraEntry]),
              ]
            : [
                {
                  type: 'file',
                  path: 'cases/a.txt',
                  size: Buffer.byteLength(CASES_TXT),
                  oid: gitBlobOid(CASES_TXT),
                },
                {
                  type: 'file',
                  path: 'cases/b.bin',
                  size: CASES_BIN.length,
                  oid: '0000000000000000000000000000000000000000',
                  lfs: { oid: sha256(CASES_BIN), size: CASES_BIN.length, pointerSize: 130 },
                },
              ];
        const body = JSON.stringify(pageOne);
        res.setHeader('content-type', 'application/json');
        if (!state.pageOneOnly && cursor === null) res.setHeader('link', `<${next}>; rel="next"`);
        res.writeHead(200);
        res.end(body);
        return;
      }
    }

    if (url.pathname.includes('/datasets/fixture/resolve/')) {
      const path = decodeURIComponent(url.pathname.split('/resolve/')[1]!.split('/').slice(1).join('/'));
      if (state.failAlways > 0) {
        state.failAlways -= 1;
        res.writeHead(429, { 'content-type': 'text/plain', 'retry-after': '0' });
        res.end('slow down');
        return;
      }
      if (state.failFirst > 0) {
        state.failFirst -= 1;
        res.writeHead(429, { 'content-type': 'text/plain', 'retry-after': '0' });
        res.end('slow down');
        return;
      }
      const bodies: Record<string, Buffer | string> = {
        'README.md': README,
        'cases/a.txt': state.overSizePath === path ? `${CASES_TXT}extra` : CASES_TXT,
        'cases/b.bin': state.corruptPath === path ? Buffer.alloc(CASES_BIN.length, 0x5a) : CASES_BIN,
      };
      const body = bodies[path];
      if (body === undefined) {
        res.writeHead(404);
        res.end('missing');
        return;
      }
      const send = (): void => {
        state.inFlight -= 1;
        res.writeHead(200, { 'content-type': 'application/octet-stream' });
        res.end(body);
      };
      state.inFlight += 1;
      state.maxInFlight = Math.max(state.maxInFlight, state.inFlight);
      if (state.delayMs > 0) setTimeout(send, state.delayMs);
      else send();
      return;
    }

    res.writeHead(404);
    res.end('no such route');
  });
}

beforeAll(async () => {
  state = { requests: [], failFirst: 0, failAlways: 0, corruptPath: null, overSizePath: null, extraEntry: null, pageOneOnly: false, delayMs: 0, inFlight: 0, maxInFlight: 0 };
  makeServer();
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  state = { requests: [], failFirst: 0, failAlways: 0, corruptPath: null, overSizePath: null, extraEntry: null, pageOneOnly: false, delayMs: 0, inFlight: 0, maxInFlight: 0 };
});

/** Write a fixture registry pinning the fixture tree at the loopback origin. */
function fixtureRegistry(patch: Partial<Tree> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'hf-tree-registry-'));
  const path = join(dir, 'hf-trees.json');
  const tree: Tree = {
    id: 'fixture',
    anchor: 'openrca-2.0',
    host: origin,
    repository: 'fixture',
    revision: FIXTURE_REV,
    files: FIXTURE_ENTRIES.length,
    bytes: FIXTURE_BYTES,
    treeSha256: FIXTURE_DIGEST,
    license: 'MIT',
    licenseSource: 'https://example.invalid/licence',
    ...patch,
  };
  writeFileSync(
    path,
    JSON.stringify({ schema: 'rca-bench-hf-trees/1', note: 'fixture registry for loopback tests', trees: [tree] }),
  );
  return path;
}

function outDir(): string {
  return join(mkdtempSync(join(tmpdir(), 'hf-tree-out-')), 'tree');
}

describe('fetch-hf-tree.mjs · a loopback tree', () => {
  it('walks every page, verifies both digest kinds and writes the tree byte for byte', async () => {
    const registryPath = fixtureRegistry();
    const out = outDir();
    const outcome = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', out]);
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(readFileSync(join(out, 'README.md'), 'utf8')).toBe(README);
    expect(readFileSync(join(out, 'cases', 'a.txt'), 'utf8')).toBe(CASES_TXT);
    expect(readFileSync(join(out, 'cases', 'b.bin')).equals(CASES_BIN)).toBe(true);
    expect(outcome.stdout).toContain('TREE fixture');
    expect(outcome.stdout).toContain('3 file(s)');
    expect(outcome.stdout).toContain(`${String(FIXTURE_BYTES)} byte(s)`);
    // Two listing pages: the second was requested with the cursor the Link named.
    expect(state.requests.some((r) => r.includes('/api/datasets/fixture/tree/') && r.includes('cursor=2'))).toBe(true);
  });

  it('refuses a listing whose bytes disagree with the pin, and writes nothing', async () => {
    const registryPath = fixtureRegistry({ bytes: FIXTURE_BYTES + 1 });
    const out = outDir();
    const outcome = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', out]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('differs from the registry pin');
    expect(existsSync(out)).toBe(false);
  });

  it('refuses a one-page listing when the pin says there are more files', async () => {
    state.pageOneOnly = true;
    const registryPath = fixtureRegistry();
    const out = outDir();
    const outcome = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', out]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('differs from the registry pin');
    expect(existsSync(out)).toBe(false);
  });

  it('refuses a file whose bytes disagree with its digest, names the path and leaves no file', async () => {
    state.corruptPath = 'cases/b.bin';
    const registryPath = fixtureRegistry();
    const out = outDir();
    const outcome = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', out]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("'cases/b.bin'");
    expect(outcome.stderr).toContain('differs from the pinned');
    expect(existsSync(join(out, 'cases', 'b.bin'))).toBe(false);
  });

  it('refuses a body longer than the size listed, and leaves no partial file', async () => {
    state.overSizePath = 'cases/a.txt';
    const registryPath = fixtureRegistry();
    const out = outDir();
    const outcome = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', out]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("'cases/a.txt' downloaded more than the 6 bytes listed");
    expect(existsSync(join(out, 'cases', 'a.txt'))).toBe(false);
  });

  it('retries a 429 after a stated wait and succeeds on the next attempt', async () => {
    state.failFirst = 2;
    const registryPath = fixtureRegistry();
    const out = outDir();
    const outcome = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', out]);
    expect(outcome.status, outcome.stderr).toBe(0);
    expect(readFileSync(join(out, 'README.md'), 'utf8')).toBe(README);
  });

  it('gives up on a 429 that never clears, counting the attempts', async () => {
    state.failAlways = 50;
    const registryPath = fixtureRegistry();
    const out = outDir();
    const outcome = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', out]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('failed after 4 attempt(s)');
    expect(outcome.stderr).toContain('HTTP 429');
    expect(existsSync(join(out, 'README.md'))).toBe(false);
  });

  it('holds exactly --concurrency files in flight at once', async () => {
    state.delayMs = 40;
    const registryPath = fixtureRegistry();
    const serial = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', outDir(), '--concurrency', '1']);
    expect(serial.status, serial.stderr).toBe(0);
    expect(state.maxInFlight).toBe(1);
    state.maxInFlight = 0;
    const defaulted = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', outDir()]);
    expect(defaulted.status, defaulted.stderr).toBe(0);
    // Three files and the default four workers: all three overlap.
    expect(state.maxInFlight).toBe(3);
  });

  it('refuses a listing entry whose path escapes the destination', async () => {
    state.extraEntry = {
      type: 'file',
      path: '../escape.txt',
      size: 1,
      oid: gitBlobOid('x'),
    };
    const registryPath = fixtureRegistry();
    const out = outDir();
    const outcome = await runAsync(['--tree', 'fixture', '--registry', registryPath, '--out', out]);
    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('not a safe path');
    expect(outcome.stderr).toContain('../escape.txt');
  });
});
