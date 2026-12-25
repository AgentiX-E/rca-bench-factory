#!/usr/bin/env node
/**
 * Fetch the two upstream label tables of one OpenRCA 1.0 slice, under the names
 * the case-descriptor join reads.
 *
 * ## Why this exists
 *
 * A slice ships telemetry only. The labels are two unkeyed CSV tables upstream
 * keeps beside the telemetry -- `query.csv` (the task text) and `record.csv`
 * (the answer key) -- and `scripts/gen-openrca-cases.mjs` joins them by row
 * order. It reads them from one directory under those two names.
 *
 * `scripts/fetch-official.mjs` saves a downloaded asset under its asset id
 * (`<id>.csv`), because the id is the thing the registry pins. That name and
 * the name the join reads disagree, and neither script should learn about the
 * other's concern: the fetcher verifies bytes against the registry, the join
 * pairs rows by position. This script is the one place the disagreement is
 * resolved, so a workflow step does not have to spell either rule in shell.
 *
 * ## Why it goes through fetch-official rather than downloading itself
 *
 * A second downloader would be a second copy of the pin check, the retries and
 * the digest measured in 8 MiB chunks -- and the one that was not called on the
 * day a digest changed would be the one somebody trusted. So this script only
 * maps a slice to its system, asks `fetch-official.mjs` for the two label
 * assets (with `--registry` forwarded when one is given), and renames the two
 * files into place.
 *
 * ## Why late and early slices share one pair
 *
 * The labels cover every date of a system; the slices split the dates between
 * them. So `openrca-telecom-dates-early` and `openrca-telecom-dates-late` map
 * onto the same two assets, and `openrca-market-cloudbed-1` and
 * `openrca-market-cloudbed-2` each map onto their own: the two clusters are
 * separate directories upstream and their label tables are different files.
 *
 *   node scripts/fetch-openrca-labels.mjs --slice openrca-telecom-dates-early --out /tmp/labels
 *   node scripts/fetch-openrca-labels.mjs --slice openrca-telecom-dates-early --plan
 *
 * `--plan` prints the two asset ids and fetches nothing, so the mapping can be
 * checked against the registry without a download.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/**
 * Slice id to the system directory upstream names the labels by.
 *
 * Written out rather than derived from the slice id: the two Market clusters
 * differ in the middle of the name, and a naming convention that happens to
 * hold today is a convention a slice added tomorrow would silently break.
 */
const LABEL_SYSTEMS = {
  'openrca-telecom-dates-early': 'telecom',
  'openrca-telecom-dates-late': 'telecom',
  'openrca-market-cloudbed-1': 'market-cloudbed-1',
  'openrca-market-cloudbed-2': 'market-cloudbed-2',
  'openrca-bank-dates-early': 'bank',
  'openrca-bank-dates-late': 'bank',
};

const KNOWN_SLICES = Object.keys(LABEL_SYSTEMS);

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

/** The value following a flag, refusing a missing value rather than reading the next flag. */
function flagValue(flag) {
  const at = process.argv.indexOf(flag);
  if (at === -1) return undefined;
  const value = process.argv[at + 1];
  if (value === undefined || value.startsWith('--')) fail(`${flag} requires a value`);
  return value;
}

const slice = flagValue('--slice');
if (slice === undefined) {
  fail(`--slice is required: one of ${KNOWN_SLICES.join(', ')}`);
}

const system = LABEL_SYSTEMS[slice];
if (system === undefined) {
  fail(`'${slice}' is not an OpenRCA 1.0 slice; known slices: ${KNOWN_SLICES.join(', ')}`);
}

const ids = [`openrca-labels-${system}-query`, `openrca-labels-${system}-record`];
const names = ['query.csv', 'record.csv'];

if (process.argv.includes('--plan')) {
  for (const id of ids) console.log(id);
  process.exit(0);
}

const out = flagValue('--out');
if (out === undefined) {
  fail('--out is required: the directory the two label tables are written to');
}
const registry = flagValue('--registry');
const outDir = resolve(out);
mkdirSync(outDir, { recursive: true });

for (const [index, id] of ids.entries()) {
  const args = [
    resolve(HERE, 'fetch-official.mjs'),
    '--anchor',
    'openrca-1.0',
    '--asset',
    id,
    '--out',
    outDir,
  ];
  if (registry !== undefined) args.push('--registry', registry);
  const child = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (child.status !== 0) {
    fail(`fetching '${id}' failed with status ${String(child.status)}`);
  }
  // The fetcher saved the verified bytes under the asset id; the join reads the
  // upstream basename, so the rename is what makes the two agree. A `.csv` URL
  // carries no archive extension, so the saved name is the bare id.
  renameSync(join(outDir, id), join(outDir, names[index]));
}

console.log(`LABELS ${outDir}: query.csv and record.csv for ${slice} (${system})`);
