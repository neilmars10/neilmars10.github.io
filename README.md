# Neil Marquez’s website

A basic HTML website with an interactive skill tree. No packages or build step are needed.

## Update the tree

Edit **content.js**. It contains your profile and an `experiences` list. Add an entry to that list like this (replace the example with your actual work):

```js
{
  "id": "my-new-project",
  "title": "My project title",
  "organization": "Team or organization",
  "date": "2026-12",
  "description": "What I built, contributed, or learned.",
  "skills": [
    "Engineering / Mechanical design / CAD",
    "Computing / Programming / MATLAB"
  ],
  "link": ""
}
```

Separate entries with commas. Keep each `id` unique. Dates use `YYYY-MM`; use `""` if undated. Links and organizations can also be `""`. A skill path supports up to four levels, separated by `/`. Reusing a path adds evidence to that skill; a new path grows a new branch. The tree’s counts and experience list update from this file automatically.

To preview, double-click **index.html**. File previews open a browser draft editor. A regular hosted visit always loads **content.js**, so old browser drafts cannot hide published updates.

If your local preview shows an old draft, import your exported current content or use a fresh browser. Draft changes never replace the published file automatically. You can use **Download content.js** in the editor and replace the file in this folder with the download. Export content / Import content still support JSON backups. To recover drafts made on the live site, visit `https://neilmarquez.com/?edit=1` in the same browser. This is a local draft mode, not an authenticated admin area; it cannot publish or change anyone else’s view.

## Push changes from this Mac

This folder is a Git clone of https://github.com/neilmars10/neilmars10.github.io.

Open Terminal and run:

```sh
cd /Users/neil/Documents/ChatGPT/Career/neilmars10.github.io
git status
```

For the first upload of this file-based setup:

```sh
git add content.js app.js index.html styles.css README.md .gitignore
git commit -m "Move portfolio content into an editable file"
git push origin main
```

After that, when you edit content.js:

```sh
git pull --ff-only
git add content.js
git commit -m "Update portfolio experiences"
git push origin main
```

Pull before you start editing if you also change files on GitHub or another computer. If Git reports a conflict or rejects the push, resolve it before pushing; do not force-push.

Git needs a configured name/email and GitHub authentication. If prompted for your identity, use your own name and the commit email from https://github.com/settings/emails (a GitHub no-reply email is fine):

```sh
git config user.name "Neil Marquez"
git config user.email "YOUR_GITHUB_COMMIT_EMAIL"
```

For an easier sign-in flow, use GitHub Desktop: sign in, choose File > Add Local Repository, and select this folder. Review changes, enter a summary, click Commit to main, then Push origin. GitHub account passwords do not work as Git HTTPS passwords; command-line users can authenticate through GitHub CLI or a supported credential manager instead.

## Let Cloudflare publish each push

In Cloudflare, open Workers & Pages > neilmars10-github-io > Settings > Builds.
Check that the repository is **neilmars10/neilmars10.github.io**, the production branch is **main**, and automatic production deployments are enabled. If not connected, choose Connect and follow Cloudflare’s prompts, retaining the existing working static-site deployment settings. The app remains plain HTML/CSS/JS.

A successful push starts a deployment when this integration is enabled. Changes appear on neilmarquez.com after the deployment succeeds; publication is not instantaneous. Check the Worker’s build history if a change does not appear. Refresh the page after a successful deployment. Upload content.js with the HTML/CSS/JS whenever deploying manually.

## Files

- content.js — profile and experiences; edit this for normal content updates
- app.js — tree logic and optional local draft editor
- index.html — page structure
- styles.css — minimal styles

Starting content was supplied by Neil and his public LinkedIn profile. Skill categories organize that information and do not assert unlisted technical accomplishments.
