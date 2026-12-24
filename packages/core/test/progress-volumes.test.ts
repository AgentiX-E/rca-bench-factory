import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import {
  MAX_BYTES,
  check,
  indexCovers,
  labelOf,
  populationsOf,
  readVolumes,
  straysIn,
} from '../../../scripts/progress-volumes.mjs';

/**
 * The progress log is one index and four volumes, and this is what holds that.
 *
 * The audit log was split by size (finding 195) because a finding is cited by
 * number and a number does not care which volume holds it. **A round is not that**:
 * "the fix did not work" means what it says only because the previous round
 * described the fix. So the split here is by run order, the volumes tile the log,
 * and the rules below are about the two things a sequence can get wrong -- a
 * boundary drawn through a round, and an order that does not advance.
 *
 * Every case is a fixture directory, because a check that can only be run against
 * the real log is a check whose failure modes are all in the future.
 */

/** The gate this file drives, declared as well as spawned. */
export const DRIVES = ['scripts/check-progress-volumes.mjs'];

const SCRATCH = mkdtempSync(join(tmpdir(), 'rca-progress-volumes-'));
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = join(ROOT, 'scripts', 'check-progress-volumes.mjs');

afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));

/**
 * A directory holding the given volume bodies, keyed by file name.
 *
 * Each body is padded to `FIXTURE_BYTES`, because a volume is tens of kilobytes and a
 * twenty-byte one is not a volume. That mattered the moment the guard gained a relation
 * rather than a constant: `check` requires the index to be smaller than the volume that is
 * still open, and a fixture whose "volume" is one heading would have made every structural
 * test red for a size reason it was not written to exercise. Padding is the honest fix --
 * the alternative, an option that turns the relation off, is a seam that invites exactly
 * the kind of test that measures nothing. The cases that are *about* the relation override
 * the padding by hand, because the sizes there are the subject.
 */
const FIXTURE_BYTES = 4_000;

function volumesOf(files: Record<string, string>): string {
  const dir = mkdtempSync(join(SCRATCH, 'v-'));
  mkdirSync(dir, { recursive: true });
  for (const [name, body] of Object.entries(files)) {
    const filler = 'A fixture volume, padded so the size relation has something to compare against.\n';
    const pad = body.length >= FIXTURE_BYTES ? '' : filler.repeat(Math.ceil((FIXTURE_BYTES - body.length) / filler.length));
    writeFileSync(join(dir, name), body + pad);
  }
  return dir;
}

/**
 * The row the newest round owes: four dimensions for each of the two packages.
 *
 * It is a constant here because every fixture that closes a round with a ledger now carries it --
 * the rule `readVolumes` gained in v3.67 judges the round that can still be written, and in a
 * fixture that round is the last one in the file. Writing it once keeps the four fixtures that
 * are about *other* rules from each spelling a different row.
 */
const COVERAGE = '| coverage | `core` **99.97 / 99.80 / 100 / 99.97**, `cli` **100 / 100 / 100 / 100** |';

/** An index whose table rows hold the given numbers, in the shape the guard reads. */
function indexFor(rows: [string, number, string, string][]): string {
  return [
    '# Progress tracking',
    '',
    '| file | entries | first | last |',
    '| --- | --- | --- | --- |',
    ...rows.map(([name, count, first, last]) => `| [${name}](progress/${name}) | ${count} | ${first} | ${last} |`),
  ].join('\n');
}

describe('a label a reader can cite', () => {
  it('is the number, in whichever era the round was written', () => {
    expect(labelOf('## Pass 34 -- re-deriving finding 121')).toBe('Pass 34');
    expect(labelOf('## Pass 14 — the provider is configuration')).toBe('Pass 14');
    expect(labelOf('## v2.06 — the corpus nobody wrote')).toBe('v2.06');
  });

  it('keeps the addendum, because it is the one entry allowed to share a version', () => {
    expect(labelOf('## v2.15, addendum — the gate I ran could not fail')).toBe('v2.15, addendum');
  });

  it('is null for the two rounds that belong to neither numbering', () => {
    // `## Finding 124` and `## Iteration — F-41/42/43` sit between `Pass 35` and
    // `Pass 36`. Inventing a label would make the table claim an order the log has
    // not got.
    expect(labelOf('## Finding 124 — the gate inventory')).toBe(null);
    expect(labelOf('## Iteration — F-41 / F-42 / F-43')).toBe(null);
  });
});

/**
 * The population, counted rather than named.
 *
 * `check-progress-volumes` printed `268 round(s)`, and 268 is a count of `## ` headings: 215
 * `vX.YY` rounds, one addendum, fifty `Pass` rounds and two sections that carry no number. That
 * is finding 585's error -- a heading count published as a round count -- in the file next door,
 * where it survived because 585 repaired a **subtraction** (`rounds.length - recordRounds.size`,
 * two operands in two units) and left the summary printing the same mixture (finding 600).
 * `check-open-list` prints 215 for the rounds, so two gates were publishing one word for two
 * populations and neither line said which.
 *
 * The fix is arithmetic a reader can perform on the page: the total, then the four kinds that
 * make it. The buckets are a partition of `labelOf` -- it returns `Pass N`, `vX.YY`,
 * `vX.YY, addendum`, or null -- so nothing can be dropped between the total and its parts, and
 * the two gates now print the same three characters for the same 215.
 */
