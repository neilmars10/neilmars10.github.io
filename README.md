# Neil Marquez’s website

## Update your website in Excel

Open **portfolio.xlsx** in this folder. It is the source for your website content.

- **Experiences:** add a row or edit an existing row. A title and at least one skill are required. Leave ID blank for a new experience; existing IDs keep links stable.
- **Skills:** separate paths with semicolons or line breaks. For example, `Engineering / Mechanical design / CAD; Computing / Programming / MATLAB`.
- **Date:** enter an Excel date or `YYYY-MM`. A blank date remains undated.
- **Publish:** `Yes` or blank includes the experience; `No` excludes it from the website.
- **Profile:** edit your name and introduction.

Save and close the workbook, then commit and push **portfolio.xlsx**. Once the one-time Cloudflare setup below is complete, Cloudflare reads the workbook and rebuilds the tree. Existing paths gain another supporting experience; new paths create branches. Excel formulas in text fields are not supported. Normal cell values, wrapped text, links, and actual Excel dates are supported.

You can add rows below the initial table without changing any code. Blank rows are ignored. A missing title, invalid date, duplicate ID, or missing skill stops the build with a message naming the worksheet row to fix.

In GitHub Desktop, review the workbook change, enter a summary, commit, and push. Or, from this folder in Terminal:

```sh
git add portfolio.xlsx
git commit -m "Update portfolio experiences"
git push origin main
```

Pull the latest changes before editing if you also use another computer or edit on GitHub. Keep your Excel workbook saved in this repository folder rather than a separate Downloads copy. Excel lock files are ignored automatically.

## One-time Cloudflare setup

In Cloudflare, open **Workers & Pages > neilmars10-github-io > Settings > Builds**. Retain the repository **neilmars10/neilmars10.github.io** and production branch **main**. Set:

| Setting | Value |
| --- | --- |
| Build command | Leave blank (optional) |
| Deploy command | `npx wrangler deploy` |
| Root directory | Repository root |

Cloudflare installs the dependencies declared in package.json first. Wrangler automatically runs the build command committed in wrangler.jsonc before deployment. That command reads portfolio.xlsx, validates it, and creates the public website inside dist/. The source workbook and development files are not copied into dist/.

The committed wrangler.jsonc names the existing Worker, its dist/ assets, and the Excel build command. A clean checkout does not need dist/ to exist before running `npx wrangler deploy`. package.json pins pnpm 10.28.0, and pnpm-workspace.yaml explicitly includes this root package for compatibility with the build environment.

Remove any old `--assets=.` or `--assets=./` deploy override; the committed configuration selects ./dist. An existing `--assets=./dist` override remains compatible. Keep your existing custom-domain connection to neilmarquez.com. An existing separate `npm run build` dashboard command also works but repeats the build. If you use branch previews, include a separate `npm run build` before the preview command if that command does not invoke Wrangler's custom build hook.

Do this setup when enabling the Excel workflow, then trigger/retry a deployment of the Excel workflow commit. Builds must run before deploying. A successful deployment makes the workbook changes visible to everyone. A failed build leaves the previous successful deployment live.

Cloudflare reference: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/

## Local preview and checks

With Node.js 20+ and dependencies installed, run:

```sh
npm run build
```

Then double-click **dist/index.html** to preview the generated website. Building also refreshes the root content.js for the original local preview. Run `npm test` to verify workbook imports and validation.

## Typography and timeline

The website uses the bundled Manrope variable font, a clean geometric sans serif. If Goodform Regular is installed on a visitor's computer, the font stack can use it instead. Manrope's OFL license is included in assets/fonts/OFL.txt; no third-party font request is needed.

The horizontal date wheel runs from December 2006 through the current month, labeled Today. It supports mouse and touch dragging, momentum, scrolling, clicking nearby months, and keyboard controls. Arrow keys move one month; Shift + arrow keys or Page Up / Page Down move one year; Home / End select the endpoints. The Jump to month field provides a direct date shortcut, and Today returns to the present. Reduced-motion preferences disable the animated settling.

The tree includes dated experiences through the selected month. Undated experiences appear at Today rather than being assigned an invented historical date. Future experiences remain outside the tree until their month arrives. The experience list remains available below the tree.

The regular website always uses the generated file; old browser drafts cannot override published Excel updates. The old draft editor remains available with `?edit=1` for recovering earlier browser drafts, but those changes do not update the Excel workbook and will not publish through the Excel workflow.

## Files

- **portfolio.xlsx** — edit this for experiences and profile changes
- **content.js** — generated website data; the next Excel build replaces manual edits
- **scripts/workbook.mjs** — typed Excel reader and row validation
- **scripts/build.mjs** — builds the public website into dist/
- **portfolio-data.js** — shared content validation
- **index.html**, **app.js**, **styles.css** — basic website and interactive tree
- **timeline.js** — calendar filtering and interactive horizontal date wheel
- **assets/fonts/** — bundled typeface and its license

Starting content was preserved from the existing website, using Neil’s supplied details and public LinkedIn profile. The workbook’s skill categories organize that information without asserting additional accomplishments.
