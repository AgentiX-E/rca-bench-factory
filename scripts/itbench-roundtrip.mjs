#!/usr/bin/env node
/**
 * Round-trip the ITBench-Lite SRE corpus: read each scenario's ground truth and
 * metrics tables, ingest the metrics into the IR, export the `scenario.json`
 * diagnosis contract, and score the export with the published rule.
 *
 * ## What the corpus holds
 *
 * `ibm-research/ITBench-Lite` is 35 SRE scenarios under
 * `snapshots/sre/<version>/Scenario-<n>/`. Each scenario carries a
 * `ground_truth.yaml` -- the answer key: the entity `groups`, the injected
 * `fault`, the `propagations` between groups and the `alerts` that fired on
 * them -- and the observability snapshot: `metrics/*.tsv` (two long-format
 * layouts, one per pod and one per service), `alerts/*.json` snapshots,
 * `otel_logs_raw.tsv`, `otel_traces_raw.tsv`, `k8s_events_raw.tsv`,
 * `k8s_objects_raw.tsv`, and for some scenarios `data.csv` / `anomaly.json`.
 * The ground truth is written in two spellings: a bare document, and an
 * `apiVersion: itbench.io/v1` / `kind: GroundTruth` wrapper around `spec`; both
 * carry the same body once the wrapper is opened.
 *
 * ## What is derived and what is checked
 *
 * A scenario becomes one IR `FaultCase`:
 *
 *   - **entities** are the `groups` the answer key names (`id` is the entity
 *     id *and* its name, so a qualified `signal_ref` reads
 *     `<group id>|<alert id>`). A propagation endpoint or an alert that names a
 *     group the key does not declare is still added, as an `external` entity
 *     with `sourceKind: unlisted`, and counted -- the corpus has three such
 *     propagation endpoints and they are reported rather than hidden;
 *   - **root cause** is the group whose `root_cause` is true (one per
 *     scenario); **reason** is the first fault's `condition`;
 *   - **causal chain** is `propagations` in file order, its mechanism the
 *     stated condition and effect;
 *   - **evidence checkpoints** are the `alerts`: the alert name is the reading
 *     (`signalRef`) and its description the checkpoint's description. The
 *     corpus states no numeric threshold, so the checkpoint states the fact
 *     the snapshot does -- the alert is firing: comparator `==`, value
 *     `'firing'`. An exactly repeated alert is collapsed and counted;
 *   - **fault category** is read from the corpus's own `fault[].category`
 *     word through the projection table below, and `scenario_class` is the
 *     exporter's projection of that category;
 *   - **window** is the observed extent of the metrics tables and **injectTime**
 *     is its start: the answer key stamps no onset for the SRE snapshot, and
 *     the alert snapshots are the snapshot body the contract leaves out.
 *
 * The metrics tables are the telemetry ingest reads: `metric_name`, `timestamp`,
 * `value` and the service column (`pod_name` for the per-pod tables,
 * `service_name` for the per-service ones), with `assumeOffsetMinutes: 0`
 * because the corpus writes naive timestamps in UTC (the alert snapshots stamp
 * the same wall-clock second with `Z`). A row whose value cell is a blank or a
 * `NaN` token is counted as a missing row and sent to the ingest as `NaN`, the
 * token the ingest keeps as a declared absence.
 *
 * After ingest, the export must pass `checkItBenchStructure`, every field the
 * answer key states must equal the export's own value (the scenario name,
 * description and class, the diagnosis entities, every propagation step and
 * every checkpoint), and the official regression must report the oracle at
 * 1.00.
 *
 *   node scripts/itbench-roundtrip.mjs --tree /tmp/itbench \
 *     --report /tmp/itbench-scores.json
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHeapStatistics } from 'node:v8';

import {
  CLASS_BY_CATEGORY,
  SCORE_TARGET_IDS,
  exportForScoreTarget,
  ingestPrimeDataset,
  runAllOfficialRegressions,
  scoreExport,
} from '../packages/core/dist/index.js';
import { countRefusal } from './count-flag.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const TARGET = 'itbench';
const SYSTEM = 'otel-demo';

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

/**
 * A defect in one scenario's answer key or metrics tables.
 *
 * Thrown rather than exiting so the scenario is recorded as a failed case in
 * the report and the remaining scenarios still round-trip.
 */
class ScenarioRefusal extends Error {}

function refuse(message) {
  throw new ScenarioRefusal(message);
}

function argValue(flag, check) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  const refusal =
    value === undefined || value.startsWith('--')
      ? `${flag} requires a value`
      : check === undefined
        ? null
        : check(value);
  if (refusal !== null) fail(refusal);
  return value;
}