describe('the population line, which a reader reconciles by adding it up', () => {
  it('prints the four kinds it counts beside the total they make', () => {
    const dir = volumesOf({
      'volume-01.md': '## Pass 1 — one\n',
      'volume-02.md': '## v2.06 — two\n\n## Finding 124 — three\n\n## v2.15 — four\n\n## v2.15, addendum — five\n',
    });
    const result = check(
      indexFor([
        ['volume-01.md', 1, 'Pass 1', 'Pass 1'],
        ['volume-02.md', 4, 'v2.06', 'v2.15, addendum'],
      ]),
      dir,
    );
    expect(result.errors).toEqual([]);
    expect(result.summary).toContain(
      '5 heading(s): 2 `vX.YY` round(s), 1 addendum(s), 1 `Pass` round(s), 1 unnumbered',
    );
  });

  it('counts a heading of no known kind as unnumbered rather than dropping it', () => {
    // The bucket that makes the sum closed. A `## ` heading that names neither era still occupies
    // a line in a volume, and a total that did not include it would be a total a reader could not
    // reach by adding the parts.
    const dir = volumesOf({ 'volume-01.md': '## v2.06 — one\n\n## What the gate could not name\n' });
    const summary = check(indexFor([['volume-01.md', 2, 'v2.06', 'v2.06']]), dir).summary;
    expect(summary).toContain('2 heading(s): 1 `vX.YY` round(s), 0 addendum(s), 0 `Pass` round(s), 1 unnumbered');
  });

  it('refuses a heading shaped like a round that it cannot label', () => {
    // `check-open-list` reads `## v3.62` followed by anything as round `v3.62` -- its `\b` -- and
    // this module's `VERSION` needs a space and then a title. One heading, two counts: the other
    // gate would call it a round and this one would bury it in "unnumbered", which is a word that
    // reads like a rounding rather than like a defect.
    const dir = volumesOf({ 'volume-01.md': '## v3.62—no space before the title\n' });
    const errors = readVolumes(dir).errors.join('\n');
    expect(errors).toContain('begins like a round');
    expect(errors).toContain('check-open-list');
  });

  it('adds up on the shipped log, where every kind is present', () => {
    // The fixture above proves the format; this proves the corpus exercises all four buckets, so
    // a reader reconciling 215 against `check-open-list` has the other 53 named for them.
    const { order } = readVolumes();
    const populations = populationsOf(order);
    const total = populations.version + populations.addendum + populations.pass + populations.unnumbered;
    expect(total).toBe(order.length);
    expect(Object.values(populations).every((count) => count > 0)).toBe(true);
  });
});

