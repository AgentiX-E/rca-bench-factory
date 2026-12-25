#!/usr/bin/env node
/**
 * Derive the OpenRCA 2.0 case descriptors from a fetched `anon-ops/ops-lite` tree.
 *
 * The round trip needs one descriptor per answer-key entry. An OpenRCA 2.0
 * instance is not one fault: it is a recorded injection campaign whose
 * `label.json` lists the faults, marks each `required`, `optional` or
 * `not_effective`, and whose `causal_graph.json` holds the verified propagation
 * graph G* at component level with a `component_to_service` projection. The
 * paper's PAVE protocol annotates the path *from one intervention*, so the
 * answer key decomposes per required fault: one descriptor per required fault,
 * rooted at that fault's service, carrying the service-level edges reachable
 * from it.
 *
 * ## What is checked before a descriptor is written
 *
 * The graph is stated twice by upstream -- as component edges plus a
 * `component_to_service` map, and as `label.service_edges` -- and the two must
 * agree after projection. They do on all 455 instances, and a disagreement is
 * refused by name rather than resolved in favour of one copy. The injection
 * record repeats the faults when it is written as a list (the 258 newer
 * instances); each entry's `app` and `chaos_type` must then equal the label's
 * fault at the same index, because the README states the label order follows
 * `engine_config`. The 197 older instances carry the injection record as a
 * serialized configuration tree this script does not read, and that regression
 * is reported, not silently passed.
 *
 * A required fault whose service has no outgoing edge in the service graph is
 * kept with an empty chain: the effect stayed inside the root service, which is
 * a statement of the data, and the exporter writes `causal_path: []` for it.
 *
 * ## What is not read
 *
 * No telemetry. The parquet tables are read by the round trip, not here.
 *
 *   node scripts/gen-openrca2-cases.mjs --tree /tmp/ops-lite --out /tmp/openrca2-cases.json
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');

const SCHEMA = 'rca-bench-openrca2-cases/1';
const ROLES = ['required', 'optional', 'not_effective'];

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (value === undefined || value.startsWith('--')) fail(`${flag} requires a value`);
  return value;
}

function sha256Of(text) {
  return createHash('sha256').update(text).digest('hex');
}

/** Read one JSON file and refuse a path that is absent or not a regular file. */
function readJson(path, what) {
  if (!existsSync(path) || !statSync(path).isFile()) fail(`${what} '${path}' does not exist`);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    fail(`${what} '${path}' is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The service-level graph of one instance, sorted.
 *
 * Every edge's two endpoints must resolve through `component_to_service`: an
 * unmapped component would vanish from the projected graph, and a vanished edge
 * is a shorter chain reported as complete.
 */
function projectServiceEdges(graph) {
  const map = isRecord(graph.component_to_service) ? graph.component_to_service : undefined;
  if (map === undefined) return { ok: false, reason: 'causal_graph.json has no component_to_service map' };
  if (!Array.isArray(graph.edges)) return { ok: false, reason: 'causal_graph.json has no edges array' };
  const edges = new Set();
  for (const edge of graph.edges) {
    if (!isRecord(edge)) return { ok: false, reason: 'causal_graph.json holds an edge that is not an object' };
    const from = map[edge.source];
    const to = map[edge.target];
    if (typeof from !== 'string' || from === '' || typeof to !== 'string' || to === '') {
      return {
        ok: false,
        reason: `edge '${String(edge.source)}' -> '${String(edge.target)}' has a component outside component_to_service`,
      };
    }
    if (from !== to) edges.add(`${from}\u0000${to}`);
  }
  return { ok: true, edges: [...edges].map((pair) => pair.split('\u0000')).sort(comparePairs) };
}

function comparePairs(a, b) {
  return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0;
}

/**
 * The edges reachable from one root, in breadth-first order.
 *
 * Breadth-first is what makes the step numbers mean something: `step` is the
 * distance from the intervention, so `temporal` -- which only asks that steps
 * increase -- reads as "the effect cannot precede its cause" rather than as
 * "some ordering was chosen". Ties inside one level are broken by the sorted
 * edge, so the chain is a function of the graph alone.
 */
function chainFrom(root, edges) {
  const seen = new Set([root]);
  const chain = [];
  let frontier = [root];
  let step = 0;
  while (frontier.length > 0) {
    const next = [];
    const level = [];
    for (const from of frontier) {
      for (const [a, b] of edges) {
        if (a === from && !seen.has(b)) level.push([a, b]);
      }
    }
    level.sort(comparePairs);
    for (const [a, b] of level) {
      if (seen.has(b)) continue;
      seen.add(b);
      step += 1;
      chain.push({ step, from: a, to: b });
      next.push(b);
    }
    frontier = next;
  }
  return chain;
}

/** The four epoch-second window bounds, or the one thing wrong with them. */
function readWindow(env) {
  const names = ['NORMAL_START', 'NORMAL_END', 'ABNORMAL_START', 'ABNORMAL_END'];
  const values = {};
  for (const name of names) {
    const raw = env[name];
    if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
      return { ok: false, reason: `env.json ${name} '${String(raw)}' is not an epoch-second string` };
    }
    values[name] = Number(raw);
  }
  const { NORMAL_START: ns, NORMAL_END: ne, ABNORMAL_START: as, ABNORMAL_END: ae } = values;
  if (!(ns < ne && ne === as && as < ae)) {
    return {
      ok: false,
      reason: `env.json window is not normal < abnormal: ${ns}..${ne} and ${as}..${ae}`,
    };
  }
  return {
    ok: true,
    injectTime: new Date(as * 1000).toISOString(),
    window: { start: new Date(ns * 1000).toISOString(), end: new Date(ae * 1000).toISOString() },
  };
}

const treeArg = argValue('--tree');
if (treeArg === undefined) fail('--tree is required: point it at the fetched ops-lite tree');
const outArg = argValue('--out');
if (outArg === undefined) fail('--out is required: the descriptor file to write');

const treeDir = resolve(treeArg);
const outPath = resolve(outArg);
if (!existsSync(treeDir) || !statSync(treeDir).isDirectory()) {
  fail(`--tree '${treeDir}' does not exist or is not a directory`);
}

const manifestPath = join(treeDir, 'manifest.jsonl');
if (!existsSync(manifestPath)) fail(`'${manifestPath}' does not exist; is --tree the ops-lite root?`);
const manifestText = readFileSync(manifestPath, 'utf8');
const manifestRows = manifestText
  .split('\n')
  .filter((line) => line.trim() !== '')
  .map((line, index) => {
    try {
      return JSON.parse(line);
    } catch (error) {
      return fail(
        `manifest.jsonl line ${index + 1} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  });

