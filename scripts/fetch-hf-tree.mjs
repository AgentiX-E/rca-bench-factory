#!/usr/bin/env node
/**
 * Fetch one pinned Hugging Face repository tree and verify every byte against
 * its pin.
 *
 * ## Why this exists
 *
 * Six of the nine score targets are single downloadable files or archives, which
 * `scripts/fetch-official.mjs` pins one sha256 each in
 * `golden-master/official-assets.json`. Three targets -- `openrca-2.0`,
 * `cloud-opsbench` and `itbench` -- are Hugging Face repositories holding
 * thousands of small files. There is no archive URL to pin, so the registry's
 * one-file-one-digest shape cannot describe them, and the fetch mode this script
 * is pins the *listing* instead: file count, total bytes, and one digest over
 * every path, size and file digest at a fixed revision.
 *
 * ## Why the listing is paginated and the pin counts pages
 *
 * The Hugging Face tree endpoint returns at most 1000 entries per response and
 * hands the next page in a `Link: rel="next"` header. Reading only the first
 * page is not an error the API reports -- it looks like a complete listing with
 * fewer files. The verification of the five target endpoints (finding 753)
 * made exactly that mistake for two of the three trees: it recorded 544 files
 * for `openrca-2.0` (a 1000-entry page) and 692 for `itbench` (another). This
 * script follows every next link, and the pin it checks against was computed
 * over the complete listing; a truncated read therefore fails the pin check
 * rather than passing as a smaller tree.
 *
 * ## What is verified
 *
 *   1. **The listing equals the pin.** File count, total bytes and the digest
 *      of the canonical listing must all match the registry, or nothing is
 *      requested beyond the listing.
 *   2. **Every file equals its own digest.** LFS files are checked against the
 *      sha256 their pointer names; git objects against the sha1 of the blob.
 *      The digest is measured while the bytes stream to disk, not after a
 *      second read, and a mismatch removes the partial file.
 *   3. **Every path stays inside `--out`.** A listing is remote input; a path
 *      with `..`, an absolute prefix or a control character is refused before
 *      any file is written.
 *   4. **The destination is outside the working tree and empty.** Same
 *      containment rule as `fetch-official.mjs`: a corpus is never committed.
 *   5. **A busy upstream is waited out, not hammered.** At most four requests
 *      run at once, and a 429 or 5xx answer is retried after an exponential
 *      wait, honouring a numeric `Retry-After` header.
 *
 *   node scripts/fetch-hf-tree.mjs --tree openrca-2.0 --plan
 *   node scripts/fetch-hf-tree.mjs --tree openrca-2.0 --out /tmp/openrca2
 *
 * ## How many files are in flight
 *
 * The default is four requests at once, sized for the 6,374-file past the run
 * that first walked a tree. That default is latency-bound rather than
 * bandwidth-bound: `cloud-opsbench` holds 27,110 files, most of them small
 * source and state-snapshot files, and at four in flight the run spends about
 * nine tenths of an hour waiting on round trips. `--concurrency N` raises the
 * pool to at most 32, and the retry in `get` still waits a 429 out. The bound
 * is the same shape as the retry count: one run's window of requests, fixed so
 * that a busy host meets a stated ceiling rather than a burst.
 */

import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';

import { waitRefusal } from './retry-wait.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const DEFAULT_REGISTRY = resolve(ROOT, 'golden-master', 'hf-trees.json');
const SCHEMA = 'rca-bench-hf-trees/1';

/** Attempts per request. A busy host answers 429 and recovers. */
const MAX_ATTEMPTS = 4;

/** How many files one run downloads at once unless `--concurrency` raises it. */
const DEFAULT_CONCURRENCY = 4;

/** The largest `--concurrency` accepted: one run's ceiling on requests in flight. */
const MAX_CONCURRENCY = 32;

/** Statuses that mean "try again", as opposed to an answer about the resource. */
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** Longest stated Retry-After this run will sit out, in milliseconds. */
const MAX_RETRY_AFTER_MS = 60_000;

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