describe('the shape of a volume', () => {
  it('accepts contiguous volumes that the index names', () => {
    const dir = volumesOf({
      'volume-01.md': '## Pass 1 — one\n\nbody\n',
      'volume-02.md': '## Pass 2 -- two\n\nbody\n',
    });
    const result = check(indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 1'], ['volume-02.md', 1, 'Pass 2', 'Pass 2']]), dir);
    expect(result.errors).toEqual([]);
    expect(result.summary).toContain('2 volume(s), 2 heading(s): 0 `vX.YY` round(s), 0 addendum(s), 2 `Pass` round(s), 0 unnumbered');
  });

  it('names the fullest volume rather than only its size', () => {
    // Here the fullest volume usually *is* the newest, which is what made the unnamed reading survive:
    // the reader's guess was right often enough to be trusted. The fixture makes the answer the oldest
    // volume, so the test fails for a rule that returns a position rather than a name (finding 294).
    const dir = volumesOf({
      'volume-01.md': `## Pass 1 — one\n\n${'x'.repeat(6_000)}\n`,
      'volume-02.md': '## Pass 2 -- two\n\nbody\n',
    });
    const summary = check(indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 1'], ['volume-02.md', 1, 'Pass 2', 'Pass 2']]), dir).summary;
    expect(summary).toContain('largest volume-01.md at');
    expect(summary).not.toContain('largest volume-02.md');
  });

  it('refuses a volume over the budget, and says how to make room', () => {
    const dir = volumesOf({ 'volume-01.md': `## Pass 1 — one\n\n${'x'.repeat(MAX_BYTES)}\n` });
    const errors = check(indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 1']]), dir).errors.join('\n');
    expect(errors).toContain('is 200');
    expect(errors).toContain('start the next volume');
  });

  it('judges the budget on the volume that can still grow, and only there', () => {
    // volume-01 over the budget and volume-02 under it: nothing appends to volume-01, so the
    // number cannot force the decision it exists for, and refusing a repair there with
    // "start the next volume" would be advice that volume cannot follow (finding 208).
    const closed = volumesOf({
      'volume-01.md': `## Pass 1 — one\n\n${'x'.repeat(MAX_BYTES)}\n`,
      'volume-02.md': '## Pass 2 — two\n',
    });
    const index = indexFor([
      ['volume-01.md', 1, 'Pass 1', 'Pass 1'],
      ['volume-02.md', 1, 'Pass 2', 'Pass 2'],
    ]);
    expect(check(index, closed).errors.join('\n')).not.toContain('start the next volume');

    // The same file as the last volume is refused, because that is the one a round lands in.
    const last = volumesOf({ 'volume-01.md': `## Pass 1 — one\n\n${'x'.repeat(MAX_BYTES)}\n` });
    expect(check(indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 1']]), last).errors.join('\n')).toContain(
      'start the next volume',
    );
  });

  it('prints every volume\'s size, which is what replaces a rule on the closed ones', () => {
    // The cost of judging only the last volume is that a closed one could be grown by an
    // edit unnoticed. The sizes are therefore printed, all of them, on every run -- a
    // volume that doubled shows up in the line a reader of a red build already reads.
    const dir = volumesOf({ 'volume-01.md': '## Pass 1 — one\n', 'volume-02.md': '## Pass 2 — two\n' });
    const result = check(
      indexFor([
        ['volume-01.md', 1, 'Pass 1', 'Pass 1'],
        ['volume-02.md', 1, 'Pass 2', 'Pass 2'],
      ]),
      dir,
    );
    expect(result.summary).toMatch(/sizes [\d,]+ \/ [\d,]+/);
    expect(result.summary.match(/sizes ([\d, /]+?);/)?.[1].split(' / ')).toHaveLength(2);
  });

  it('refuses a volume that begins mid-round, because the boundary went through a sentence', () => {
    const dir = volumesOf({ 'volume-01.md': 'the end of a sentence.\n\n## Pass 2 — two\n' });
    expect(check(indexFor([['volume-01.md', 1, 'Pass 2', 'Pass 2']]), dir).errors.join('\n')).toContain(
      'does not begin at a `## ` heading',
    );
  });

  it('refuses a volume whose name skips a number, because a gap hides a lost file', () => {
    const dir = volumesOf({
      'volume-01.md': '## Pass 1 — one\n',
      'volume-03.md': '## Pass 2 — two\n',
    });
    expect(
      check(indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 1'], ['volume-03.md', 1, 'Pass 2', 'Pass 2']]), dir).errors.join('\n'),
    ).toContain('should be `volume-02.md`');
  });

  it('refuses a directory with no volumes at all', () => {
    const result = readVolumes(join(SCRATCH, 'not-there'));
    expect(result.volumes).toEqual([]);
    expect(result.errors.join('\n')).toContain('no `');
  });

  it('refuses a volume with no round in it', () => {
    const dir = volumesOf({ 'volume-01.md': 'just prose, no heading\n' });
    expect(check('', dir).errors.join('\n')).toContain('holds no round');
  });
});

describe('the order, across two naming eras', () => {
  it('refuses a pass that does not advance, because a round was moved or duplicated', () => {
    const dir = volumesOf({
      'volume-01.md': '## Pass 7 — one\n',
      'volume-02.md': '## Pass 5 — two\n',
    });
    const errors = check(
      indexFor([['volume-01.md', 1, 'Pass 7', 'Pass 7'], ['volume-02.md', 1, 'Pass 5', 'Pass 5']]),
      dir,
    ).errors.join('\n');
    expect(errors).toContain('comes after Pass 7');
  });

  it('refuses a pass filed among the versions, because the eras are in order', () => {
    const dir = volumesOf({ 'volume-01.md': '## v2.06 — one\n\n## Pass 40 -- two\n' });
    expect(check(indexFor([['volume-01.md', 2, 'v2.06', 'Pass 40']]), dir).errors.join('\n')).toContain(
      'the log has two eras',
    );
  });

  it('refuses a version that goes backwards', () => {
    const dir = volumesOf({ 'volume-01.md': '## v2.10 — one\n\n## v2.08 — two\n' });
    expect(check(indexFor([['volume-01.md', 2, 'v2.10', 'v2.08']]), dir).errors.join('\n')).toContain(
      'the log is ordered by version',
    );
  });

  it('refuses two entries claiming one version, unless the second is an addendum', () => {
    const twice = volumesOf({ 'volume-01.md': '## v2.15 — one\n\n## v2.15 — again\n' });
    expect(check(indexFor([['volume-01.md', 2, 'v2.15', 'v2.15']]), twice).errors.join('\n')).toContain(
      'only an `, addendum` entry may share a version',
    );

    const addendum = volumesOf({ 'volume-01.md': '## v2.15 — one\n\n## v2.15, addendum — the gate could not fail\n' });
    expect(check(indexFor([['volume-01.md', 2, 'v2.15', 'v2.15, addendum']]), addendum).errors).toEqual([]);
  });

  it('does not read a quoted heading inside a fence as a round', () => {
    // v2.26 quotes four example headings and v2.27 quotes a verdict block. A count
    // that included them would report rounds the volume does not hold -- the audit
    // guard was wrong about its own example first, and this is the same lesson.
    const dir = volumesOf({
      'volume-01.md': '## v2.06 — one\n\n```\n## Pass 40 -- quoted\n## v2.99 — quoted\n```\n',
    });
    const result = check(indexFor([['volume-01.md', 1, 'v2.06', 'v2.06']]), dir);
    expect(result.errors).toEqual([]);
    expect(result.order).toHaveLength(1);
  });
});

describe('the index that has to reach them', () => {
  it('refuses a volume the index does not name, because that volume is unreachable', () => {
    const errors = indexCovers(indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 1']]), [
      { name: 'volume-01.md', count: 1, first: 'Pass 1', last: 'Pass 1' },
      { name: 'volume-02.md', count: 1, first: 'Pass 2', last: 'Pass 2' },
    ]).join('\n');
    expect(errors).toContain('progress/volume-02.md` 0 time(s)');
  });

  it('refuses a row whose count has drifted, because a reader picks a volume by it', () => {
    const dir = volumesOf({ 'volume-01.md': '## Pass 1 — one\n\n## Pass 2 — two\n' });
    const stale = indexCovers(indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 2']]), readVolumes(dir).volumes).join('\n');
    expect(stale).toContain('holds 1 entries Pass 1–Pass 2; the file holds 2 Pass 1–Pass 2');
  });

  it('refuses a row whose range has drifted, which is the same lie one column over', () => {
    const dir = volumesOf({ 'volume-01.md': '## Pass 1 — one\n\n## Pass 3 — three\n' });
    const stale = indexCovers(indexFor([['volume-01.md', 2, 'Pass 1', 'Pass 2']]), readVolumes(dir).volumes).join('\n');
    expect(stale).toContain('Pass 1–Pass 2; the file holds 2 Pass 1–Pass 3');
  });

  it('refuses an index that names a volume outside a row it can read', () => {
    const bullet = '# Progress\n\n- [volume-01.md](progress/volume-01.md)\n';
    expect(indexCovers(bullet, [{ name: 'volume-01.md', count: 1, first: 'Pass 1', last: 'Pass 1' }]).join('\n')).toContain(
      'not in a row this reader can read',
    );
  });

  it('refuses a round left behind in the index, which is two homes for one round', () => {
    const text = '## Pass log\n\n## Pass 40 -- the round that never moved\n';
    expect(straysIn(text).join('\n')).toContain('still holds `## Pass 40 -- the round that never moved`');
  });

  it('does not read a quoted round in the index as a stray', () => {
    expect(straysIn('## Pass log\n\n```\n## Pass 40 -- quoted\n```\n')).toEqual([]);
  });
});

describe('the command, because a gate nobody has seen fail is not a gate', () => {
  function run(dir: string, index: string) {
    return spawnSync(process.execPath, [SCRIPT], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, RCA_PROGRESS_DIR: dir, RCA_PROGRESS_INDEX: index },
    });
  }

  it('exits zero on a log the index reaches, and says what it counted', () => {
    const dir = volumesOf({
      'volume-01.md': '## Pass 1 — one\n',
      'volume-02.md': '## v2.06 — two\n',
    });
    const index = join(SCRATCH, 'index-ok.md');
    writeFileSync(index, indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 1'], ['volume-02.md', 1, 'v2.06', 'v2.06']]));
    const result = run(dir, index);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('check-progress-volumes: OK');
    // Two headings, one of them a `Pass` round and one of them a `vX.YY` round: the total is what
    // `readVolumes` walked, and the four numbers after it are what the walk found (finding 600).
    expect(result.stdout).toContain('2 heading(s): 1 `vX.YY` round(s), 0 addendum(s), 1 `Pass` round(s), 0 unnumbered');
  });

  it('exits non-zero on a stale row, and the sentence says which file and which numbers', () => {
    const dir = volumesOf({ 'volume-01.md': '## Pass 1 — one\n' });
    const index = join(SCRATCH, 'index-bad.md');
    writeFileSync(index, indexFor([['volume-01.md', 7, 'Pass 1', 'Pass 1']]));
    const result = run(dir, index);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('docs/progress.md says volume-01.md holds 7 entries');
  });
});

/**
 * The index and the thing it is still being compared with.
 *
 * v2.28 wrote that the index had become "the largest single file in `docs/`", and it was
 * the **smallest** of the five progress files -- a claim nobody measured, in a round whose
 * subject was that a measurement must be taken rather than assumed. The rule that replaced
 * it was a relation rather than a number: the file a reader opens first, to find their way
 * to the others, must not be bigger than the things it indexes.
 *
 * The relation was right and **the set was wrong** (finding 501). "The things it indexes"
 * was read as *every* volume, and a volume that has been closed cannot grow, so the bound
 * was the smallest closed volume -- a constant wearing a relation's clothes. It was 955
 * bytes at the start of v3.76 and 15 bytes at the end, and the refusal names two repairs,
 * neither of which exists: the section that grew was `## Open`, which is the index's own
 * content, and no record may be added to a volume frozen eleven volumes ago.
 *
 * So the comparison is against the volume that is **still open**. That one grows every
 * round the log is written, which is what a bound has to do to be a bound rather than a
 * wall, and the split instruction survives: a new volume must be born larger than the
 * index, which is the reason v2.47's split moved twenty-one rounds.
 */
describe('the index has not outgrown the volume it is still being compared with', () => {
  it('does not refuse an index that a closed volume can no longer match', () => {
    // The defect, in the smallest form that has it: the oldest volume was closed long ago
    // and the index has since grown past it, while the volume still being written is
    // comfortably larger. Before v3.77 this was the refusal that started every round with
    // an edit that only moved bytes.
    const dir = volumesOf({
      'volume-01.md': `## Pass 1 -- closed, and small\n\n${'x'.repeat(400)}\n`,
      'volume-02.md': `## Pass 2 -- still open, and large\n\n${'x'.repeat(24_000)}\n`,
    });
    const index = indexFor([
      ['volume-01.md', 1, 'Pass 1', 'Pass 1'],
      ['volume-02.md', 1, 'Pass 2', 'Pass 2'],
    ]);
    const result = check(`${index}\n\n${'y'.repeat(6_000)}\n`, dir);
    expect(result.errors).toEqual([]);
  });

  it('refuses an index bigger than the volume that is still open, and names it', () => {
    const dir = volumesOf({
      'volume-01.md': `## Pass 1 -- closed\n\n${'x'.repeat(400)}\n`,
      'volume-02.md': `## Pass 2 -- still open\n\n${'x'.repeat(400)}\n`,
    });
    const index = indexFor([
      ['volume-01.md', 1, 'Pass 1', 'Pass 1'],
      ['volume-02.md', 1, 'Pass 2', 'Pass 2'],
    ]);
    const errors = check(`${index}\n\n${'y'.repeat(6_000)}\n`, dir).errors.join('\n');
    expect(errors).toContain('volume-02.md');
    expect(errors).toContain('still open');
    // And it says what to do about it, because "your index is large" is not a repair.
    expect(errors).toContain('belongs');
    // The smallest volume here is also volume-01, and naming *it* would be the defect.
    expect(errors).not.toContain('smallest');
  });

  it('accepts an index smaller than the open volume, and prints the two numbers', () => {
    const dir = volumesOf({ 'volume-01.md': `## Pass 1 -- a larger volume\n\n${'x'.repeat(4000)}\n` });
    const result = check(indexFor([['volume-01.md', 1, 'Pass 1', 'Pass 1']]), dir);
    expect(result.errors).toEqual([]);
    // The relation is printed beside the budget, so a reader can see the headroom rather
    // than take it on trust -- and so a run that shrinks a volume shows up here.
    expect(result.summary).toMatch(/index [\d,]+ of open volume [\d,]+/);
  });
});

/**
 * The sections a round closes itself with, and which round they belong to.
 *
 * v3.18 was written by inserting it **above** v3.17's `### Readings`, so v3.17 lost its
 * ledger and v3.18 held two. Concatenation still passed: every byte was present, in
 * order, and the split rule ("a boundary between two entries, never inside one") was
 * satisfied -- the defect was *inside* one entry. Finding 309.
 *
 * Two rules, because the defect has two halves: a round holds one of each closing
 * section, and a round after the ledger began holds its own. The first alone would have
 * caught the double; only the second says anything about the round that lost it.
 */
describe('the closing sections a round owns', () => {
  it('refuses a round holding two `### Readings`, and names the round inserted before it', () => {
    const dir = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| what | this round |',
        '',
        '### Left open',
        '',
        '- nothing `[open: a fixture]`',
        '',
        '## v3.02 — the second round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.02`.',
        '',
        '| what | this round |',
        '',
        '### Unchanged',
        '',
        '### Readings',
        '',
        '| what | this round |',
        '',
        '### Left open',
        '',
        '- nothing `[open: a fixture]`',
        '',
      ].join('\n'),
    });
    const errors = check(indexFor([['volume-01.md', 2, 'v3.01', 'v3.02']]), dir).errors.join('\n');
    expect(errors).toContain('holds 2 `### Readings` sections');
    expect(errors).toContain('finding 309');
  });

  it('refuses a round with no readings when the round before it has some', () => {
    // The half the duplication rule cannot see: v3.02's own section is in the file, and it
    // is in v3.01, which is why the count on v3.01 looked correct.
    const dir = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| what | this round |',
        '',
        '## v3.02 — the second round',
        '',
        'body, and no ledger',
        '',
      ].join('\n'),
    });
    const errors = check(indexFor([['volume-01.md', 2, 'v3.01', 'v3.02']]), dir).errors.join('\n');
    expect(errors).toContain('which closes with `### Readings`, and carries none');
    expect(errors).toContain('finding 309');
  });

  it('accepts the rounds before the ledger began, because the chain needs a first link', () => {
    // Pinning the version it started at would be a literal that rots; the volume already
    // says where, so the rule reads it from the document it is checking.
    const dir = volumesOf({
      'volume-01.md': '## Pass 7 — one\n\nbody\n',
      'volume-02.md': '## v2.06 — two\n\nbody\n',
    });
    const result = check(
      indexFor([['volume-01.md', 1, 'Pass 7', 'Pass 7'], ['volume-02.md', 1, 'v2.06', 'v2.06']]),
      dir,
    );
    expect(result.errors).toEqual([]);
  });

  it('counts a quoted `### Readings` as prose, not as a second section', () => {
    // A round may quote a shape it is describing -- v2.26 quotes four headings that are not
    // headings -- and a fenced quotation counted as a section would make the rule refuse
    // the round that documents it.
    const dir = volumesOf({
      'volume-01.md': [
        '## v3.01 — a round that quotes its own grammar',
        '',
        '```markdown',
        '### Readings',
        '### Readings',
        '```',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| what | this round |',
        COVERAGE,
        '',
      ].join('\n'),
    });
    expect(check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors).toEqual([]);
  });
});