const treeArg = argValue('--tree');
if (treeArg === undefined) fail('--tree is required: the fetched ITBench-Lite tree');
const reportArg = argValue('--report');
if (reportArg === undefined) fail('--report is required: the JSON report to write');
const heapBudgetArg = argValue('--heap-budget', (value) => countRefusal('--heap-budget', value, 'megabytes'));

const treeDir = resolve(treeArg);
const reportPath = resolve(reportArg);
const heapLimitMb = Math.round(getHeapStatistics().heap_size_limit / 1048576);
const heapBudgetMb = heapBudgetArg === undefined ? heapLimitMb : Number(heapBudgetArg);

if (!existsSync(treeDir) || !statSync(treeDir).isDirectory()) fail(`--tree '${treeDir}' does not exist`);

/**
 * The corpus's fault category word and the IR category it projects onto.
 *
 * `fault[].category` is ITBench's own taxonomy, eleven words and not the eight
 * the IR holds; the table is the projection, one row per word the 35 keys use
 * (`Change` is a mutation of the environment and projects onto `code`; an
 * `Infrastructure` fault on the snapshot is a network policy and projects onto
 * `network`; the two catch-all words project onto `unknown`). A word outside
 * this table is refused rather than guessed at.
 */
const CATEGORY_BY_FAULT_CATEGORY = new Map([
  ['Resource Unavailable', 'resource'],
  ['Resource Saturation', 'resource'],
  ['Resource', 'resource'],
  ['Latency', 'resource'],
  ['Configuration Setting', 'config'],
  ['Configuration', 'config'],
  ['Network', 'network'],
  ['Change', 'code'],
  ['Infrastructure', 'network'],
  ['Other', 'unknown'],
  ['custom', 'unknown'],
]);

/**
 * The IR kind an ITBench group kind projects onto.
 *
 * Only the two kinds the answer key names with an IR counterpart are read as
 * themselves; every other kind (Deployment, ReplicaSet, ConfigMap, NetworkChaos,
 * ServiceOperation, ...) is carried as `external`, the IR's arm for a thing the
 * graph cannot classify, and its own kind is kept in `attributes.sourceKind`
 * so nothing is lost by the projection.
 */
const KIND_BY_GROUP_KIND = new Map([
  ['Service', 'service'],
  ['Pod', 'pod'],
]);