/**
 * Start a refusal that the top-level handler turns into one `fail()`.
 *
 * Every check inside the listing and download paths reports by throwing so the
 * worker pool can stop; funnelling them through one statement keeps the failure
 * sites of this script in one place, the same way `fail()` does for argument
 * errors.
 */
function refuse(message) {
  throw new Error(message);
}

/** The value following a flag, refusing a missing value rather than reading the next flag. */
function flagValue(flag) {
  const at = process.argv.indexOf(flag);
  if (at === -1) return undefined;
  const value = process.argv[at + 1];
  if (value === undefined || value.startsWith('--')) fail(`${flag} requires a value`);
  return value;
}

const backoffRaw = process.env.RCA_BENCH_TREE_BACKOFF ?? '500';
const backoffRefusal = waitRefusal('RCA_BENCH_TREE_BACKOFF', backoffRaw, 2 ** (MAX_ATTEMPTS - 2));
if (backoffRefusal !== null) fail(backoffRefusal);
const BACKOFF_MS = Number(backoffRaw);

/**
 * Read and validate the tree registry.
 *
 * The selection is made before the network so an unknown id or a malformed
 * entry fails without a request, the same order the other fetch scripts keep.
 */
function readRegistry(path) {
  let registry;
  try {
    registry = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    fail(`registry '${path}' could not be read: ${error.message}`);
  }
  if (registry.schema !== SCHEMA) fail(`registry schema is '${registry.schema}', expected '${SCHEMA}'`);
  if (!Array.isArray(registry.trees) || registry.trees.length === 0) fail(`registry '${path}' lists no trees`);
  for (const tree of registry.trees) {
    for (const field of ['id', 'anchor', 'host', 'repository', 'revision', 'treeSha256']) {
      if (typeof tree[field] !== 'string' || tree[field] === '') fail(`tree '${tree.id ?? '?'}' has no ${field}`);
    }
    for (const field of ['files', 'bytes']) {
      if (!Number.isInteger(tree[field]) || tree[field] <= 0) fail(`tree '${tree.id}' has no positive ${field}`);
    }
  }
  return registry;
}

/** The registry path is injectable so loopback tests can pin a fixture tree. */
const registry = readRegistry(resolve(flagValue('--registry') ?? DEFAULT_REGISTRY));
const known = registry.trees.map((tree) => tree.id);

const treeId = flagValue('--tree');
if (treeId === undefined) fail(`--tree is required: one of ${known.join(', ')}`);
const tree = registry.trees.find((candidate) => candidate.id === treeId);
if (tree === undefined) fail(`'${treeId}' is not a pinned tree; known trees: ${known.join(', ')}`);

if (process.argv.includes('--plan')) {
  console.log(
    `${tree.id}: ${tree.repository}@${tree.revision}, ${String(tree.files)} file(s), ` +
      `${String(tree.bytes)} byte(s), ${String(tree.pages)} page(s), tree ${tree.treeSha256}`,
  );
  process.exit(0);
}

const out = flagValue('--out');
if (out === undefined) fail('--out is required: the directory the tree is written to');
const outDir = resolve(out);
if (outDir === ROOT || outDir.startsWith(ROOT + sep)) {
  fail(`--out '${out}' lies inside the working tree; the corpus must land outside it`);
}
if (existsSync(outDir) && readdirSync(outDir).length > 0) {
  fail(`--out '${out}' is not empty; point it at an absent or empty directory`);
}