/**
 * Which round a ledger belongs to, as the ledger itself states it.
 *
 * The two rules above count sections, and counting cannot see a swap: two rounds whose
 * ledgers were exchanged each hold exactly one, each well formed. Finding 309 recorded
 * that as the half it left open, and closed it with a sentence -- "checking ownership
 * would mean re-deriving each round's numbers from the tree as it stood in that round".
 * That is one way to ask. The cheaper one is to ask the block, because the block knows:
 * it is a table of numbers some round measured, and the round has a name.
 *
 * What the answer buys is that the claim **travels with the block**. An insertion at the
 * wrong heading now carries the wrong name into the round it landed in, which is the
 * accident finding 309 describes. It does not stop a forger who edits the name as well,
 * and the guard is not pretending otherwise -- the subject is the accident.
 */
/**
 * The reading this repository takes on every run, and the round that owes it.
 *
 * v3.66 added two gate arms and four repairs, listed its tests and its mutations, and carried no
 * coverage row -- so nothing in the log said its own code had lost six branches. Thirty of the
 * log's first fifty-four ledgers are the same shape, which is why the rule is about the round that
 * can still be written rather than about history: a rule over all fifty-four would have been red
 * from the day it existed, and a rule that is always red is a rule every reader skips.
 */
describe('the coverage row the newest round owes', () => {
  /** One round closing with a ledger built from the given rows. */
  function round(label: string, rows: string[]): string {
    return [`## ${label} — a round`, '', '### Readings', '', `> Ledger for \`${label}\`.`, '', ...rows, ''].join('\n');
  }

  it('refuses the newest round when its ledger reports no coverage at all', () => {
    const dir = volumesOf({ 'volume-01.md': round('v3.01', ['| what | this round |']) });

    const errors = check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors.join('\n');

    expect(errors).toContain('carries no `| coverage |` row');
    // The diagnostic says why this row and not some other: it is the one reading taken every run.
    expect(errors).toContain('finding 475');
    expect(errors).toContain('the round that can still be written');
  });

  it('refuses a row that reports one package instead of two', () => {
    // The row has to be *comparable* with the table `pnpm test:coverage` prints, and that table has
    // two packages. A row naming one of them is not a shorter version of the reading; it is a
    // different one, and the reader has no way to tell which.
    const dir = volumesOf({
      'volume-01.md': round('v3.01', ['| coverage | `core` **99.97 / 99.80 / 100 / 99.97** |']),
    });

    const errors = check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors.join('\n');

    expect(errors).toContain('does not report four numbers for `core` and four for `cli`');
    expect(errors).toContain('`core` **99.97 / 99.80 / 100 / 99.97**');
  });

  it('refuses a row whose two groups belong to core and never to cli', () => {
    // Counting groups is not the same as reading the labels. A row that prints core twice
    // carries two four-number groups, and the old count passed it while the package it names
    // twice is the only one a reader can compare; cli is absent from the claim entirely.
    const dir = volumesOf({
      'volume-01.md': round('v3.01', [
        '| coverage | `core` **99.97 / 99.80 / 100 / 99.97**, `core` **100 / 100 / 100 / 100** |',
      ]),
    });

    const errors = check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors.join('\n');

    expect(errors).toContain('does not report four numbers for `core` and four for `cli`');
  });

  it('refuses a row where one package group holds more than four dimensions', () => {
    // `core` followed by eight numbers still matches the four-number shape twice, so a count
    // of groups cannot tell two packages apart from one package that printed too many.
    const dir = volumesOf({
      'volume-01.md': round('v3.01', [
        '| coverage | `core` **99.97 / 99.80 / 100 / 99.97 / 100 / 100 / 100 / 100**, `cli` **100 / 100 / 100 / 100** |',
      ]),
    });

    const errors = check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors.join('\n');

    expect(errors).toContain('does not report four numbers for `core` and four for `cli`');
  });

  it('accepts the bare label spelling the shipped ledger rows use', () => {
    // The fixture above backticks the labels; the log itself spells them as `core **...**` and
    // `cli **...**`. Both must be read as the same claim, or the rule would refuse the log it
    // was written to guard.
    const dir = volumesOf({
      'volume-01.md': round('v3.01', [
        '| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines |',
      ]),
    });
    expect(check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors).toEqual([]);
  });

  it('accepts a row with four dimensions for each package, in either spelling of the label', () => {
    const dir = volumesOf({
      'volume-01.md': round('v3.01', [
        '| what | this round |',
        '| coverage | `core` **99.97 / 99.80 / 100 / 99.97**, `cli` **100 / 100 / 100 / 100** |',
      ]),
    });
    expect(check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors).toEqual([]);
  });

  it('leaves a closed round alone, so the thirty that never carried the row stay records', () => {
    // The asymmetry, asserted rather than described. v3.02 is the newest and owes the row; v3.01 is
    // a closed record and owes nothing -- and if the rule judged it, the log would have been red
    // thirty times over before the rule existed. Rewriting those rounds to satisfy a rule invented
    // afterwards would be editing the log to test the log.
    const dir = volumesOf({
      'volume-01.md': [
        round('v3.01', ['| what | this round |']),
        round('v3.02', [
          '| what | this round |',
          '| coverage | `core` **99.97 / 99.80 / 100 / 99.97**, `cli` **100 / 100 / 100 / 100** |',
        ]),
      ].join('\n'),
    });

    expect(check(indexFor([['volume-01.md', 2, 'v3.01', 'v3.02']]), dir).errors).toEqual([]);
  });
});