/** Timestamp shape the metrics tables write: a naive UTC `YYYY-MM-DD HH:MM:SS.mmm`. */
function naiveToUtc(text) {
  const parsed = new Date(`${text.replace(' ', 'T')}Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Order keys so two parsed mappings can be compared by their content. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

// ---------------------------------------------------------------------------
// A YAML subset reader: the grammar the 35 ground-truth keys actually use.
// ---------------------------------------------------------------------------

/**
 * Read the YAML subset the ITBench ground-truth keys are written in.
 *
 * The repository has no YAML dependency, and pulling one in for 142 kB of
 * answer keys would be a dependency the gates have to carry. The grammar the
 * keys use is small and was read off all 35 files: block mappings, block
 * sequences (including an indentless sequence under a key and a sequence whose
 * item is itself a sequence), double- and single-quoted scalars, and the three
 * literals `true` / `false` / `null`. There are no block scalars, no flow
 * collections, no anchors and no comments in the corpus; a construct outside
 * the grammar is refused with its line number rather than guessed at.
 */
function parseYaml(text) {
  const lines = [];
  const rawLines = text.split(/\r?\n/);
  for (let i = 0; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (trimmed === '' || trimmed === '---' || trimmed === '...' || trimmed.startsWith('#')) continue;
    lines.push({ indent: rawLines[i].length - rawLines[i].trimStart().length, text: trimmed, number: i + 1 });
  }
  if (lines.length === 0) throw new Error('the document is empty');
  const state = { lines, at: 0 };

  const isSeqLine = (line) => line === '-' || line.startsWith('- ');

  const parseScalar = (raw) => {
    if (raw.startsWith('"')) {
      let out = '';
      let i = 1;
      let closed = false;
      while (i < raw.length) {
        const ch = raw[i];
        if (ch === '\\') {
          const next = raw[i + 1];
          const escapes = { n: '\n', r: '\r', t: '\t', '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f' };
          if (next === 'u') {
            const hex = raw.slice(i + 2, i + 6);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new Error(`bad \\u escape on '${raw.slice(0, 40)}'`);
            out += String.fromCharCode(Number.parseInt(hex, 16));
            i += 6;
            continue;
          }
          if (next === undefined || escapes[next] === undefined) throw new Error(`bad escape on '${raw.slice(0, 40)}'`);
          out += escapes[next];
          i += 2;
          continue;
        }
        if (ch === '"') {
          closed = true;
          i += 1;
          break;
        }
        out += ch;
        i += 1;
      }
      if (!closed || i !== raw.length) throw new Error(`unterminated quoted scalar '${raw.slice(0, 40)}'`);
      return out;
    }
    if (raw.startsWith("'")) {
      if (raw.length < 2 || !raw.endsWith("'")) throw new Error(`unterminated single-quoted scalar '${raw.slice(0, 40)}'`);
      return raw.slice(1, -1).replace(/''/g, "'");
    }
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    if (raw === 'null' || raw === '~') return null;
    if (raw.startsWith('[') || raw.startsWith('{') || raw.startsWith('|') || raw.startsWith('>')) {
      throw new Error(`flow collection or block scalar '${raw.slice(0, 40)}' is outside this reader`);
    }
    return raw;
  };

  const splitKey = (line) => {
    if (line.startsWith('"') || line.startsWith("'")) return null;
    const colon = line.indexOf(':');
    if (colon <= 0) return null;
    const key = line.slice(0, colon).trim();
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(key)) return null;
    const rest = line.slice(colon + 1);
    if (rest !== '' && !rest.startsWith(' ')) return null;
    return { key, rest: rest.trim() };
  };

  const parseBlock = (indent) => {
    // Every call sits behind a check that the next line exists: parseMap and
    // parseSeq look at `state.at` before descending, and the top-level call
    // follows the empty-document guard above, so this index is always in range.
    const line = state.lines[state.at];
    if (isSeqLine(line.text)) return parseSeq(indent);
    if (splitKey(line.text) !== null) return parseMap(indent);
    state.at += 1;
    return parseScalar(line.text);
  };

  /**
   * A value written after `key:` that may continue on deeper lines.
   *
   * YAML folds a plain scalar's line breaks to a single space. The corpus uses
   * this once (Scenario-17's first propagation condition spans two lines); a
   * quoted scalar keeps its own text and is never folded.
   */
  const inlineScalar = (raw, indent) => {
    const value = parseScalar(raw);
    if (typeof value !== 'string' || raw.startsWith('"') || raw.startsWith("'")) return value;
    let text = value;
    while (state.at < state.lines.length) {
      const next = state.lines[state.at];
      if (next.indent <= indent) break;
      const piece = parseScalar(next.text);
      if (typeof piece !== 'string' || isSeqLine(next.text) || splitKey(next.text) !== null) break;
      text += ` ${piece}`;
      state.at += 1;
    }
    return text;
  };

  const parseMap = (indent) => {
    const out = {};
    while (state.at < state.lines.length) {
      const line = state.lines[state.at];
      if (line.indent !== indent) break;
      const pair = splitKey(line.text);
      if (pair === null) throw new Error(`expected a mapping key on line ${line.number}`);
      state.at += 1;
      if (pair.rest === '') {
        if (state.at < state.lines.length && state.lines[state.at].indent === indent && isSeqLine(state.lines[state.at].text)) {
          // An indentless sequence: `filter:` then `- x` at the key's own indent.
          out[pair.key] = parseSeq(indent);
        } else if (state.at < state.lines.length && state.lines[state.at].indent > indent) {
          out[pair.key] = parseBlock(state.lines[state.at].indent);
        } else {
          out[pair.key] = null;
        }
      } else {
        out[pair.key] = inlineScalar(pair.rest, indent);
      }
    }
    return out;
  };

  const parseSeq = (indent) => {
    const out = [];
    while (state.at < state.lines.length) {
      const line = state.lines[state.at];
      if (line.indent !== indent || !isSeqLine(line.text)) break;
      const rest = line.text === '-' ? '' : line.text.slice(2).trim();
      if (rest === '') {
        state.at += 1;
        if (state.at < state.lines.length && state.lines[state.at].indent > indent) {
          out.push(parseBlock(state.lines[state.at].indent));
        } else {
          out.push(null);
        }
      } else if (isSeqLine(rest) || splitKey(rest) !== null) {
        // `- key: value` and `- - item` are a nested block whose first line starts
        // at `indent + 2`; rewrite the line that way and let parseBlock read it.
        state.lines[state.at] = { ...line, indent: indent + 2, text: rest };
        out.push(parseBlock(indent + 2));
      } else {
        state.at += 1;
        out.push(parseScalar(rest));
      }
    }
    return out;
  };

  const value = parseBlock(lines[0].indent);
  if (state.at !== lines.length) {
    throw new Error(`unexpected content on line ${state.lines[state.at].number}`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// The corpus layout and the answer key
// ---------------------------------------------------------------------------

/** Collect the scenario directories in numeric order. */
function listScenarios(dir) {
  const sreRoot = join(dir, 'snapshots', 'sre');
  if (!existsSync(sreRoot) || !statSync(sreRoot).isDirectory()) {
    fail(`'${sreRoot}' does not exist; is --tree the ITBench-Lite root?`);
  }
  const out = [];
  for (const version of readdirSync(sreRoot).sort()) {
    const versionDir = join(sreRoot, version);
    if (!statSync(versionDir).isDirectory()) continue;
    for (const name of readdirSync(versionDir).sort()) {
      if (!/^Scenario-\d+$/.test(name)) continue;
      const scenarioDir = join(versionDir, name);
      if (!statSync(scenarioDir).isDirectory()) continue;
      if (existsSync(join(scenarioDir, 'ground_truth.yaml'))) out.push({ caseId: name, dir: scenarioDir });
    }
  }
  if (out.length === 0) fail(`'${sreRoot}' holds no Scenario-* directory with a ground_truth.yaml`);
  out.sort((a, b) => Number(a.caseId.slice('Scenario-'.length)) - Number(b.caseId.slice('Scenario-'.length)));
  return out;
}

/** Read one scenario's answer key, opening the `spec` wrapper when present. */
function readGroundTruth(scenarioDir, caseId) {
  const path = join(scenarioDir, 'ground_truth.yaml');
  let parsed;
  try {
    parsed = parseYaml(readFileSync(path, 'utf8'));
  } catch (error) {
    refuse(`${caseId}: ground_truth.yaml is not readable YAML: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isRecord(parsed)) refuse(`${caseId}: ground_truth.yaml is not a mapping`);
  const body = parsed.kind === 'GroundTruth' && isRecord(parsed.spec) ? parsed.spec : parsed;

  const groups = Array.isArray(body.groups) ? body.groups : refuse(`${caseId}: ground_truth.yaml has no groups list`);
  const faults = Array.isArray(body.fault) ? body.fault : refuse(`${caseId}: ground_truth.yaml has no fault list`);
  const propagations = Array.isArray(body.propagations) ? body.propagations : [];
  const alerts = Array.isArray(body.alerts) ? body.alerts : [];

  const groupDeclarations = new Map();
  const entities = [];
  let duplicateGroups = 0;
  for (const group of groups) {
    if (!isRecord(group) || typeof group.id !== 'string' || group.id === '') {
      refuse(`${caseId}: a group in ground_truth.yaml has no id`);
    }
    // Scenario-18 declares its Schedule group twice with identical fields; an
    // exact repeat is collapsed and counted, while two different declarations
    // of one id are refused because neither can be chosen over the other.
    const declaration = canonical(group);
    const prior = groupDeclarations.get(group.id);
    if (prior !== undefined) {
      if (prior === declaration) {
        duplicateGroups += 1;
        continue;
      }
      refuse(`${caseId}: ground_truth.yaml names group '${group.id}' twice`);
    }
    groupDeclarations.set(group.id, declaration);
    const kindWord = typeof group.kind === 'string' && group.kind !== '' ? group.kind : 'unstated';
    entities.push({
      entityId: group.id,
      kind: KIND_BY_GROUP_KIND.get(kindWord) ?? 'external',
      name: group.id,
      ...(typeof group.namespace === 'string' && group.namespace !== '' ? { namespace: group.namespace } : {}),
      aliases: [],
      attributes: { sourceKind: kindWord },
    });
  }

  const roots = [...groupDeclarations.keys()]
    .map((id) => groups.find((group) => isRecord(group) && group.id === id))
    .filter((group) => group.root_cause === true);
  if (roots.length !== 1) {
    refuse(`${caseId}: ground_truth.yaml declares ${String(roots.length)} root_cause group(s), expected 1`);
  }
  const rootId = roots[0].id;

  if (faults.length === 0 || !isRecord(faults[0])) refuse(`${caseId}: ground_truth.yaml states no fault`);
  const fault = faults[0];
  const categoryWord = typeof fault.category === 'string' ? fault.category : '';
  const category = CATEGORY_BY_FAULT_CATEGORY.get(categoryWord);
  if (category === undefined) refuse(`${caseId}: fault category '${categoryWord}' is not a word the projection table holds`);
  const mechanism = typeof fault.fault_mechanism === 'string' ? fault.fault_mechanism : '';
  if (mechanism === '') refuse(`${caseId}: ground_truth.yaml states no fault_mechanism`);
  const condition = typeof fault.condition === 'string' ? fault.condition.trim() : '';
  if (condition === '') refuse(`${caseId}: ground_truth.yaml states no fault condition`);

  // A name the key uses without declaring it a group is added to the graph as an
  // `external` entity and counted: the corpus has three such propagation endpoints.
  const danglingEndpoints = new Set();
  const ensureEntity = (id) => {
    if (groupDeclarations.has(id)) return;
    danglingEndpoints.add(id);
    entities.push({
      entityId: id,
      kind: 'external',
      name: id,
      aliases: [],
      attributes: { sourceKind: 'unlisted' },
    });
  };

  const chainSteps = [];
  const propagationsSeen = [];
  for (let index = 0; index < propagations.length; index += 1) {
    const step = propagations[index];
    if (!isRecord(step) || typeof step.source !== 'string' || typeof step.target !== 'string') {
      refuse(`${caseId}: propagation ${String(index + 1)} does not name a source and a target`);
    }
    const source = step.source;
    const target = step.target;
    if (source === '' || target === '') refuse(`${caseId}: propagation ${String(index + 1)} has an empty endpoint`);
    const stepCondition = typeof step.condition === 'string' ? step.condition.trim() : '';
    if (stepCondition === '') refuse(`${caseId}: propagation ${String(index + 1)} states no condition`);
    const effect = typeof step.effect === 'string' ? step.effect.trim() : '';
    const mechanismText = effect === '' ? stepCondition : `${stepCondition} -> ${effect}`;
    ensureEntity(source);
    ensureEntity(target);
    chainSteps.push({
      step: index + 1,
      fromEntityId: source,
      toEntityId: target,
      mechanism: mechanismText,
      evidenceRefs: [],
    });
    propagationsSeen.push({ step: index + 1, from: source, to: target, mechanism: mechanismText });
  }

  const checkpoints = [];
  const alertsSeen = [];
  const alertKeys = new Set();
  let duplicateAlerts = 0;
  for (let index = 0; index < alerts.length; index += 1) {
    const alert = alerts[index];
    if (!isRecord(alert) || typeof alert.id !== 'string' || alert.id === '') {
      refuse(`${caseId}: alert ${String(index + 1)} has no id`);
    }
    if (typeof alert.group_id !== 'string' || alert.group_id === '') {
      refuse(`${caseId}: alert '${alert.id}' names no group_id`);
    }
    const metadata = isRecord(alert.metadata) ? alert.metadata : {};
    const description =
      typeof metadata.description === 'string' && metadata.description !== ''
        ? metadata.description
        : typeof alert.text === 'string'
          ? alert.text
          : '';
    if (description === '') refuse(`${caseId}: alert '${alert.id}' carries no description`);
    const key = `${alert.group_id}\u0000${alert.id}`;
    if (alertKeys.has(key)) {
      duplicateAlerts += 1;
      continue;
    }
    alertKeys.add(key);
    ensureEntity(alert.group_id);
    const checkpointId = `${alert.group_id}:${alert.id}`;
    checkpoints.push({
      checkpointId,
      entityRef: alert.group_id,
      signalRef: alert.id,
      comparator: '==',
      value: 'firing',
      description,
    });
    alertsSeen.push({
      checkpointId,
      entity: alert.group_id,
      signalRef: alert.id,
      description,
    });
  }

  return {
    rootId,
    reason: condition,
    category,
    mechanism,
    chainSteps,
    propagationsSeen,
    checkpoints,
    alertsSeen,
    duplicateAlerts,
    duplicateGroups,
    danglingEndpoints: [...danglingEndpoints].sort(),
    entities,
  };
}

