# Publishing carousel-simple

Pushing a branch runs [CI](../.github/workflows/ci.yml), including both demo pages.
A branch push never publishes to npm or deploys Pages. Pull requests also run
the checks. Locally use Node 26.15.1 and run these from the repository root.

```bash
npm ci
npx playwright install chromium
npm run lint
npm run typecheck
npm test
npm run demo:build
npm run check:pkg
npm run check:size
npm run check:tarball
```

The final command packs the library, checks the file list, installs it into
a temporary React project, renders on the server and resolves both CSS
exports. GitHub keeps the tested `carousel.tgz` from a push for 14 days.

## First public version

Use these steps once, if the package is new. You need publishing rights
for the npm scope `@re-dummy`, independently of GitHub access. Verify the
account and enable 2FA. Keep credentials out of Git and Actions logs.

From a clean, up-to-date `main`, identify the successful push run for the
commit you intend to tag. Use the run ID and attempt number from that run.
Run each block separately in Git Bash and stop on any mismatch.

```bash
sha=$(git rev-parse HEAD)
gh run list --workflow ci.yml --event push --branch main --commit "$sha"
read -r -p 'Successful CI run ID: ' run
gh run view "$run" --json workflowName,event,headBranch,headSha,conclusion,attempt
```

Require CI, push, main, the exact commit and success. Then download that
attempt's archive and compare the SHA-256 with the CI job summary.

```bash
attempt=$(gh run view "$run" --json attempt --jq .attempt)
out=$(mktemp -d)
gh run download "$run" --name "carousel-package-$attempt" --dir "$out"
sha256sum "$out/carousel.tgz"
tar -tzf "$out/carousel.tgz"
registry=https://registry.npmjs.org/
npm config get @re-dummy:registry
```

Stop if the scoped registry overrides the public npm registry. Sign in
to the account authorized to publish under this scope.

```bash
npm login --auth-type=web --registry="$registry"
npm whoami --registry="$registry"
npm publish "$out/carousel.tgz" --ignore-scripts --access public --tag latest --registry="$registry" --dry-run
```

Confirm the dry run shows `@re-dummy/carousel-simple@0.1.0` and seven files. The
next command publishes permanently. Approve the npm prompt yourself.

```bash
npm publish "$out/carousel.tgz" --ignore-scripts --access public --tag latest --registry="$registry"
npm view @re-dummy/carousel-simple@0.1.0 version dist.integrity --registry="$registry"
npm view @re-dummy/carousel-simple@latest version --registry="$registry"
```

After the registry returns the published version, tag **the same commit**
using the next section. The workflow compares the registered SHA-512
integrity with its tested tarball. An exact match proceeds to GitHub
Release without a second publish. Different bytes stop the release. A
manual first publish does not acquire GitHub build provenance retroactively.

## Release tags and trusted publishing

For later versions, update both manifest and lock with
`npm version <version> --no-git-tag-version`, review and commit the
changes, push main and wait for green CI. On npm, set up
[trusted publishing](https://docs.npmjs.com/trusted-publishers/) for
GitHub Actions with owner `re-dummy`, repository `carousel-simple`,
filename `release.yml`, environment `npm` and direct `npm publish`
permission. Create the trust configuration when ready for its first
automated publish. npm expires an unused new configuration after two days.

Protect release tags and restrict the `npm` GitHub environment to `v*`
tags with reviewer approval where available. Check the target SHA and
ensure no tag already exists. For the first version, keep the `sha`
from the download step. For later releases set it to the newly tested
main commit. Push only the intended tag.

```bash
tag="v$(node -p 'require("./package.json").version')"
test "$(git rev-parse HEAD)" = "$sha" &&
  test "$(git ls-remote origin refs/heads/main | cut -f1)" = "$sha" &&
  git tag -a "$tag" "$sha" -m "Carousel $tag" &&
  git push origin "refs/tags/$tag"
```

[Release](../.github/workflows/release.yml) verifies main ancestry and the
version, reruns CI and downloads the exact tested artifact. The publishing
job checks the digest and uses OIDC for new versions. Stable tags use
`latest` and prereleases use `next`. Verify npm dist-tags and the GitHub
Release. If only GitHub Release creation fails, rerun just that job.
Never move a published tag or overwrite an existing npm version.

## Manual demo deployment

Enable Settings → Pages → Source → GitHub Actions once. Then use
Actions → Pages → Run workflow → main. The [manual workflow](../.github/workflows/pages.yml)
builds first and deploys only from main. Check the demo and `plain.html`
under `/carousel-simple/`. Pages is independent of npm publication.