const concurrencyRaw = flagValue('--concurrency') ?? String(DEFAULT_CONCURRENCY);
const concurrency = Number(concurrencyRaw);
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > MAX_CONCURRENCY) {
  fail(`--concurrency '${concurrencyRaw}' is not a whole number of requests between 1 and ${String(MAX_CONCURRENCY)}`);
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * One HTTP GET with bounded retries and a stated wait.
 *
 * `label` names the request in the failure message: a path for a file, a page
 * number for a listing. A 429 with `Retry-After` waits at least as long as the
 * header asks (clamped to a minute), and always at least the exponential step.
 */
async function get(url, label) {
  let last = '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response;
    try {
      response = await fetch(url, { redirect: 'follow' });
    } catch (error) {
      last = `request failed: ${error.message}`;
      if (attempt < MAX_ATTEMPTS) {
        await sleep(BACKOFF_MS * 2 ** (attempt - 1));
        continue;
      }
      break;
    }
    if (response.status === 200) return response;
    if (!RETRYABLE.has(response.status)) {
      refuse(`'${label}' answered HTTP ${String(response.status)}`);
    }
    last = `HTTP ${String(response.status)}`;
    if (attempt < MAX_ATTEMPTS) {
      const header = response.headers.get('retry-after');
      const stated = header === null ? 0 : Number(header);
      const asked = Number.isFinite(stated) && stated > 0 ? Math.min(stated * 1000, MAX_RETRY_AFTER_MS) : 0;
      await sleep(Math.max(BACKOFF_MS * 2 ** (attempt - 1), asked));
    }
  }
  refuse(`'${label}' failed after ${String(MAX_ATTEMPTS)} attempt(s): ${last}`);
}

