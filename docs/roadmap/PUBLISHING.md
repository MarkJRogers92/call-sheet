# Publishing Call Sheet on GitHub Pages

[Play Dynasty](https://markjrogers92.github.io/call-sheet/) · [Play Quick Battle](https://markjrogers92.github.io/call-sheet/battle/)

Keep the source on a normal Git branch. GitHub Pages serves the root of `gh-pages`. Only the two built game pages, manifest, service worker and web assets belong in a production update. A separate preview directory can coexist with production.

## From a tested source commit

1. Use Node 24. From a checkout with LF line endings, run `npm ci` and `npm run build`. Commit the release source and generated files. Run `npm run verify:release`, push the source branch and check the commit on GitHub.
2. In [Publish Call Sheet](https://github.com/MarkJRogers92/call-sheet/actions/workflows/publish.yml), select **Run workflow** and choose the exact source branch. For a preview, select **preview** and give it a short unique name. Production requires **production** and the confirmation `PUBLISH`.
3. The publisher runs `npm run validate:full` before changing the site. It checks the release files again after the tests. If validation fails, fix the error on the source branch and validate the new commit. A previously published version cannot be replaced with different content under the same version number.
4. Check both the **Publish Call Sheet** run and the **Pages build and deployment** run. Compare the commit at the tip of `gh-pages` with the latest Pages build. The build must finish successfully on that exact commit.

```bash
gh api repos/MarkJRogers92/call-sheet/pages --jq '{status, html_url, source, build_type}'
gh api repos/MarkJRogers92/call-sheet/commits/gh-pages --jq .sha
gh api repos/MarkJRogers92/call-sheet/pages/builds/latest --jq '{status, commit, error}'
```

## If the branch updated but the public page stayed behind

For 1.0, GitHub started [the Pages build](https://github.com/MarkJRogers92/call-sheet/actions/runs/49251337796) automatically. Always check the latest build before requesting another one. GitHub documents [limits on deployments triggered by a workflow token](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). If the workflow passed, the expected release is on `gh-pages` and no build for that commit is running, use an authorized GitHub account to [request the Pages build](https://docs.github.com/en/rest/pages/pages#request-a-github-pages-build). This keeps the validated files and the existing site configuration in place.

```bash
gh api --method POST repos/MarkJRogers92/call-sheet/pages/builds
```

## Check what players receive

Wait for the Pages build to succeed. Run a read-only check from the release source. The checker was added in [04c50b8](https://github.com/MarkJRogers92/call-sheet/tree/04c50b8389cf833f571377155c1ce9443692bd72), which produces the same web files as the 1.0 release commit. The checker creates a temporary copy of the site, requests both game routes and all staged files, and checks the server responses against that copy. It also checks that browsers can use the HTML pages and service worker with the content types Pages returns.

```bash
node tools/verify-pages.js             # production
node tools/verify-pages.js spring-test # a preview named spring-test
```

If the checker reports a mismatch, confirm the source commit and line endings first. Compare the latest Pages build with the branch again. A successful deployment can take time to reach a browser. Check the reported URL again after propagation before making any changes to the release.

Use a disposable browser profile for the final play check. Open each route while connected, let the offline download finish and close every game tab so an updated worker can activate. Reopen the game offline, resume a new career, and run a Quick Battle snap. A first visit directly to Quick Battle should also install both routes.

Previews share browser storage with production. The desktop alphas have their own storage. They use separate packaging jobs and do not ship through the Pages branch.
