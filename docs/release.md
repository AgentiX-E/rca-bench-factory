# Releasing to npm

The workspace publishes two packages to the public npm registry:

| Package | Contents | Entry |
| --- | --- | --- |
| [`@agentix-e/rca-bench-factory-core`](../packages/core/README.md) | IR, transform engine, gates, exporters and scorers | `dist/index.js` |
| [`@agentix-e/rca-bench-factory-cli`](../packages/cli/README.md) | the `rca-bench` command-line interface | `dist/main.js` (`bin: rca-bench`) |

The root `rca-bench-factory` package is `private: true` and is never published.

## Trusted publishing (OIDC)

Releases use npm trusted publishing: GitHub Actions mints a short-lived OIDC token
for the workflow run, npm exchanges it for a publish token, and provenance is
attached automatically. No `NPM_TOKEN` secret exists in this repository, and the
published tarballs must not be produced by a path that needs one.

The initial `0.0.0` releases of both names on npm are placeholders published only
so a trusted publisher can be configured; npm requires the package to exist before
its settings page accepts a trusted publisher. They contain no code. The first
real release (`1.0.0`) replaces `latest`; a consumer must install `1.0.0` or later.

### Package settings on npmjs.com

Configure a GitHub Actions trusted publisher for **each** package at:

- `https://www.npmjs.com/package/@agentix-e/rca-bench-factory-core/access`
- `https://www.npmjs.com/package/@agentix-e/rca-bench-factory-cli/access`

| Field | Value |
| --- | --- |
| Organization or user | `AgentiX-E` |
| Repository | `rca-bench-factory` |
| Workflow filename | `release.yml` |
| Environment name | *(leave empty)* |
| Allowed actions | allow direct **`npm publish`** (not staged publishing only) |

The workflow filename is the bare file name (no `.github/workflows/` prefix). A
trusted publisher that does not allow `npm publish` authenticates successfully and
then refuses the upload with an OIDC permission error. npm expires a trusted
publisher that has not completed a first publish within two days, so trigger the
first release soon after saving the setting.

After the first OIDC publish succeeds, restrict token publishing on the same
settings page ("Require two-factor authentication and disallow tokens") and revoke
any bootstrap token used for the placeholder step.

## Release workflow

`.github/workflows/release.yml` has two jobs, and the split is deliberate:

1. **`verify`** runs without an OIDC token. On a release tag it requires the tag
   to equal `v<version>` from `packages/core/package.json`. It installs with
   `pnpm install --frozen-lockfile`, then runs `pnpm build`, `pnpm typecheck`,
   `pnpm lint` and `pnpm test`. It then packs both packages with `pnpm pack`
   (which rewrites the CLI's `"workspace:*"` dependency to the exact core version)
   and records `SHA256SUMS.txt` before uploading the tarballs as the `npm-tarballs`
   artifact.
2. **`publish`** requests `id-token: write`, downloads that artifact, verifies the
   checksums, and runs `npm publish` on the two tarballs — core first, then CLI —
   on Node 24, whose npm CLI is at least 11.5.1 (the first version with trusted
   publishing). The path carries a leading `./` (`npm publish "./tarballs/...tgz"`):
   a slash-separated spec without it is read by npm as a GitHub `owner/repo`
   shorthand instead of a file. The job never runs the test suite, install scripts
   or a build, so code executed during verification cannot request the publishing
   credential.

The workflow runs on `release: published` and on manual `workflow_dispatch`. For a
tag-triggered release the tag must be `v` followed by the package version, for
example `v1.0.0`. A manual dispatch publishes the version currently on the
selected branch; dispatch it from `master`.

The manual path exists because the first publish after configuring OIDC follows
the placeholder bootstrap; subsequent releases can use GitHub Releases.

## Version policy

The version is intentionally one number in four places, held equal by
`packages/core/test/publish-readiness.test.ts`:

- `package.json` (`version`)
- `packages/core/package.json` (`version`)
- `packages/cli/package.json` (`version`)
- `CLI_VERSION` in `packages/core/src/cli/args.ts` (what `rca-bench version` prints)

A release bumps all four together, commits the bump, and tags that commit
`v<version>`. Publishing one package without the other would leave the CLI's
pinned core dependency pointing at a version that does not exist.

## Local preflight

From the repository root:

```bash
pnpm build
mkdir -p /tmp/npm-pack-check
pnpm --filter @agentix-e/rca-bench-factory-core pack --pack-destination /tmp/npm-pack-check
pnpm --filter @agentix-e/rca-bench-factory-cli pack --pack-destination /tmp/npm-pack-check
tar -xOf /tmp/npm-pack-check/agentix-e-rca-bench-factory-cli-1.0.0.tgz package/package.json
```

Check that the extracted manifest carries the resolved dependency
(`"@agentix-e/rca-bench-factory-core": "1.0.0"`, not `workspace:*`), the `dist/`, `README.md`
and `LICENSE` files, and the repository metadata npm provenance validates. Packing
runs the package's `prepack` hook (`pnpm -w run build`), so a cold tree produces a
complete tarball.

## Manifest invariants

`packages/core/test/publish-readiness.test.ts` holds the publishable manifests to
what npm and provenance require:

- `repository`, `homepage`, `bugs`, `engines`, `license` and `publishConfig.access`
  are present on both packages; the repository URL matches the GitHub repository
  npm compares against the OIDC claim, otherwise the registry rejects the signed
  provenance bundle with HTTP 422 after authentication succeeds.
- `files` lists `dist`, `README.md` and `LICENSE`; both packages carry the
  Apache-2.0 text and a README.
- every `main`, `types`, `exports` and `bin` target maps to a real `src/` entry.
- both packages declare `"prepack": "pnpm -w run build"`.