/** The diagnosis entity order the exporter derives: root first, then each step's endpoints. */
function expectedEntities(rootId, propagations) {
  const seen = new Set();
  const out = [];
  const push = (id) => {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  };
  push(rootId);
  for (const step of propagations) {
    push(step.from);
    push(step.to);
  }
  return out;
}

/**
 * Read one scenario's metrics tables and describe the ingest that will read them.
 *
 * Two layouts: the per-pod tables name their service column `pod_name`, the
 * per-service tables `service_name`. The adapter counts the data rows it can
 * read as signals and the rows whose value cell is blank or a `NaN` token,
 * tracks the observed extent, and rewrites such a value cell to `NaN` so the
 * ingest counts it as a declared absence instead of quarantining the row.
 */
function adaptMetrics(scenarioDir, caseId) {
  const metricsDir = join(scenarioDir, 'metrics');
  if (!existsSync(metricsDir) || !statSync(metricsDir).isDirectory()) refuse(`${caseId}: metrics/ does not exist`);
  const names = readdirSync(metricsDir)
    .filter((name) => name.endsWith('.tsv'))
    .sort();
  if (names.length === 0) refuse(`${caseId}: metrics/ holds no .tsv table`);

  const files = {};
  const specs = [];
  let expectedSignals = 0;
  let missingRows = 0;
  let first = null;
  let last = null;
  const note = (time) => {
    if (first === null || time < first) first = time;
    if (last === null || time > last) last = time;
  };

  for (const name of names) {
    const path = join(metricsDir, name);
    const text = readFileSync(path, 'utf8');
    const lines = text.split(/\r?\n/);
    if (lines.length < 2) refuse(`${caseId}: metrics/${name} has no data row`);
    const header = lines[0].replace(/^\uFEFF/, '').split('\t');
    const timeAt = header.indexOf('timestamp');
    const valueAt = header.indexOf('value');
    const nameAt = header.indexOf('metric_name');
    const serviceAt = header.indexOf('pod_name') >= 0 ? header.indexOf('pod_name') : header.indexOf('service_name');
    if (timeAt < 0 || valueAt < 0 || nameAt < 0 || serviceAt < 0) {
      refuse(`${caseId}: metrics/${name} header lacks metric_name/timestamp/value and a service column`);
    }
    const serviceColumn = header[serviceAt];
    const out = [lines[0]];
    let rowsRead = 0;
    for (let index = 1; index < lines.length; index += 1) {
      const line = lines[index];
      if (line.trim() === '') continue;
      rowsRead += 1;
      const cells = line.split('\t');
      if (cells.length !== header.length) {
        refuse(`${caseId}: metrics/${name} line ${String(index + 1)} has ${String(cells.length)} cells, the header ${String(header.length)}`);
      }
      const time = naiveToUtc(cells[timeAt]);
      if (time === null) refuse(`${caseId}: metrics/${name} line ${String(index + 1)} time '${cells[timeAt]}' is unreadable`);
      note(time);
      const rawValue = cells[valueAt];
      const missing = rawValue === '' || rawValue === 'NaN' || rawValue === 'nan';
      if (missing) {
        missingRows += 1;
        cells[valueAt] = 'NaN';
        out.push(cells.join('\t'));
      } else if (!Number.isFinite(Number(rawValue))) {
        refuse(`${caseId}: metrics/${name} line ${String(index + 1)} value '${rawValue}' is neither a number nor a NaN token`);
      } else {
        expectedSignals += 1;
        out.push(line);
      }
    }
    if (rowsRead === 0) refuse(`${caseId}: metrics/${name} has no data row`);
    const key = `metrics/${name}`;
    files[key] = out.join('\n');
    specs.push({
      path: key,
      format: 'tsv',
      signalKind: 'metric',
      hasHeader: true,
      delimiter: '\t',
      assumeOffsetMinutes: 0,
      layout: { timestamp: 'timestamp', metricName: 'metric_name', metricValue: 'value', service: serviceColumn },
    });
  }

  return {
    files,
    specs,
    expectedSignals,
    missingRows,
    window: first === null ? null : { start: first, end: last },
  };
}

