import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * How `official-data.yml` runs an OpenRCA 1.0 slice on a dispatched run.
 *
 * ## Why the workflow text is the subject
 *
 * The behaviour this file is about is wiring: the round trip and the descriptor
 * derivation already exist and are tested against real slices, and what could go
 * wrong on a dispatched run is that a step is missing, runs for the wrong anchor,
 * reads the wrong directory or uploads the answer key inside the artefact.
 * Every one of those is decidable from the workflow text and the registry, the
 * same way `official-data-destination.test.ts` holds the destination and its
 * failure vocabulary.
 *
 * ## What is asserted, and the mutation that must trip each rule
 *
 *  - the dispatch offers `openrca-1.0` and exactly the six slice assets the
 *    registry holds, because a choice the registry does not know would fetch
 *    nothing and a slice absent from the list would be unreachable;
 *  - the label fetch, descriptor derivation and round trip exist, carry the
 *    OpenRCA-only guard, and pass the declared variables -- one slice at a time;
 *  - the RCAEval steps carry the inverse guard, so an OpenRCA run does not try
 *    to derive RCAEval descriptors from a slice or check aggregate tables that
 *    are not there;
 *  - the artefact carries the slice id, not only the shared anchor;
 *  - the labels are written outside the report directory the artefact uploads.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const WORKFLOW = resolve(ROOT, '.github', 'workflows', 'official-data.yml');
const text = readFileSync(WORKFLOW, 'utf8');
const registry = JSON.parse(
  readFileSync(resolve(ROOT, 'golden-master', 'official-assets.json'), 'utf8'),
) as {
  assets: Array<{ id: string; anchor: string; extractsTo: string | null }>;
};

const sliceIds = registry.assets
  .filter((asset) => asset.anchor === 'openrca-1.0' && asset.extractsTo === asset.id)
  .map((asset) => asset.id);

/** The option list of one `workflow_dispatch` input, in the order written. */
function dispatchOptions(source: string, input: string): string[] {
  const lines = source.split('\n');
  const at = lines.findIndex((line) => line === `      ${input}:`);
  if (at === -1) return [];
  const values: string[] = [];
  let inOptions = false;
  for (let index = at + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^ {6}\S/.test(line)) break;
    if (line === '        options:') {
      inOptions = true;
      continue;
    }
    if (inOptions) {
      const match = /^ {10}- (.+)$/.exec(line);
      if (match === null) break;
      values.push(match[1]);
    }
  }
  return values;
}

/** The lines of the step named `name`, from its `- name:` to the next step. */
function stepBlock(source: string, name: string): string {
  const lines = source.split('\n');
  const at = lines.findIndex((line) => line === `      - name: ${name}`);
  if (at === -1) return '';
  const block: string[] = [];
  for (let index = at + 1; index < lines.length; index += 1) {
    if (/^ {6}- /.test(lines[index])) break;
    block.push(lines[index]);
  }
  return block.join('\n');
}

function checkDispatchCoverage(source: string): string[] {
  const violations: string[] = [];
  if (!dispatchOptions(source, 'anchor').includes('openrca-1.0')) {
    violations.push('the anchor input does not offer openrca-1.0');
  }
  const options = dispatchOptions(source, 'slice');
  if (JSON.stringify(options) !== JSON.stringify(sliceIds)) {
    violations.push(`the slice input offers ${options.join(', ')}; the registry holds ${sliceIds.join(', ')}`);
  }
  const defaultSlice = /^\s+default: (\S+)$/m.exec(
    source.slice(source.indexOf('      slice:'), source.indexOf('  schedule:')),
  );
  if (defaultSlice === null || !options.includes(defaultSlice[1])) {
    violations.push('the slice input has no default among its options');
  }
  return violations;
}

function checkOpenRcaSteps(source: string): string[] {
  const violations: string[] = [];
  const expected: Array<{ name: string; commands: string[]; timeout?: string }> = [
    {
      name: 'Fetch the OpenRCA label tables for the slice',
      commands: ['scripts/fetch-openrca-labels.mjs --slice "$SLICE" --out "$LABELS"'],
      timeout: '15',
    },
    {
      name: 'Derive the OpenRCA case descriptors from the slice and its labels',
      commands: [
        'scripts/gen-openrca-cases.mjs --slice "$OFFICIAL_DIR" --labels "$LABELS" --out "$OPENRCA_CASES"',
      ],
      timeout: '10',
    },
    {
      name: 'Round-trip the OpenRCA slice and score it with the official rule',
      commands: [
        'scripts/openrca-roundtrip.mjs --slice "$OFFICIAL_DIR" --cases "$OPENRCA_CASES" --report "$OPENRCA_SCORES"',
      ],
      timeout: '240',
    },
  ];
  for (const step of expected) {
    const block = stepBlock(source, step.name);
    if (block === '') {
      violations.push(`no step is named '${step.name}'`);
      continue;
    }
    if (!block.includes("if: github.event.inputs.anchor == 'openrca-1.0'")) {
      violations.push(`'${step.name}' is not guarded to the OpenRCA anchor`);
    }
    if (!block.includes(`timeout-minutes: ${step.timeout}`)) {
      violations.push(`'${step.name}' has no ${step.timeout}-minute bound`);
    }
    for (const command of step.commands) {
      if (!block.includes(command)) violations.push(`'${step.name}' does not run: ${command}`);
    }
  }
  return violations;
}