/**
 * The number line, and the round that counted it before it existed.
 *
 * `v3.116` through `v3.120` each stated how many `vX.YY` numbers the log holds, and each was one behind:
 * **210**, **211**, **212**, **212 -> 213**, **213 -> 214** against **211**, **212**, **213**, **214**,
 * **215**. Every one of them was the count of the log *as it stood before that round's own heading*,
 * quoted with a range ending at the round before it -- so the row agreed with itself and not with the log
 * it sits in. That is finding 586's shape (a number derived before the change it describes) surviving in
 * the one row whose whole job is to be a count (finding 601).
 *
 * The repair is a rule rather than five corrections: a row that says how many numbers this corpus has
 * must state the number it has. The number comes from `populationsOf`, so it is derived rather than
 * quoted, and two things about the test matter -- the arrow form must pass when its **last** number is
 * the corpus's (that is what a round writes when it has just moved the number), and a closed round's
 * wrong row must stay a record, for the reason thirty rounds stay bare: a rule over history would be red
 * from the day it existed.
 */
describe('the number line the newest round states', () => {
  function round(label: string, rows: string[]): string {
    return [`## ${label} — a round`, '', '### Readings', '', `> Ledger for \`${label}\`.`, '', ...rows, ''].join('\n');
  }

  const three = {
    'volume-01.md': [
      round('v3.01', [COVERAGE]),
      round('v3.02', [COVERAGE]),
      round('v3.03', [COVERAGE]),
    ].join('\n'),
  };
  const threeRows: [string, number, string, string][] = [['volume-01.md', 3, 'v3.01', 'v3.03']];

  it('refuses a row counted before the round that writes it', () => {
    // Three rounds, and the newest states `1 -> 2`: both numbers describe the log as it stood before
    // `v3.03` was written, which is the reading that made the shipped row one behind for five rounds.
    const dir = volumesOf({
      'volume-01.md': [
        round('v3.01', [COVERAGE]),
        round('v3.02', [COVERAGE]),
        round('v3.03', [COVERAGE, '| the number line | **1 -> 2** distinct numbers, dense |']),
      ].join('\n'),
    });

    const errors = check(indexFor(threeRows), dir).errors.join('\n');

    expect(errors).toContain('states its number line as `**1 -> 2** distinct numbers');
    expect(errors).toContain('which does not hold 3');
    expect(errors).toContain('finding 601');
  });

  it('accepts the arrow form when its last number is the corpus it sits in', () => {
    // What a round writes when it has just moved the number: `2 -> 3`. The rule asks whether the row
    // states the count the corpus holds, not which position in the row it occupies.
    const dir = volumesOf({
      'volume-01.md': [
        round('v3.01', [COVERAGE]),
        round('v3.02', [COVERAGE]),
        round('v3.03', [COVERAGE, '| the number line | **2 -> 3** distinct numbers, dense |']),
      ].join('\n'),
    });
    expect(check(indexFor(threeRows), dir).errors).toEqual([]);
  });

  it('does not read the count as the first group of a larger number', () => {
    // `3` is inside `3,150`, and a matcher that stopped at the comma would accept a row whose number is
    // a thousand times the corpus's. The cell is stripped of the separators a ledger writes and matched
    // on both sides of the digits, so the third digit of a larger number is not the number.
    const dir = volumesOf({
      'volume-01.md': [
        round('v3.01', [COVERAGE]),
        round('v3.02', [COVERAGE]),
        round('v3.03', [COVERAGE, '| the number line | **3,150** distinct numbers |']),
      ].join('\n'),
    });
    expect(check(indexFor(threeRows), dir).errors.join('\n')).toContain('which does not hold 3');
  });

  it('leaves a round that says nothing about the number line alone', () => {
    expect(check(indexFor(threeRows), volumesOf(three)).errors).toEqual([]);
  });

  it('cuts a long cell with a mark, so a truncated quote reads as one', () => {
    // The refusal quotes what it found, whole where it fits. A cell longer than the quote is cut
    // with `...` -- the alternative is a diagnostic whose opening backtick is closed by a slice, and
    // an unterminated code span reads as a broken message rather than as a shortened one.
    const long = `| the number line | ${'a'.repeat(200)} |`;
    const dir = volumesOf({
      'volume-01.md': [
        round('v3.01', [COVERAGE]),
        round('v3.02', [COVERAGE]),
        round('v3.03', [COVERAGE, long]),
      ].join('\n'),
    });

    const errors = check(indexFor(threeRows), dir).errors.join('\n');

    expect(errors).toContain(`${'a'.repeat(157)}...`);
    expect(errors).not.toContain('a'.repeat(158));
  });

  it('leaves a closed round\'s row as the record it is', () => {
    // The same asymmetry the coverage row has: only the round that can still be written is judged, so
    // the five shipped rows stay what they said rather than being corrected into agreement.
    const dir = volumesOf({
      'volume-01.md': [
        round('v3.01', [COVERAGE, '| the number line | **0 -> 1** distinct numbers |']),
        round('v3.02', [COVERAGE]),
        round('v3.03', [COVERAGE, '| the number line | **2 -> 3** distinct numbers |']),
      ].join('\n'),
    });
    expect(check(indexFor(threeRows), dir).errors).toEqual([]);
  });
});