const casesDir = join(treeDir, 'cases');
if (!existsSync(casesDir) || !statSync(casesDir).isDirectory()) {
  fail(`'${casesDir}' does not exist; the tree holds no cases directory`);
}

const manifestNames = manifestRows.map((row) => (isRecord(row) ? row.name : undefined));
for (const [index, name] of manifestNames.entries()) {
  if (typeof name !== 'string' || name === '') fail(`manifest.jsonl line ${index + 1} names no case`);
}
if (new Set(manifestNames).size !== manifestNames.length) {
  fail('manifest.jsonl names a case more than once');
}

const listed = new Set(manifestNames);
const present = new Set(
  readdirSync(casesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name),
);
const missingDirs = [...listed].filter((name) => !present.has(name)).sort();
const extraDirs = [...present].filter((name) => !listed.has(name)).sort();
if (missingDirs.length > 0 || extraDirs.length > 0) {
  fail(
    `manifest.jsonl and cases/ disagree: ${missingDirs.length} manifest case(s) have no directory ` +
      `(${missingDirs.slice(0, 3).join(', ')}) and ${extraDirs.length} directory(s) are not in the manifest ` +
      `(${extraDirs.slice(0, 3).join(', ')})`,
  );
}

/** Instances whose four JSON files were read and agreed with each other. */
const parsed = [];
const cases_out = [];
const refused = [];
const counts = { required: 0, optional: 0, not_effective: 0 };
const systems = new Map();
let crossChecked = 0;
let uncheckable = 0;
let instancesWithEmptyChain = 0;