function checkRaevalStepsAreGuardedOff(source: string): string[] {
  const steps = [
    'Derive the case descriptors from what was downloaded',
    'Round-trip the corpus and score it with the official rule',
    'Every aggregate table the corpus ships is either reproduced or refused',
  ];
  return steps
    .filter((name) => !stepBlock(source, name).includes("if: github.event.inputs.anchor != 'openrca-1.0'"))
    .map((name) => `'${name}' runs for an OpenRCA dispatch as well`);
}

function checkArtifactIdentifiesTheSlice(source: string): string[] {
  const violations: string[] = [];
  if (!stepBlock(source, 'Fetch the corpus outside the working tree').includes('echo "tag=${tag}" >> "$GITHUB_OUTPUT"')) {
    violations.push('the fetch step does not export the tag the artefact is named by');
  }
  if (!source.includes('if [ "$ANCHOR" = "openrca-1.0" ]; then tag="$SLICE"; fi')) {
    violations.push('the tag is not the slice id for an OpenRCA run');
  }
  const upload = stepBlock(source, 'Upload the derived descriptors, the score report and the measured pins');
  if (!upload.includes("name: ${{ steps.fetch.outputs.tag || 'rcaeval-re2' }}-round-trip")) {
    violations.push('the artefact is not named by the run tag');
  }
  if (upload.includes('steps.fetch.outputs.anchor')) {
    violations.push('the artefact is named by the shared anchor, so six slices would upload under one name');
  }
  return violations;
}

function checkLabelsStayOutOfTheArtifact(source: string): string[] {
  const violations: string[] = [];
  const naming = stepBlock(source, 'Name the destination once');
  if (!naming.includes('echo "LABELS=$RUNNER_TEMP/labels"')) {
    violations.push('the labels directory is not exported under $RUNNER_TEMP/labels');
  }
  return violations;
}

const RULES: [string, (source: string) => string[]][] = [
  ['the dispatch covers the openrca anchor and its six slices', checkDispatchCoverage],
  ['the OpenRCA steps exist with the guard and the measured bounds', checkOpenRcaSteps],
  ['the RCAEval steps are guarded off for an OpenRCA run', checkRaevalStepsAreGuardedOff],
  ['the artefact names the slice', checkArtifactIdentifiesTheSlice],
  ['the labels stay outside the artefact', checkLabelsStayOutOfTheArtifact],
];

describe('official-data.yml · the OpenRCA 1.0 dispatch', () => {
  it('holds the registry has six slices, so the coverage rule is not vacuous', () => {
    expect(sliceIds).toHaveLength(6);
  });

  for (const [name, rule] of RULES) {
    it(`holds: ${name}`, () => {
      expect(rule(text)).toEqual([]);
    });
  }
});

describe('official-data.yml · the OpenRCA rules can fail', () => {
  const CASES: [string, string, string][] = [
    [
      'a slice dropped from the dispatch options',
      '          - openrca-bank-dates-late\n',
      '',
    ],
    [
      'the OpenRCA round trip left unguarded',
      "      - name: Round-trip the OpenRCA slice and score it with the official rule\n        if: github.event.inputs.anchor == 'openrca-1.0'\n",
      "      - name: Round-trip the OpenRCA slice and score it with the official rule\n",
    ],
    [
      'an RCAEval step left running for an OpenRCA dispatch',
      "      - name: Derive the case descriptors from what was downloaded\n        if: github.event.inputs.anchor != 'openrca-1.0'\n",
      "      - name: Derive the case descriptors from what was downloaded\n",
    ],
    [
      'the artefact named by the anchor instead of the slice',
      "name: ${{ steps.fetch.outputs.tag || 'rcaeval-re2' }}-round-trip",
      "name: rcaeval-${{ steps.fetch.outputs.anchor || 'rcaeval-re2' }}-round-trip",
    ],
    [
      'the labels written into the report directory the artefact uploads',
      'echo "LABELS=$RUNNER_TEMP/labels"',
      'echo "LABELS=$REPORTS/labels"',
    ],
    [
      'a label step reading the wrong directory',
      'node scripts/fetch-openrca-labels.mjs --slice "$SLICE" --out "$LABELS"',
      'node scripts/fetch-openrca-labels.mjs --slice "$SLICE" --out "$OFFICIAL_DIR"',
    ],
  ];

  for (const [name, from, to] of CASES) {
    it(`reports: ${name}`, () => {
      expect(text).toContain(from);
      const mutated = text.replace(from, to);
      expect(mutated).not.toBe(text);
      const caught = RULES.filter(([, rule]) => rule(mutated).length > 0).map(([rule]) => rule);
      expect(caught.length).toBeGreaterThan(0);
    });
  }
});
