import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CLI_VERSION } from '../src/cli/args.js';

/**
 * The npm release surface: manifests, tarball contents and the trusted-publishing
 * workflow.
 *
 * ## Why these are assertions rather than a checklist
 *
 * The publish path has no local green run until the first release: a manifest
 * missing `repository.url` publishes a green build, signs provenance and is then
 * rejected by the registry (E422) after the token exchange succeeded; a scoped
 * package without `publishConfig.access` defaults to restricted; and an `npm pack`
 * of the CLI workspace package ships `"workspace:*"` literally, which installs on
 * no machine. Each defect is invisible to the unit suite and visible only at the
 * registry, which is the wrong place to find out.
 *
 * So the fields the registry validates, the files a tarball must carry, and the
 * order and authentication of the publish workflow are held here against the
 * files that publish them. The workflow test reads the shipped YAML rather than a
 * copy: a second copy would agree with itself while the real workflow drifted.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..');
const REPO = 'AgentiX-E/rca-bench-factory';

interface Manifest {
  name: string;
  version: string;
  description: string;
  license: string;
  homepage: string;
  bugs: { url: string };
  repository: { type: string; url: string; directory: string };
  keywords: string[];
  engines: { node: string };
  type: string;
  main: string;
  types: string;
  exports: Record<string, Record<string, string>>;
  files: string[];
  publishConfig: { access: string };
  scripts: Record<string, string>;
  dependencies?: Record<string, string>;
  bin?: Record<string, string>;
  private?: boolean;
}

function readJson<T>(relative: string): T {
  return JSON.parse(readFileSync(join(ROOT, relative), 'utf8')) as T;
}

const root = readJson<Manifest>('package.json');
const core = readJson<Manifest>('packages/core/package.json');
const cli = readJson<Manifest>('packages/cli/package.json');

/** Map a built path (`dist/...js`, `.d.ts`) back to the source file TypeScript compiles. */
function sourceOf(built: string): string {
  const relative = built.replace(/^\.\//, '').replace(/^dist\//, '');
  if (relative.endsWith('.d.ts')) return `src/${relative.slice(0, -'.d.ts'.length)}.ts`;
  if (relative.endsWith('.js')) return `src/${relative.slice(0, -'.js'.length)}.ts`;
  return `src/${relative}`;
}

describe('npm manifests', () => {
  it('both publishable packages carry the metadata npm provenance validates', () => {
    for (const [dir, manifest] of [
      ['packages/core', core],
      ['packages/cli', cli],
    ] as const) {
      expect(manifest.name.startsWith('@agentix-e/rca-bench-factory-'), `${dir} name`).toBe(true);
      expect(manifest.version, `${dir} version`).toMatch(/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/);
      expect(manifest.description.length, `${dir} description`).toBeGreaterThan(10);
      expect(manifest.license, `${dir} license`).toBe('Apache-2.0');
      expect(manifest.homepage, `${dir} homepage`).toBe('https://agentix-e.github.io/rca-bench-factory/');
      expect(manifest.bugs.url, `${dir} bugs`).toBe(`https://github.com/${REPO}/issues`);
      expect(manifest.repository, `${dir} repository`).toEqual({
        type: 'git',
        url: `git+https://github.com/${REPO}.git`,
        directory: dir,
      });
      expect(manifest.keywords.length, `${dir} keywords`).toBeGreaterThan(0);
      expect(manifest.engines.node, `${dir} engines`).toBe('>=20');
      expect(manifest.type, `${dir} type`).toBe('module');
      expect(manifest.publishConfig.access, `${dir} publishConfig`).toBe('public');
      expect(manifest.private, `${dir} private`).toBeUndefined();
    }
    expect(root.private, 'the monorepo root must stay unpublished').toBe(true);
    expect(root.engines.node, 'the root engine range matches the packages').toBe('>=20');
  });

  it('every packaged file exists, the licence copies cannot drift, and entry points compile', () => {
    const rootLicense = readFileSync(join(ROOT, 'LICENSE'));
    for (const [dir, manifest] of [
      ['packages/core', core],
      ['packages/cli', cli],
    ] as const) {
      for (const file of manifest.files) {
        expect(existsSync(join(ROOT, dir, file)), `${dir}/${file} listed in files`).toBe(true);
      }
      expect(manifest.files, `${dir} files`).toEqual(['dist', 'README.md', 'LICENSE']);
      expect(readFileSync(join(ROOT, dir, 'LICENSE')).equals(rootLicense), `${dir} LICENSE`).toBe(true);
      expect(readFileSync(join(ROOT, dir, 'README.md'), 'utf8').trim().length, `${dir} README`).toBeGreaterThan(100);

      expect(manifest.main.startsWith('./dist/'), `${dir} main`).toBe(true);
      expect(manifest.types.startsWith('./dist/'), `${dir} types`).toBe(true);
      expect(existsSync(join(ROOT, dir, sourceOf(manifest.main))), `${dir} main source`).toBe(true);
      expect(existsSync(join(ROOT, dir, sourceOf(manifest.types))), `${dir} types source`).toBe(true);

      const rootExport = manifest.exports['.'];
      expect(rootExport, `${dir} exports root`).toBeDefined();
      expect(Object.keys(rootExport ?? {}), `${dir} exports conditions`).toEqual(['types', 'import']);
      for (const built of Object.values(rootExport ?? {})) {
        expect(existsSync(join(ROOT, dir, sourceOf(built))), `${dir} ${built} source`).toBe(true);
      }
    }
    expect(readFileSync(join(ROOT, 'packages/cli/src/main.ts'), 'utf8').startsWith('#!/usr/bin/env node\n')).toBe(true);
    expect(cli.bin?.['rca-bench'], 'cli bin name').toBe('./dist/main.js');
    expect(existsSync(join(ROOT, 'packages/cli', sourceOf(cli.bin?.['rca-bench'] ?? ''))), 'bin source').toBe(true);
  });

  it('packing builds through the canonical workspace build, not a second order', () => {
    for (const [dir, manifest] of [
      ['packages/core', core],
      ['packages/cli', cli],
    ] as const) {
      // `prepack` fires on `pnpm pack` and `npm publish`; a tarball packed from a
      // cold tree would otherwise omit `dist/`, and one packed after a partial
      // edit would ship bytes that were never compiled. The root `build` script
      // owns the core-before-cli order; the hook calls it rather than repeating it.
      expect(manifest.scripts['prepack'], `${dir} prepack`).toBe('pnpm -w run build');
    }
    expect(root.scripts['build']).toContain('@agentix-e/rca-bench-factory-core build');
    expect(root.scripts['build']).toContain('@agentix-e/rca-bench-factory-cli build');
  });

  it('the CLI prints the same version the packages publish', () => {
    // Four places state one version: the root manifest, the two package manifests
    // and `CLI_VERSION` in the argument parser. A bump that misses the parser makes
    // `rca-bench version` disagree with the installed package; a bump that misses a
    // manifest publishes two packages at different versions while the CLI depends
    // on one of them.
    expect(CLI_VERSION).toBe(core.version);
    expect(core.version).toBe(cli.version);
    expect(cli.version).toBe(root.version);
  });

  it('the CLI keeps the workspace protocol that only pnpm pack rewrites', () => {
    // `workspace:*` is how pnpm links the sibling package in this monorepo. `npm
    // pack`/`npm publish` copy it verbatim into the tarball manifest, where no
    // consumer's npm can resolve it, while `pnpm pack` rewrites it to the exact
    // version. The release workflow therefore packs with pnpm and publishes the
    // resulting tarballs with npm; this assertion keeps the manifests in the shape
    // that pipeline expects, and the workflow test below keeps the pipeline honest.
    expect(cli.dependencies?.['@agentix-e/rca-bench-factory-core']).toBe('workspace:*');
    expect(Object.keys(cli.dependencies ?? {})).toEqual(['@agentix-e/rca-bench-factory-core']);
  });

  it('every bare import in the sources is a declared runtime dependency', () => {
    // The defect this test exists for was measured, not imagined: `packages/core`
    // imports `zod` in seven modules, but the dependency lived only in the
    // workspace root's manifest. The monorepo resolved it through hoisting, the
    // suite was green, and a real `npm install` of the packed tarball in an empty
    // directory failed with `ERR_MODULE_NOT_FOUND: Cannot find package 'zod'` the
    // first time anything from the package loaded. A workspace can hide an
    // undeclared dependency; a consumer cannot.
    const importPattern = /(?:from|import)\s+['"]([^'"]+)['"]/g;
    const collect = (dir: string): string[] => {
      const found = new Set<string>();
      const walk = (current: string): void => {
        for (const entry of readdirSync(current).sort()) {
          const full = join(current, entry);
          if (statSync(full).isDirectory()) {
            walk(full);
            continue;
          }
          if (!entry.endsWith('.ts')) continue;
          const code = readFileSync(full, 'utf8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/^\s*\/\/.*$/gm, '');
          for (const match of code.matchAll(importPattern)) {
            const specifier = match[1];
            if (specifier === undefined || specifier.startsWith('.') || specifier.startsWith('node:')) continue;
            if (specifier.includes('${')) continue;
            const parts = specifier.split('/');
            found.add(specifier.startsWith('@') && parts.length > 1 ? `${parts[0]}/${parts[1]}` : (parts[0] ?? specifier));
          }
        }
      };
      walk(dir);
      return [...found].sort();
    };

    for (const [dir, manifest, expected] of [
      ['packages/core', core, ['zod']],
      ['packages/cli', cli, ['@agentix-e/rca-bench-factory-core']],
    ] as const) {
      const imported = collect(join(ROOT, dir, 'src'));
      expect(imported, `${dir} bare imports`).toEqual(expected);
      expect(Object.keys(manifest.dependencies ?? {}).sort(), `${dir} declared dependencies`).toEqual(imported);
    }
    // The exact version pins the zod schema runtime the tests were written against.
    expect(core.dependencies?.['zod']).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe('the publish workflow', () => {
  const workflow = readFileSync(join(ROOT, '.github/workflows/release.yml'), 'utf8');
  const lines = workflow.split('\n').map((line) => line.trim());

  it('runs on published releases and manually, on GitHub-hosted runners only', () => {
    expect(workflow).toMatch(/^on:\n  release:\n    types: \[published\]\n  workflow_dispatch:$/m);
    expect(workflow).toMatch(/^name: Release$/m);
    // npm trusted publishing supports GitHub-hosted runners only.
    expect(lines.filter((line) => line === 'runs-on: ubuntu-latest')).toHaveLength(2);
    expect(workflow).not.toMatch(/runs-on:\s*self-hosted/);
  });

  it('grants OIDC only to the publish job and never references a static token', () => {
    const jobsAt = workflow.indexOf('\njobs:\n');
    expect(jobsAt, 'workflow has a jobs block').toBeGreaterThan(-1);
    const jobs = workflow.slice(jobsAt + 1);
    const [verifyPart, publishPart] = jobs.split(/^  publish:$/m);
    expect(verifyPart, 'verify job').toBeDefined();
    expect(publishPart, 'publish job').toBeDefined();
    // The verify job runs the suite; a dependency or test that executes there must
    // not be able to request the publishing credential.
    expect(verifyPart).not.toContain('id-token: write');
    expect(publishPart).toContain('id-token: write');
    expect(publishPart).toContain('contents: read');
    expect(workflow).not.toMatch(/NPM_TOKEN|NODE_AUTH_TOKEN|_authToken|secrets\./);
  });

  it('verifies the tree before packing and hands checksummed tarballs to release', () => {
    const verifyAt = workflow.indexOf('  verify:');
    const publishAt = workflow.indexOf('  publish:');
    expect(verifyAt).toBeGreaterThan(-1);
    expect(publishAt).toBeGreaterThan(verifyAt);

    const verify = workflow.slice(verifyAt, publishAt);
    for (const step of ['pnpm build', 'pnpm typecheck', 'pnpm lint', 'pnpm test']) {
      expect(verify, `verify job runs ${step}`).toContain(step);
    }
    expect(verify).toContain('fetch-depth: 0');
    expect(verify).toContain('node-version: 22');

    const publish = workflow.slice(publishAt);
    // Node 24 ships npm >= 11.5.1, the first CLI that supports trusted publishing.
    expect(publish).toContain('node-version: 24');
    expect(publish).toContain('registry-url: \'https://registry.npmjs.org\'');
    expect(publish).toContain('uses: actions/download-artifact@v4');
    expect(verify).toContain('uses: actions/upload-artifact@v4');
    expect(verify).toContain('sha256sum ./*.tgz > SHA256SUMS.txt');
    expect(publish).toContain('sha256sum -c SHA256SUMS.txt');
  });

  it('packs with pnpm and publishes those tarballs through npm publish', () => {
    const corePack = workflow.indexOf('pnpm --filter @agentix-e/rca-bench-factory-core pack');
    const cliPack = workflow.indexOf('pnpm --filter @agentix-e/rca-bench-factory-cli pack');
    const corePublish = workflow.indexOf('npm publish "./tarballs/agentix-e-rca-bench-factory-core-');
    const cliPublish = workflow.indexOf('npm publish "./tarballs/agentix-e-rca-bench-factory-cli-');
    expect(corePack).toBeGreaterThan(-1);
    expect(cliPack).toBeGreaterThan(corePack);
    expect(corePublish).toBeGreaterThan(-1);
    expect(cliPublish).toBeGreaterThan(corePublish);
    // The core package must be published before the CLI that depends on it.
    expect(corePublish).toBeLessThan(cliPublish);
    expect(workflow.match(/--access public/g)?.length).toBe(2);
    expect(workflow).not.toMatch(/\bnpm pack\b/);
  });

  it('the release guide names the same workflow and repository the package settings require', () => {
    const guide = readFileSync(join(ROOT, 'docs/release.md'), 'utf8');
    expect(guide).toContain('`release.yml`');
    expect(guide).toContain('`AgentiX-E`');
    expect(guide).toContain('`rca-bench-factory`');
    expect(guide).toContain('npm publish');
    expect(guide).toContain('@agentix-e/rca-bench-factory-core');
    expect(guide).toContain('@agentix-e/rca-bench-factory-cli');
    // The README points at the guide so a maintainer does not have to find it.
    expect(readFileSync(join(ROOT, 'README.md'), 'utf8')).toContain('docs/release.md');
  });
});