describe('the round a ledger says it measured', () => {
  it('accepts a ledger that names the round above it', () => {
    const dir = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| what | this round |',
        COVERAGE,
        '',
      ].join('\n'),
    });
    expect(check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors).toEqual([]);
  });

  it('refuses two ledgers that were exchanged, and names both rounds', () => {
    // The defect the counting rules cannot see, in the smallest form that has it: one
    // line each, swapped, everything else untouched. Both rounds still hold exactly one
    // `### Readings`, both still close themselves once, and the log still concatenates.
    const dir = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.02`.',
        '',
        '| what | this round |',
        '',
        '## v3.02 — the second round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| what | this round |',
        '',
      ].join('\n'),
    });
    const errors = check(indexFor([['volume-01.md', 2, 'v3.01', 'v3.02']]), dir).errors.join('\n');
    expect(errors).toContain('says it measured `v3.02`');
    expect(errors).toContain('says it measured `v3.01`');
    expect(errors).toContain('filed under another');
    expect(errors.match(/finding 309/g)).toHaveLength(2);
  });

  it('refuses a ledger whose first line is the table, and quotes what it found', () => {
    // The shape every ledger had before this rule: the table is right there under the
    // heading, which is why position looked like ownership. The refusal quotes the line
    // so the repair is "write this line", not "something is wrong here".
    const dir = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '| what | this round |',
        '',
      ].join('\n'),
    });
    const errors = check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors.join('\n');
    expect(errors).toContain('first line is `| what | this round |`');
    expect(errors).toContain('a position is not an owner');
  });

  it('accepts the ledger line after a blank line, because a markdown table needs the break', () => {
    // The line sits between the heading and the table, so there are two blank lines where
    // there was one. Reading the *first non-blank* line rather than the next line is what
    // lets the shape be markdown.
    const dir = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| what | this round |',
        COVERAGE,
        '',
      ].join('\n'),
    });
    expect(check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors).toEqual([]);
  });

  it('refuses a ledger under a round that has no label to give', () => {
    // `## Finding 124` and `## Iteration` are rounds outside both numberings. A ledger
    // needs a name, and inventing one here would make the log claim an order it has not
    // got -- the same reason `labelOf` returns null rather than a number.
    const dir = volumesOf({
      'volume-01.md': [
        '## Iteration — F-41 / F-42 / F-43',
        '',
        '### Readings',
        '',
        '> Ledger for `Iteration`.',
        '',
        '| what | this round |',
        '',
      ].join('\n'),
    });
    const errors = check(indexFor([['volume-01.md', 1, 'Iteration', 'Iteration']]), dir).errors.join('\n');
    expect(errors).toContain('no label a reader could cite');
  });

  it('refuses one ledger measured on two trees', () => {
    // A ledger assembled by copying half of another round's ledger is two measurements
    // under one title, and the numbers that disagree will be read as a change.
    const dir = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| `core` test suite | **209 files** (as of `7b5d792`) |',
        '| `cli` test suite | **4 files** (as of `2aed8ce`) |',
        '',
      ].join('\n'),
    });
    const errors = check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), dir).errors.join('\n');
    expect(errors).toContain('measures one ledger against 2 trees');
    expect(errors).toContain('7b5d792, 2aed8ce');
  });

  it('accepts a ledger whose rows all name one tree, and one that names none', () => {
    const one = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| `core` test suite | **209 files** (as of `7b5d792`) |',
        '| `cli` test suite | **4 files** (as of `7b5d792`) |',
        COVERAGE,
        '',
      ].join('\n'),
    });
    expect(check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), one).errors).toEqual([]);

    // A ledger of relative statements names no tree, and that is a shape the log uses:
    // rounds before v3.22 wrote movement rather than an absolute count, because a count
    // retyped in a narrative is a row that goes stale in one round.
    const none = volumesOf({
      'volume-01.md': [
        '## v3.01 — the first round',
        '',
        '### Readings',
        '',
        '> Ledger for `v3.01`.',
        '',
        '| suite | **seven more tests than the round before** |',
        COVERAGE,
        '',
      ].join('\n'),
    });
    expect(check(indexFor([['volume-01.md', 1, 'v3.01', 'v3.01']]), none).errors).toEqual([]);
  });
});


