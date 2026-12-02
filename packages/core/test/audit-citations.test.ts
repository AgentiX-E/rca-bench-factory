import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  absentNumbers,
  citationsIn,
  dangling,
  headingsOf,
} from '../../../scripts/audit-citations.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/**
 * The gate this file drives, declared as well as spawns.
 *
 * The inventory cross-checks the two accounts: a test that spawns a script must also name
 * it here, so the site's proof cannot rest on a path that drifts.
 */
export const DRIVES = ['scripts/check-citations.mjs'];

const file = (label: string, text: string) => ({ label, text });

describe('a citation of a finding resolves to a heading, or it does not', () => {
  it('reads the heading forms the log uses, and only those', () => {
    const numbers = headingsOf([
      file('a', '## Finding 1 — first\n\n## Finding 2 -- second\n\n### Finding 3\n\n## Findings 4\n'),
    ]);
    // `### Finding 3` is a subsection and `## Findings 4` is a different word; neither
    // names a finding, and a scan that accepted them would resolve citations to nothing.
    expect([...numbers].sort()).toEqual([1, 2]);
  });

  it('reads a citation in every spelling the prose uses', () => {
    const found = citationsIn(
      file('a', ['finding 46 is cited here.', 'Finding 39 too.', 'and findings 1–42 as a range.'].join('\n')),
    );
    expect(found.map((one) => one.number)).toEqual([46, 39, 1]);
    // The line number is carried because a repair edits one sentence, and "somewhere in
    // 1.6 MB" is not a place.
    expect(found.map((one) => one.where)).toEqual(['a:1', 'a:2', 'a:3']);
  });

  it('keeps the sentence, not the paragraph, as the context', () => {
    // The audit log's paragraphs run to fifteen lines; a context field that long would be
    // pasted into a diagnostic nobody reads.
    const found = citationsIn(file('a', 'One thing happened. Then closed by finding 170. And more.'));
    expect(found[0]?.sentence).toBe('Then closed by finding 170');
  });

  it('trims every sentence separator, not just the two-character ones', () => {
    // `sentenceAt` cuts at the last of '. ', '; ' and ' -- ', but a four-character
    // separator advanced the cursor by only one, leaving a '-- ' prefix on the context.
    // The diagnostic then quoted a sentence that began with the mark that ended the last
    // one -- a reader chasing the citation sees prose the line never had.
    for (const separator of ['. ', '; ', ' -- ']) {
      const found = citationsIn(file('a', `A lead-in${separator}finding 170 names the guard. A tail.`));
      expect(found[0]?.sentence, JSON.stringify(separator)).toBe('finding 170 names the guard');
    }
  });

  it('closes a context at a trailing em-dash, the same mark that opens one', () => {
    // A sentence boundary is one fact with two ends. v3.171 taught the start cursor
    // three separators, but the end cursor still used only /[.;]\s/: a citation followed
    // by ` -- ` kept the clause after it, so the diagnostic quoted a span the module
    // itself treats as a different sentence. Two citations on one line made the first
    // one's context absorb the second one's claim.
    const single = citationsIn(file('a', 'finding 170 names the guard -- a trailing clause. A tail.'));
    expect(single[0]?.sentence).toBe('finding 170 names the guard');
    const pair = citationsIn(
      file('a', 'finding 170 names the guard -- finding 171 names the other. A tail.'),
    );
    expect(pair.map((one) => one.sentence)).toEqual([
      'finding 170 names the guard',
      'finding 171 names the other',
    ]);
  });

  it('refuses a citation that names no heading, and says where it is', () => {
    const headings = headingsOf([file('a', '## Finding 1 — one\n## Finding 3 — three\n')]);
    const citations = citationsIn(file('b', 'see finding 2 and finding 3\n'));
    const result = dangling(citations, headings);
    expect(result.dangling.map((one) => one.number)).toEqual([2]);
    expect(result.dangling[0]?.where).toBe('b:1');
    expect(result.numbers).toEqual([2]);
  });

  it('counts one bad number once and its citations separately', () => {
    // Two different questions: the numbers are what a summary prints, the citations are
    // what a repair edits. One bad number cited three times is one number and three
    // places.
    const headings = headingsOf([file('a', '## Finding 1 — one\n')]);
    const citations = citationsIn(file('b', 'finding 9\nfinding 9\nfinding 9\n'));
    const result = dangling(citations, headings);
    expect(result.dangling).toHaveLength(3);
    expect(result.numbers).toEqual([9]);
  });

  it('prints the holes in the sequence, including ones nothing cites', () => {
    // 132 is a hole no sentence mentions; 118 and 133 are holes that were cited until this
    // round repaired them. A hole with no citation is invisible, so it is printed; a hole
    // with a citation is refused, by `dangling`.
    expect(absentNumbers(new Set([1, 2, 4, 5]))).toEqual([3]);
    expect(absentNumbers(new Set())).toEqual([]);
    const shipped = headingsOf([file('a', '## Finding 5 — five\n')]);
    expect(absentNumbers(shipped)).toEqual([1, 2, 3, 4]);
  });

  it('is silent on the shipped corpus, which is the only claim worth making about it', () => {
    // A measurement of the real thing: 977 citations, 201 numbers, none dangling. The
    // number of citations is not asserted -- every round adds prose -- but the verdict and
    // the shape of the line are, because a scan that matched nothing would print zero
    // citations and read as a clean run.
    const result = spawnSync(process.execPath, [resolve(ROOT, 'scripts', 'check-citations.mjs')], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    expect(`${result.stdout}${result.stderr}`).not.toContain('FAILED');
    expect(result.status).toBe(0);
    const summary = /check-citations: OK \((\d+) citation\(s\) of (\d+) number\(s\) across (\d+) file\(s\)/;
    const match = summary.exec(result.stdout);
    expect(match, `the summary changed shape: ${result.stdout}`).not.toBeNull();
    const [, citations, numbers, files] = (match ?? []).map(Number);
    expect(citations).toBeGreaterThan(500);
    expect(numbers).toBeGreaterThan(150);
    expect(files).toBeGreaterThanOrEqual(11);
    // The three holes are named, so a reader of the verdict knows the sequence is not
    // dense and which numbers are missing.
    expect(result.stdout).toContain('118');
    expect(result.stdout).toContain('133');
  });

  it('refuses a corpus whose citation names no heading, and says so in the exit code', () => {
    // `check-citations.mjs:86` is the refusal itself. The case above runs the gate on the
    // shipped corpus, which passes by construction, so the line was never entered: setting
    // its `process.exit(1)` to `process.exit(0)` left this whole file green, and a citation
    // guard that reports its failure and exits 0 is a guard nobody is holding.
    //
    // The tree is built rather than borrowed because the gate resolves its corpus from
    // `dirname(script)/..`; copying the gate and its sibling into a temporary root makes it
    // read the fixture's documents without a flag existing for the purpose. Two documents
    // are enough to make the question whole: a heading, and a citation that names a number
    // the heading set does not contain.
    const dir = mkdtempSync(join(tmpdir(), 'citations-'));
    try {
      mkdirSync(join(dir, 'scripts'), { recursive: true });
      mkdirSync(join(dir, 'docs'), { recursive: true });
      for (const name of ['check-citations.mjs', 'audit-citations.mjs']) {
        writeFileSync(join(dir, 'scripts', name), readFileSync(resolve(ROOT, 'scripts', name), 'utf8'));
      }
      writeFileSync(join(dir, 'docs', 'audit.md'), '## Finding 1 — one\n\nclosed by finding 7\n');
      const result = spawnSync(process.execPath, [join(dir, 'scripts', 'check-citations.mjs')], {
        cwd: dir,
        encoding: 'utf8',
      });
      expect(result.status, `the gate reported ${result.status}: ${result.stdout}${result.stderr}`).toBe(1);
      expect(result.stderr).toContain('cites finding 7, which has no heading');
      expect(result.stderr).toContain('check-citations: FAILED');
      // The verdict is the pair, so the sum of citations still has to be printed: a refusal
      // that reported zero citations would be refusing a corpus it never read.
      expect(result.stderr).toContain('1 citation(s) of 1 number(s)');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
