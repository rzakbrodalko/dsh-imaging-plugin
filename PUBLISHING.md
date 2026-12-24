# Publishing

A checklist for publishing `dsh-imaging-plugin` to npm and GitHub. The npm package and the GitHub release must describe the same commit and version.

## 1. Prepare the release

- Update `version` in `package.json`.
- Add a dated `## [X.Y.Z] - YYYY-MM-DD` section to `CHANGELOG.md`; it is the single source of truth for the release notes.
- Update the version in the npm installation examples in `README.md` and `README.zh.md`.
- Keep the provider list, key references, compatibility range, and limitations in both READMEs current.
- Run:

```bash
npm test
npm run check
npm pack --dry-run
```

`prepack` runs the tests automatically. The package file list must contain only runtime files, docs, metadata, the icon, and the locale files. It must not contain tests, `node_modules`, credentials, local images, or tarballs.

- Commit the release preparation and push `main`.

The version in `package.json`, this commit, the npm package, and the GitHub tag must all match.

## 2. Publish to npm

Authenticate with an npm account that can publish the public package; never commit a token.

```bash
npm whoami
npm publish
```

For a release candidate or other prerelease (a version such as `1.0.0-rc.1`), publish to the `next` dist-tag so `latest` stays on the stable release:

```bash
npm publish --tag next
```

Never use plain `npm publish` for a prerelease — its default tag is `latest`. Check the result of either publication using:

```bash
npm view dsh-imaging-plugin dist-tags --json
```

`publishConfig.access` is already `public`. If npm asks for two-factor authentication, complete that step in the terminal or the browser opened by npm. Do not use automation that bypasses 2FA.

Verify that npm recorded the release commit:

```bash
npm view dsh-imaging-plugin@X.Y.Z version dist-tags gitHead
git rev-parse HEAD
```

The `gitHead` value should match the release commit. If the package name is unavailable, do not silently switch names; update `package.json`, `cordis.patch.yml`, exports, documentation, and this guide together.

## 3. Tag the release commit

Use an annotated tag on the same commit that npm published:

```bash
git switch main
git pull --ff-only
git tag -a vX.Y.Z -m "dsh-imaging-plugin X.Y.Z"
git push origin vX.Y.Z
git rev-parse "vX.Y.Z^{commit}"
```

The tag commit must equal npm's `gitHead`.

## 4. Publish the GitHub release notes

Start from the exact `## [X.Y.Z]` section in `CHANGELOG.md` and expand it with verification, install, compatibility, and links. Do not create a parallel `docs/releases/` directory or commit another copy of the notes.

Store the working copy outside the repository, for example:

```text
C:\Users\rzakb\Workspace\dsh\.scratch\release-notes-vX.Y.Z.md
```

Suggested structure:

````md
<!-- GitHub Release title: Short release title — X.Y.Z -->

# dsh-imaging-plugin X.Y.Z

One short paragraph explaining why this release matters.

## Added
## Changed
## Fixed

## Verification

- Which tests and checks ran.

## Install

```text
dsh-imaging-plugin@X.Y.Z
```

## Compatibility

- DSH version range, Node.js requirement, Web UI requirement, and upgrade caveats.

## Links

- Repository: https://github.com/rzakbrodalko/dsh-imaging-plugin
- Release: https://github.com/rzakbrodalko/dsh-imaging-plugin/releases/tag/vX.Y.Z
- Changelog: https://github.com/rzakbrodalko/dsh-imaging-plugin/blob/main/CHANGELOG.md
- README: https://github.com/rzakbrodalko/dsh-imaging-plugin/blob/main/README.md
- README (Chinese): https://github.com/rzakbrodalko/dsh-imaging-plugin/blob/main/README.zh.md
- npm: https://www.npmjs.com/package/dsh-imaging-plugin
````

The first-line comment records the suggested title; it is not part of the visible release body.

For a stable release, with the GitHub CLI authenticated:

```bash
gh release create vX.Y.Z --verify-tag --title "Short release title — X.Y.Z" --notes-file "C:\Users\rzakb\Workspace\dsh\.scratch\release-notes-vX.Y.Z.md"
gh release view vX.Y.Z --json url,name,isDraft,isPrerelease,body
```

For a release candidate, mark it as a pre-release and do not mark it as the latest release:

```bash
gh release create vX.Y.Z --verify-tag --prerelease --latest=false --title "Short release title — X.Y.Z" --notes-file "C:\Users\rzakb\Workspace\dsh\.scratch\release-notes-vX.Y.Z.md"
```

Without the GitHub CLI, open:

```text
https://github.com/rzakbrodalko/dsh-imaging-plugin/releases/new?tag=vX.Y.Z
```

Choose the `vX.Y.Z` tag, set the title, paste the notes file, and click **Publish release** — not **Save draft**. For a release candidate, also tick **Set as a pre-release** and leave **Set as the latest release** unchecked. If the agent cannot create the release, hand off the title, the scratch-notes path, and this `releases/new` link to the user.

## 5. Verify the publication

```bash
npm view dsh-imaging-plugin@X.Y.Z version dist-tags gitHead
git rev-parse "vX.Y.Z^{commit}"
```

Confirm the npm `dist-tags` map: for a release candidate, `next` points to the new version while `latest` stays on the stable release. Confirm that the GitHub release has `isPrerelease: true` and was not marked as latest.

Then install the published spec in a clean DSH profile or test installation:

```text
dsh-imaging-plugin@X.Y.Z
```

Confirm that the bundle row is active, the **Imaging** sidebar panel renders, and settings report the expected provider, endpoints, and credential reference. Do not call a paid image provider merely to verify installation.

The release URL is:

```text
https://github.com/rzakbrodalko/dsh-imaging-plugin/releases/tag/vX.Y.Z
```

## Release checklist

- [ ] `package.json` version, author, license, repository, and public publish config are correct
- [ ] `cordis.patch.yml` bundle name matches the package name
- [ ] `engines.dsh` and `engines.node` match the tested environment
- [ ] `npm test`, `npm run check`, and `npm pack --dry-run` pass
- [ ] `CHANGELOG.md` has a dated section for the release
- [ ] `README.md` and `README.zh.md` install examples use the new version
- [ ] the npm package was published from the release commit
- [ ] `npm view ... gitHead` equals `git rev-parse "vX.Y.Z^{commit}"`
- [ ] the annotated tag was pushed
- [ ] the GitHub release is published with the matching notes file (not a draft)
- [ ] for a release candidate: npm `--tag next` kept `latest` on stable, and the GitHub release is a pre-release that is not marked latest
- [ ] installation from the npm spec was checked when possible
- [ ] no credentials, local images, tests, or tarballs were committed or packed