describe('the numbered section headings of the progress log', () => {
  it('uses one separator in every volume, whichever separator that volume inherited (finding 726)', () => {
    // O-086: v3.118 unified the twenty-eight headings that carried a Han numeral into the
    // separator of the volume they stood in, which left volume-17 internally consistent and
    // four volumes differing from each other; later volumes inherited ` · ` while volumes 08–12
    // and part of 10 kept `: `, ` — ` or ` -- `, two of them mixing two forms in one file. The
    // separator is punctuation rather than a record, so the frozen volumes were normalized and
    // this rule now holds the corpus to one form: a numbered section heading is `### Word · ...`.
    const words =
      'One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|Thirteen|Fourteen|Fifteen|Sixteen|Seventeen|Eighteen|Nineteen|Twenty';
    const numbered = new RegExp(`^### (${words})\\s*(?::|—|--|·|\\.)\\s`);
    const dir = join(ROOT, 'docs', 'progress');
    const files = readdirSync(dir).filter((name) => /^volume-\d+\.md$/.test(name)).sort();
    const offenders: string[] = [];
    let population = 0;
    for (const file of files) {
      const lines = readFileSync(join(dir, file), 'utf8').split('\n');
      for (const [index, line] of lines.entries()) {
        const match = numbered.exec(line);
        if (match === null) continue;
        population += 1;
        if (!line.startsWith(`### ${match[1]} · `)) {
          offenders.push(`${file}:${String(index + 1)}: ${line}`);
        }
      }
    }
    expect(population, 'numbered section headings across the volumes').toBeGreaterThan(300);
    expect(offenders).toEqual([]);
  });
});