for (const instance of [...listed].sort()) {
  const dir = join(casesDir, instance);
  const env = readJson(join(dir, 'env.json'), `case '${instance}' env.json`);
  const label = readJson(join(dir, 'label.json'), `case '${instance}' label.json`);
  const graph = readJson(join(dir, 'causal_graph.json'), `case '${instance}' causal_graph.json`);
  const injection = readJson(join(dir, 'injection.json'), `case '${instance}' injection.json`);

  const refuse = (reason) => refused.push(`${instance}: ${reason}`);

  if (!isRecord(env) || !isRecord(label) || !isRecord(graph) || !isRecord(injection)) {
    refuse('one of env.json, label.json, causal_graph.json or injection.json is not an object');
    continue;
  }
  if (label.case !== instance) {
    refuse(`label.json names case '${String(label.case)}'`);
    continue;
  }
  if (graph.case_name !== instance) {
    refuse(`causal_graph.json names case '${String(graph.case_name)}'`);
    continue;
  }
  if (typeof label.system !== 'string' || label.system === '') {
    refuse('label.json names no system');
    continue;
  }
  const windowRead = readWindow(env);
  if (!windowRead.ok) {
    refuse(windowRead.reason);
    continue;
  }
  const projected = projectServiceEdges(graph);
  if (!projected.ok) {
    refuse(projected.reason);
    continue;
  }
  if (!Array.isArray(label.service_edges)) {
    refuse('label.json holds no service_edges array');
    continue;
  }
  const declared = label.service_edges
    .map((pair) => (Array.isArray(pair) && pair.length === 2 && pair.every((x) => typeof x === 'string') ? [pair[0], pair[1]] : null))
    .filter((pair) => pair !== null && pair[0] !== pair[1])
    .sort(comparePairs);
  if (declared.length !== label.service_edges.filter((pair) => Array.isArray(pair) && pair[0] !== pair[1]).length) {
    refuse('label.json service_edges holds an entry that is not a pair of service names');
    continue;
  }
  const key = (pairs) => pairs.map(([a, b]) => `${a}>${b}`).join('|');
  if (key(declared) !== key(projected.edges)) {
    refuse(
      `label.json service_edges and the projected causal graph disagree: ` +
        `label [${key(declared)}] graph [${key(projected.edges)}]`,
    );
    continue;
  }

  if (!Array.isArray(label.faults) || label.faults.length === 0) {
    refuse('label.json lists no faults');
    continue;
  }
  const faultsOk = label.faults.every(
    (fault) =>
      isRecord(fault) &&
      Number.isInteger(fault.index) &&
      typeof fault.service === 'string' &&
      fault.service !== '' &&
      typeof fault.chaos_type === 'string' &&
      fault.chaos_type !== '' &&
      ROLES.includes(fault.role),
  );
  if (!faultsOk) {
    refuse('label.json holds a fault with no index, service, chaos_type or known role');
    continue;
  }

  // The injection record repeats the faults as a list on the newer instances;
  // when it does, the two statements of the same list must agree.
  const injectionList = Array.isArray(injection.engine_config) ? injection.engine_config : undefined;
  if (injectionList === undefined) {
    uncheckable += 1;
  } else if (injectionList.length !== label.faults.length) {
    refuse(
      `injection.json lists ${injectionList.length} engine_config entr(ies) and label.json lists ${label.faults.length} fault(s)`,
    );
    continue;
  } else {
    let agreed = true;
    for (const [position, entry] of injectionList.entries()) {
      const fault = label.faults[position];
      if (!isRecord(entry) || entry.app !== fault.service || entry.chaos_type !== fault.chaos_type) {
        refuse(
          `injection.json engine_config[${position}] is '${String(isRecord(entry) ? entry.app : entry)}' / ` +
            `'${String(isRecord(entry) ? entry.chaos_type : '')}' and label.json reads '${fault.service}' / '${fault.chaos_type}'`,
        );
        agreed = false;
        break;
      }
    }
    if (!agreed) continue;
    crossChecked += 1;
  }

  parsed.push({ instance, label, windowRead, edges: projected.edges });
}

for (const entry of parsed) {
  const { instance, label, windowRead, edges } = entry;
  systems.set(label.system, (systems.get(label.system) ?? 0) + 1);
  let empty = false;
  for (const fault of [...label.faults].sort((a, b) => a.index - b.index)) {
    counts[fault.role] += 1;
    if (fault.role !== 'required') continue;
    const chain = chainFrom(fault.service, edges);
    if (chain.length === 0) empty = true;
    const containers = Array.isArray(fault.container)
      ? fault.container.filter((name) => typeof name === 'string')
      : [];
    cases_out.push({
      caseId: `${instance}-f${String(fault.index)}`,
      instance,
      system: label.system,
      faultIndex: fault.index,
      component: fault.service,
      faultType: fault.chaos_type,
      role: fault.role,
      containers,
      processApplicable: label.process_applicable === true,
      injectTime: windowRead.injectTime,
      window: windowRead.window,
      chain,
      serviceEdges: edges.map(([from, to]) => [from, to]),
    });
  }
  if (empty) instancesWithEmptyChain += 1;
}

for (const line of refused) console.error(`warning: refused ${line}`);
if (cases_out.length === 0) fail('the tree holds no required fault to describe');

cases_out.sort((a, b) => {
  if (a.caseId !== b.caseId) return a.caseId < b.caseId ? -1 : 1;
  return 0;
});

const document = {
  schema: SCHEMA,
  source:
    'derived from a fetched anon-ops/ops-lite tree: manifest.jsonl and each case\'s env.json, label.json, ' +
    'causal_graph.json and injection.json; one descriptor per required fault, rooted at that fault\'s service',
  tree: {
    instances: listed.size,
    required: counts.required,
    optional: counts.optional,
    notEffective: counts.not_effective,
    refused: refused.length,
    injectionCrossChecked: crossChecked,
    injectionUncheckable: uncheckable,
    instancesWithEmptyChain,
    manifestSha256: sha256Of(manifestText),
  },
  systems: Object.fromEntries([...systems.entries()].sort(([a], [b]) => (a < b ? -1 : 1))),
  cases: cases_out,
};

writeFileSync(outPath, `${JSON.stringify(document, null, 2)}\n`);
console.log(`Wrote ${outPath}`);
console.log(
  `  ${cases_out.length} descriptor(s) from ${listed.size} instance(s) in ` +
    `${Object.keys(document.systems).length} system(s); ${counts.optional} optional and ` +
    `${counts.not_effective} not_effective fault(s) left out; ${refused.length} refused`,
);