function oracleSummary(scored) {
  const scores = scored.map((one) => one.score);
  const distribution = {};
  for (const score of scores) {
    const key = String(score);
    distribution[key] = (distribution[key] ?? 0) + 1;
  }
  return scores.length === 0
    ? { min: null, max: null, mean: null, distribution }
    : {
        min: Math.min(...scores),
        max: Math.max(...scores),
        mean: scores.reduce((a, b) => a + b, 0) / scores.length,
        distribution,
      };
}

const scenarios = listScenarios(treeDir);
const results = [];
let peakMb = 0;
let totalMs = 0;
let totalSignals = 0;
let totalMissing = 0;
let duplicateAlerts = 0;
let duplicateGroups = 0;
let danglingEndpointCount = 0;

function emitReport() {
  const scored = results.filter((one) => one.status === 'scored');
  const report = {
    schema: 'rca-bench-itbench-scores/1',
    corpus: treeDir,
    targets: [TARGET],
    summary: {
      declared: scenarios.length,
      scored: scored.length,
      failed: results.filter((one) => one.status === 'failed').length,
      oracle: oracleSummary(scored),
      signals: totalSignals,
      missingRows: totalMissing,
      duplicateAlerts,
      duplicateGroups,
      danglingEndpoints: danglingEndpointCount,
      cost: {
        peakMb: Math.round(peakMb),
        totalMs: Math.round(totalMs),
        heapBudgetMb,
        heapLimitMb,
      },
    },
    cases: results,
  };
  const temp = `${reportPath}.partial`;
  writeFileSync(temp, `${JSON.stringify(report, null, 2)}\n`);
  renameSync(temp, reportPath);
}

