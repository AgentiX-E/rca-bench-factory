import { describe, expect, it } from 'vitest';
import { trimEdges, trimEndChars, trimStartChars } from '../src/util/trim.js';

describe('trimEdges', () => {
  it('removes every matching character from both edges and keeps the middle', () => {
    expect(trimEdges('--a-b--', '-')).toBe('a-b');
    expect(trimEdges('__fault_type__', '-_')).toBe('fault_type');
  });

  it('returns the value unchanged when neither edge matches', () => {
    expect(trimEdges('plain', '-')).toBe('plain');
  });

  it('returns an empty string when every character matches', () => {
    expect(trimEdges('-----', '-')).toBe('');
    expect(trimEdges('', '-')).toBe('');
  });
});

describe('trimEndChars', () => {
  it('removes only trailing characters', () => {
    expect(trimEndChars('http://host///', '/')).toBe('http://host');
    expect(trimEndChars('name\0\0', '\u0000')).toBe('name');
  });

  it('keeps leading characters and a value with no match', () => {
    expect(trimEndChars('///path', '/')).toBe('///path');
    expect(trimEndChars('name', '\u0000')).toBe('name');
  });

  it('returns an empty string when every character matches', () => {
    expect(trimEndChars('///', '/')).toBe('');
    expect(trimEndChars('', '/')).toBe('');
  });
});

describe('trimStartChars', () => {
  it('removes only leading characters', () => {
    expect(trimStartChars('///index', '/')).toBe('index');
  });

  it('keeps trailing characters and a value with no match', () => {
    expect(trimStartChars('index///', '/')).toBe('index///');
    expect(trimStartChars('index', '/')).toBe('index');
  });

  it('returns an empty string when every character matches', () => {
    expect(trimStartChars('///', '/')).toBe('');
    expect(trimStartChars('', '/')).toBe('');
  });
});