/** A path from a remote listing: relative, plain segments, no control characters. */
function safePath(path) {
  if (typeof path !== 'string' || path === '') return false;
  if (isAbsolute(path) || /[\\\u0000-\u001f\u007f]/.test(path)) return false;
  return path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

/** Turn one tree entry into a file descriptor or refuse it. */
function describeEntry(entry) {
  if (entry === null || typeof entry !== 'object') refuse('the listing holds a non-object entry');
  if (entry.type === 'directory') return null;
  if (entry.type !== 'file') refuse(`the listing holds an entry of unknown type '${String(entry.type)}'`);
  if (!safePath(entry.path)) refuse(`'${String(entry.path)}' is not a safe path`);
  if (!Number.isInteger(entry.size) || entry.size < 0) refuse(`'${entry.path}' has no whole-byte size`);
  const lfs = entry.lfs;
  if (lfs !== undefined && lfs !== null) {
    if (typeof lfs.oid !== 'string' || !/^[0-9a-f]{64}$/.test(lfs.oid)) {
      refuse(`'${entry.path}' names an LFS oid that is not a sha256`);
    }
    if (lfs.size !== entry.size) refuse(`'${entry.path}' LFS size differs from its listing size`);
    return { path: entry.path, size: entry.size, algorithm: 'sha256', expected: lfs.oid };
  }
  if (typeof entry.oid !== 'string' || !/^[0-9a-f]{40}$/.test(entry.oid)) {
    refuse(`'${entry.path}' names no git blob oid`);
  }
  return { path: entry.path, size: entry.size, algorithm: 'git', expected: entry.oid };
}

/** The digest of a listing: sorted paths, one `path<TAB>size<TAB>digest<LF>` line each. */
function listingDigest(entries) {
  const sorted = [...entries].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const hash = createHash('sha256');
  for (const entry of sorted) hash.update(`${entry.path}\t${String(entry.size)}\t${entry.digest}\n`);
  return hash.digest('hex');
}

/** Walk the paginated tree endpoint and return the canonical entry list. */
async function readListing() {
  const first = `${tree.host}/api/datasets/${tree.repository}/tree/${tree.revision}?recursive=true&expand=false`;
  const origin = new URL(tree.host).origin;
  const seen = new Set();
  const entries = [];
  let url = first;
  let page = 0;
  while (url !== null) {
    if (seen.has(url)) refuse(`the listing revisited ${url}`);
    seen.add(url);
    page += 1;
    const response = await get(url, `listing page ${String(page)}`);
    let parsed;
    try {
      parsed = JSON.parse(await response.text());
    } catch (error) {
      refuse(`listing page ${String(page)} is not JSON: ${error.message}`);
    }
    if (!Array.isArray(parsed)) refuse(`listing page ${String(page)} is not an array`);
    for (const raw of parsed) {
      const described = describeEntry(raw);
      if (described === null) continue;
      entries.push({
        path: described.path,
        size: described.size,
        algorithm: described.algorithm,
        expected: described.expected,
        digest: `${described.algorithm}:${described.expected}`,
      });
    }
    const link = response.headers.get('link');
    url = null;
    if (link !== null) {
      const match = /<([^>]+)>;\s*rel="next"/.exec(link);
      if (match !== null) {
        const next = new URL(match[1]);
        if (next.origin !== origin) refuse(`the listing's next link leaves the host: ${match[1]}`);
        url = next.toString();
      }
    }
  }
  const paths = new Set(entries.map((entry) => entry.path));
  if (paths.size !== entries.length) refuse('the listing names one path twice');
  if (entries.length === 0) refuse('the listing holds no files');
  return { entries, pages: page };
}

/** Measure the downloaded bytes while streaming them to a partial file. */
async function downloadOne(entry) {
  const url = `${tree.host}/datasets/${tree.repository}/resolve/${tree.revision}/${entry.path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`;
  const response = await get(url, entry.path);
  const dest = join(outDir, ...entry.path.split('/'));
  mkdirSync(dirname(dest), { recursive: true });
  const partial = `${dest}.partial`;
  const sha256 = createHash('sha256');
  const sha1 = createHash('sha1');
  sha1.update(`blob ${String(entry.size)}\0`);
  const sink = createWriteStream(partial);
  let total = 0;
  let finished = false;
  try {
    const body = response.body;
    if (body === null) refuse(`'${entry.path}' answered with no body`);
    for await (const chunk of body) {
      const bytes = Buffer.from(chunk);
      total += bytes.length;
      if (total > entry.size) refuse(`'${entry.path}' downloaded more than the ${String(entry.size)} bytes listed`);
      sha256.update(bytes);
      sha1.update(bytes);
      if (!sink.write(bytes)) await once(sink, 'drain');
    }
    sink.end();
    await once(sink, 'finish');
    finished = true;
  } finally {
    // A refusal inside the loop leaves a partial file; it must not look like a
    // verified download to the next reader.
    if (!finished) {
      sink.destroy();
      rmSync(partial, { force: true });
    }
  }
  if (total !== entry.size) {
    rmSync(partial, { force: true });
    refuse(`'${entry.path}' downloaded ${String(total)} byte(s), not the ${String(entry.size)} listed`);
  }
  const got = entry.algorithm === 'sha256' ? sha256.digest('hex') : sha1.digest('hex');
  if (got !== entry.expected) {
    rmSync(partial, { force: true });
    refuse(
      `'${entry.path}' downloaded ${String(total)} byte(s) whose ${entry.algorithm} ${got} differs from the pinned ${entry.expected}`,
    );
  }
  renameSync(partial, dest);
}

async function main() {
  const { entries, pages } = await readListing();
  const bytes = entries.reduce((sum, entry) => sum + entry.size, 0);
  const digest = listingDigest(entries);
  if (entries.length !== tree.files || bytes !== tree.bytes || digest !== tree.treeSha256) {
    refuse(
      `the listing of '${tree.id}' (${String(entries.length)} file(s) over ${String(pages)} page(s), ` +
        `${String(bytes)} byte(s), digest ${digest}) differs from the registry pin ` +
        `(${String(tree.files)} file(s), ${String(tree.bytes)} byte(s), digest ${tree.treeSha256})`,
    );
  }
  mkdirSync(outDir, { recursive: true });

  let next = 0;
  let failed = null;
  const worker = async () => {
    while (failed === null) {
      const index = next;
      next += 1;
      if (index >= entries.length) return;
      try {
        await downloadOne(entries[index]);
      } catch (error) {
        failed = error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, () => worker()));
  if (failed !== null) refuse(failed.message);

  console.log(
    `TREE ${tree.id}: ${String(entries.length)} file(s), ${String(bytes)} byte(s) verified into ` +
      `${outDir} from ${tree.repository}@${tree.revision}`,
  );
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
