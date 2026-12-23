import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/**
 * The site's route table is a plain object, so a hash such as `#/constructor`
 * or `#/__proto__` names an inherited member rather than a renderer. Looking
 * the route up without an own-property check calls that member: `__proto__`
 * is an object and calling it throws, `constructor` runs `Object` and renders
 * nothing. Both leave a visitor on a blank view instead of falling back to the
 * overview. This test runs the shipped `app.js` against a small stand-in DOM
 * and drives the captured `hashchange` handler.
 */

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'site', 'assets', 'app.js');

interface FakeNode {
  children: unknown[];
  textContent: string;
  innerHTML: string;
  className: string;
  style: Record<string, unknown>;
  classList: { toggle: () => void };
  appendChild: (child: unknown) => unknown;
  addEventListener: () => void;
  setAttribute: () => void;
  getAttribute: () => string;
  querySelectorAll: () => unknown[];
}

function fakeNode(): FakeNode {
  const node: FakeNode = {
    children: [],
    textContent: '',
    innerHTML: '',
    className: '',
    style: {},
    classList: { toggle: () => undefined },
    appendChild(child: unknown) {
      node.children.push(child);
      return child;
    },
    addEventListener: () => undefined,
    setAttribute: () => undefined,
    getAttribute: () => '',
    querySelectorAll: () => [],
  };
  return node;
}

function loadSite(): { go: (hash: string) => void; view: FakeNode } {
  const view = fakeNode();
  const location = { hash: '#/overview' };
  let handler: ((event: unknown) => void) | undefined;
  const document = {
    getElementById: (id: string) => (id === 'view' ? view : fakeNode()),
    createElement: () => fakeNode(),
    createTextNode: (text: string) => ({ textContent: text }),
    querySelectorAll: () => [],
    addEventListener: () => undefined,
    documentElement: fakeNode(),
  };
  const sandbox: Record<string, unknown> = {
    RBF_DATA: { formats: [{ id: 'openrca-1.0' }], targets: [] },
    location,
    document,
    history: {},
    navigator: {},
    console,
    scrollTo: () => undefined,
    addEventListener: (name: string, fn: (event: unknown) => void) => {
      if (name === 'hashchange') handler = fn;
    },
  };
  sandbox.window = sandbox;
  runInNewContext(readFileSync(APP, 'utf8'), sandbox);
  if (handler === undefined) throw new Error('app.js registered no hashchange handler');
  const fire = handler;
  return {
    go: (hash: string) => {
      location.hash = hash;
      fire({});
    },
    view,
  };
}

describe('site/assets/app.js route dispatch', () => {
  it.each(['#/__proto__', '#/constructor', '#/toString', '#/unknown'])(
    'falls back to the overview for %s',
    (hash) => {
      const { go, view } = loadSite();
      go(hash);
      // renderOverview appends the hero section to #view; a call through an
      // inherited member either throws or renders nothing.
      expect(view.children.length).toBeGreaterThan(0);
    },
  );

  it('renders a known route without inventing one', () => {
    const { go, view } = loadSite();
    go('#/faq');
    expect(view.children.length).toBeGreaterThan(0);
  });
});