console.log(`ITBENCH corpus ${treeDir} scenarios=${String(scenarios.length)} heap=${String(heapLimitMb)}MB budget=${String(heapBudgetMb)}MB`);

/**
 * Round-trip one scenario: adapt its answer key and metrics, ingest, export,
 * verify and score. A function of its own so the per-scenario file strings and
 * bundle are unreachable when it returns.
 */
function roundTripScenario(entry) {
  const started = performance.now();
  const { caseId } = entry;
  const key = readGroundTruth(entry.dir, caseId);
  const adapted = adaptMetrics(entry.dir, caseId);
  if (adapted.window === null) {
    results.push({ caseId, status: 'failed', reason: 'the scenario carries no metrics reading' });
    emitReport();
    return;
  }

  const ingested = ingestPrimeDataset(adapted.files, {
    dataset: 'itbench',
    system: SYSTEM,
    cases: [
      {
        caseId,
        component: key.rootId,
        faultType: key.mechanism,
        faultCategory: key.category,
        injectTime: adapted.window.start,
        window: adapted.window,
        causalChain: key.chainSteps,
        evidenceCheckpoints: key.checkpoints,
        query: key.reason,
        files: adapted.specs,
      },
    ],
    extraEntities: key.entities,
  });
  if (!ingested.ok) {
    results.push({ caseId, status: 'failed', reason: `ingest refused the scenario: ${ingested.error}` });
    emitReport();
    return;
  }
  const caseReport = ingested.report[0];
  const signals = caseReport === undefined ? 0 : caseReport.signals;
  const missing = caseReport === undefined ? 0 : caseReport.missing;
  const quarantine = caseReport === undefined ? [] : caseReport.quarantine;
  if (quarantine.length > 0) {
    results.push({
      caseId,
      status: 'failed',
      signals,
      reason: `${String(quarantine.length)} row(s) quarantined, first at ${quarantine[0].file} line ${String(quarantine[0].line)}: ${quarantine[0].reason}`,
    });
    emitReport();
    return;
  }
  if (signals !== adapted.expectedSignals || missing !== adapted.missingRows) {
    results.push({
      caseId,
      status: 'failed',
      signals,
      reason:
        `the ingest read ${String(signals)} signal(s) and ${String(missing)} missing row(s); ` +
        `the adapter emitted ${String(adapted.expectedSignals)} and ${String(adapted.missingRows)}`,
    });
    emitReport();
    return;
  }

  const exported = exportForScoreTarget(ingested.bundle, TARGET);
  if (exported.skipped.length > 0) {
    results.push({ caseId, status: 'failed', signals, reason: `the exporter skipped the scenario: ${exported.skipped[0].reason}` });
    emitReport();
    return;
  }
  const shape = scoreExport(TARGET, exported.files);
  if (!shape.passed) {
    const failing = shape.checks.filter((check) => !check.passed).map((check) => `${check.id} (${check.detail})`);
    results.push({
      caseId,
      status: 'failed',
      signals,
      reason: `the export does not match itbench's field contract - ${failing.join('; ')}`,
    });
    emitReport();
    return;
  }

  // Compare every field the answer key states with the field the exporter wrote.
  const written = JSON.parse(exported.files[`scenarios/${caseId}/scenario.json`]);
  const mismatched = [];
  if (written.scenario_name !== caseId) mismatched.push('scenario_name');
  if (written.scenario_description !== key.reason) mismatched.push('scenario_description');
  if (written.scenario_class !== CLASS_BY_CATEGORY[key.category]) mismatched.push('scenario_class');
  const diagnosis = isRecord(written.scenario_groundtruth) && isRecord(written.scenario_groundtruth.diagnosis)
    ? written.scenario_groundtruth.diagnosis
    : undefined;
  if (diagnosis === undefined) {
    mismatched.push('diagnosis');
  } else {
    const wantEntities = expectedEntities(key.rootId, key.propagationsSeen);
    const gotEntities = Array.isArray(diagnosis.entities) ? diagnosis.entities : [];
    if (JSON.stringify(gotEntities) !== JSON.stringify(wantEntities)) mismatched.push('diagnosis.entities');
    const gotChain = Array.isArray(diagnosis.fault_propagation_chain) ? diagnosis.fault_propagation_chain : [];
    if (gotChain.length !== key.propagationsSeen.length) {
      mismatched.push('diagnosis.fault_propagation_chain');
    } else {
      for (let index = 0; index < gotChain.length; index += 1) {
        const want = key.propagationsSeen[index];
        const got = gotChain[index];
        if (
          !isRecord(got) ||
          got.step !== want.step ||
          got.from_entity !== want.from ||
          got.to_entity !== want.to ||
          got.mechanism !== want.mechanism
        ) {
          mismatched.push(`diagnosis.fault_propagation_chain[${String(index)}]`);
        }
      }
    }
    const gotConditions = Array.isArray(diagnosis.fault_conditions) ? diagnosis.fault_conditions : [];
    if (gotConditions.length !== key.alertsSeen.length) {
      mismatched.push('diagnosis.fault_conditions');
    } else {
      for (let index = 0; index < gotConditions.length; index += 1) {
        const want = key.alertsSeen[index];
        const got = gotConditions[index];
        if (
          !isRecord(got) ||
          got.checkpoint_id !== want.checkpointId ||
          got.entity !== want.entity ||
          got.signal_ref !== `${want.entity}|${want.signalRef}` ||
          got.comparator !== '==' ||
          got.value !== 'firing' ||
          got.description !== want.description
        ) {
          mismatched.push(`diagnosis.fault_conditions[${String(index)}]`);
        }
      }
    }
  }
  if (mismatched.length > 0) {
    results.push({
      caseId,
      status: 'failed',
      signals,
      reason: `the export disagrees with the corpus on ${mismatched.join(', ')}`,
    });
    emitReport();
    return;
  }

  const report = runAllOfficialRegressions(
    Object.fromEntries(SCORE_TARGET_IDS.map((target) => [target, target === TARGET ? exported.files : {}])),
  ).find((one) => one.target === TARGET);
  const caseScore = report === undefined || report.cases.length === 0 ? undefined : report.cases[0].oracleScore;
  if (caseScore !== 1) {
    results.push({
      caseId,
      status: 'failed',
      signals,
      ...(caseScore === undefined ? {} : { score: caseScore }),
      reason: `the export does not score 1.00 under itbench's published rule (got ${String(caseScore)})`,
    });
    emitReport();
    return;
  }

  const elapsedMs = performance.now() - started;
  const heapMb = process.memoryUsage().heapUsed / 1048576;
  if (heapMb > peakMb) peakMb = heapMb;
  totalMs += elapsedMs;
  totalSignals += signals;
  totalMissing += missing;
  duplicateAlerts += key.duplicateAlerts;
  duplicateGroups += key.duplicateGroups;
  danglingEndpointCount += key.danglingEndpoints.length;
  results.push({
    caseId,
    status: 'scored',
    score: caseScore,
    signals,
    missing,
    alerts: key.alertsSeen.length,
    propagations: key.propagationsSeen.length,
    entities: expectedEntities(key.rootId, key.propagationsSeen).length,
    scenarioClass: written.scenario_class,
    ...(key.duplicateAlerts > 0 ? { duplicateAlerts: key.duplicateAlerts } : {}),
    ...(key.duplicateGroups > 0 ? { duplicateGroups: key.duplicateGroups } : {}),
    ...(key.danglingEndpoints.length > 0 ? { danglingEndpoints: key.danglingEndpoints } : {}),
  });
  console.log(
    `ITBENCH PASS ${caseId} signals=${String(signals)} missing=${String(missing)} alerts=${String(key.alertsSeen.length)} ` +
      `oracle=1.00 heap=${String(Math.round(heapMb))}MB ms=${String(Math.round(elapsedMs))}`,
  );
  emitReport();
}

for (const entry of scenarios) {
  try {
    roundTripScenario(entry);
  } catch (error) {
    if (!(error instanceof ScenarioRefusal)) throw error;
    const prefix = `${entry.caseId}: `;
    const reason = error.message.startsWith(prefix) ? error.message.slice(prefix.length) : error.message;
    results.push({ caseId: entry.caseId, status: 'failed', reason });
    emitReport();
  }
}

const scored = results.filter((one) => one.status === 'scored');
const failed = results.filter((one) => one.status === 'failed');
const summary = oracleSummary(scored);
console.log(
  `ITBENCH ${String(scored.length)} of ${String(scenarios.length)} scenario(s) round-tripped at oracle=` +
    `${summary.mean === null ? 'n/a' : Number(summary.mean).toFixed(2)}; ${String(failed.length)} failed`,
);
for (const one of failed) console.log(`ITBENCH FAIL ${one.caseId}: ${one.reason}`);
process.exit(failed.length > 0 || scored.length !== scenarios.length ? 1 : 0);
