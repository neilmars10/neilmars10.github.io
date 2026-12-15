# Neil Marquez’s website

Content comes from Experiences and Skills tabs in one Google Sheet, plus an optional Coursework tab. The browser fetches every connected CSV on each page load, parses them with bundled Papa Parse, validates their relationships, and builds the tree. After the one-time connection, editing the sheet needs no code changes, commits, or deployments.

## One-time Google Sheet setup

1. Create a Google Sheet. Import [templates/Experiences.csv](templates/Experiences.csv) into a tab named **Experiences**, and [templates/Skills.csv](templates/Skills.csv) into a tab named **Skills**. These preserve the current four experiences and twelve skills. Use **File > Import > Upload > Insert new sheet(s)** for the second import, then rename the tabs. If offered, disable conversion of text to numbers, dates, and formulas during import.
2. Keep the exact headers below in row 1. Set the **date** column to **Format > Number > Plain text**, using `YYYY-MM`, such as `2025-12`. IDs and references should also be plain text.
3. Choose **File > Share > Publish to web**. Select **Experiences**, choose **Comma-separated values (.csv)**, publish, and copy its URL. Repeat for **Skills**. Leave **Automatically republish when changes are made** enabled under published content/settings. These are publishing links, not normal spreadsheet edit/share links. Each should have its own `gid` and `output=csv`.
4. Paste the two URLs into **site-config.js** as `experiencesCsvUrl` and `skillsCsvUrl`. Leave `proxyBaseUrl` empty for direct loading. Deploy this configuration once with the website code.
5. Edit either tab whenever you want, then reload the website. Google may take a few minutes to republish changes. Existing open pages update when reloaded or when Retry is clicked after an error.

**Neil's published sheet is connected in site-config.js:** Experiences uses `gid=0`, Skills uses `gid=1443987031`, and Coursework uses `gid=1604241136`. The existing four experiences and twelve skills are published. Preserve these tabs and their IDs when importing future data. For an existing tab, select cell A1 and use **File > Import > Upload > Replace data at selected cell** rather than creating/replacing tabs. The CSV templates are import material; empty published tabs intentionally produce an empty tree. Your profile introduction stays in index.html.

Published CSVs are public. `publish=No` hides a row from the website, but the row is still visible in the published CSV; keep private notes elsewhere.

Google’s [publishing instructions](https://support.google.com/docs/answer/183965?hl=en) explain individual-sheet publishing and automatic updates. Some school/work accounts restrict public publishing; test the published URLs in a signed-out browser.

## Experiences tab

Copy this exact header row (CSV):

```csv
id,title,organization,date,description,skill_ids,link,publish,course_ids
```

| Column | What to enter |
| --- | --- |
| id | Required unique stable ID, e.g. `balloon-project`. Lowercase letters, digits, hyphens and underscores; start with a letter or digit, maximum 80 characters. Keep it when editing the experience. |
| title | Required title, maximum 120 characters. |
| organization | Optional organization or context, maximum 120 characters. |
| date | Optional plain text `YYYY-MM`, e.g. `2025-12`. No day or slash dates. Blank means undated. Supported years: 1900–2199. |
| description | Optional text, including line breaks, maximum 3,000 characters. |
| skill_ids | Required: one or more IDs from Skills, separated with **semicolons**, e.g. `matlab;high-altitude-balloons`. Line breaks also work. Use IDs, not display names or paths. |
| link | Optional full `https://` or `http://` source/project URL. |
| publish | `Yes` or blank includes the experience; `No` excludes it. `TRUE`/`FALSE` also work with Sheets checkboxes. |

| relevant_courses | Optional manual course links, one per line in the same cell: `Course name \| https://course-url`. Existing links remain supported. |
| course_ids | Optional references to Coursework IDs, separated by semicolons, commas, or line breaks, e.g. `16.00-fall-2026;6.100A-iap-2026`. |

Only published experiences are validated for required content; a `No` row can be an unfinished draft. IDs must be unique among published experiences. Blank rows are ignored. The original eight columns must exist even when optional cells are blank. The `relevant_courses` and `course_ids` columns can be omitted entirely, so your existing sheet continues to work. Extra named columns and completely blank spacer columns are ignored. An unnamed column containing data needs a header.

### Legacy manual course links (optional)

For manual links instead of a catalog reference, add a `relevant_courses` column anywhere in Experiences. For each experience, list only courses relevant to it. Enter one course per line within the same cell, using a name, a vertical bar, and the full course-description URL:

```text
Course name | https://example.com/course-description
Another course | https://example.com/another-course
```

Leave the cell blank if no course is relevant. The heading and links appear only on experiences with courses, including when viewing their evidence in the skill panel. Existing rows, sheets without this column, and saved browser data from earlier versions keep working. Course links do not create new skill nodes automatically.

Use **plain text containing the full URL** in this column. A plain course name without a URL also works and displays as text. A spreadsheet hyperlink attached to a display name is not a substitute for this text format; the website consumes the CSV values. The existing `link` column still controls the experience's “View source” link. HTML in descriptions or course names is displayed as text.

## Skills tab

Copy this exact header row (CSV):

```csv
id,name,parent_id,description,color,course_ids
```

| Column | What to enter |
| --- | --- |
| id | Required unique stable ID, following the same ID rules as Experiences. This is what experiences reference. |
| name | Required display name, e.g. `MATLAB`, maximum 120 characters. Rename freely without changing its ID. |
| parent_id | Blank for a top-level branch; otherwise the ID of another Skills row. Parents may appear before or after their children. |
| description | Optional explanation shown when the skill is selected, maximum 3,000 characters. |
| color | Optional six-digit hex color such as `#3e8d9c`. Blank inherits the parent color, or an automatic color for a root. |
| relevant_courses | Optional manual course links for this skill, using the same name, vertical bar, and full URL format as Experiences; one course per line in the same cell. |
| course_ids | Optional Coursework IDs for this exact skill, separated by semicolons, commas, or line breaks. |

For legacy manual links, add a `relevant_courses` column anywhere in Skills. Links appear directly in the selected skill’s detail panel. Blank cells hide the section, and omitting the entire column remains supported. These links belong to that exact skill; they are not inherited by parent or child skills. Relevant courses on supporting experiences still appear with those experiences.

For example, `computing` (no parent) → `programming` (parent `computing`) → `matlab` (parent `programming`). An experience with `skill_ids=matlab` adds evidence to all three. Referencing multiple descendants does not double-count the experience on their shared parent. Adding another experience with `matlab` grows the existing node; adding a new skill row and referencing its ID creates a new node.

Use at most four levels per branch. Missing parents, circular relationships, duplicate IDs, invalid dates/links/colors and unknown skill references reject the update. Skills appear only when a visible experience references them or one of their descendants. Unused skill rows can be prepared in advance. Row order in Skills controls branch ordering.

## Coursework tab: define a course once

Create a third tab named **Coursework**, with this exact header row:

```csv
id,course,link,description,date
```

You can import the header-only [templates/Coursework.csv](templates/Coursework.csv). No courses are prefilled or claimed on your behalf. The existing published Coursework tab is already connected (`gid=1604241136`); your initial catalog contains 21W.022, 21G.107 and 21G.702.

| Column | What to enter |
| --- | --- |
| id | Required unique stable reference, e.g. `16.00-fall-2026`. Letters, numbers, dots, hyphens and underscores; maximum 100 characters. IDs are case-sensitive. If you take a course more than once, use a distinct ID for each term. |
| course | Required display name, e.g. a course number and title, maximum 200 characters. |
| link | Optional full `https://` or `http://` course-description URL. Without a link, the course name is displayed as text. |
| description | Optional custom description, maximum 3,000 characters. Line breaks work. |
| date | Optional plain-text term: `Fall 2026`, `IAP 2026`, `Spring 2026` or `Summer 2026`. Case and extra spaces are normalized. |

Publish **Coursework** as CSV using the same Google publishing menu. Paste its URL into **courseworkCsvUrl** in site-config.js and deploy that one-time connection. Until this URL is configured, the site continues using the existing two tabs. Do not add nonblank course references until the Coursework connection is active. A course in the catalog alone does not add a skill or claim an experience.

Then reference the ID in an optional **course_ids** column:

- **Experiences:** add `course_ids` in **I1**, after `publish`.
- **Skills:** add `course_ids` in **F1**, after `color`.
- Enter one ID or multiple IDs separated by semicolons or commas, such as `16.00-fall-2026;6.100A-iap-2026`. Both IDs must match rows you have added to Coursework.

Columns are located by header, so these positions are suggestions based on the current template; you may put `course_ids` elsewhere in row 1. The older `relevant_courses` column remains optional. When migrating a manual course link, add the matching course ID and clear its old manual link to avoid displaying the course twice.

The linked course's name, term and custom description appear wherever it is referenced. Editing the Coursework row updates every reference on the next successful reload. Reference order controls display order, and repeated IDs in one cell are shown once. A blank course_ids cell adds no section. Skills references belong to the exact skill and do not propagate to its parent or children. Course terms are display labels; the tree timeline continues to filter using experience dates and does not invent a month for a semester.

Missing or duplicate IDs, unknown references, invalid terms, and unsafe links reject the entire update with the relevant tab and row. All connected CSVs must succeed together before replacing the saved browser data. If the Coursework feed fails, the site retains the complete last-good catalog and its references. Existing two-tab caches and manual course links remain compatible.

## Saved-data fallback

A successful fetch replaces the saved data in localStorage only after **all connected** CSVs parse and validate together. On the next load, saved content appears immediately while the site checks for updates. If a request times out, Google returns an error page, or a row is invalid, the last good data remains visible with a dated notice and Retry button. Browser developer tools show validation errors with the tab and row to fix.

The cache belongs to this browser and these source URLs. A first-time visitor with no cache sees a clear unavailable message if fetching fails. Disabled/full storage does not prevent fresh data from rendering, but cannot provide the fallback. This saves content only; it does not make the entire website available offline. Old browser editing drafts are no longer read.

## Optional Cloudflare proxy: five-minute cache

The included Worker can fetch the CSVs on your domain, avoiding browser cross-origin requests and reducing Google requests. It is optional; direct mode needs no environment variables.

To enable it:

1. In the existing Cloudflare Worker’s **Settings > Variables and Secrets**, set two text variables: **EXPERIENCES_CSV_URL** and **SKILLS_CSV_URL**, using the published tab CSV URLs. Each must be an HTTPS `docs.google.com/spreadsheets/d/e/.../pub?gid=...&output=csv` URL (a non-`e` published URL also works).
2. For Coursework, also set **COURSEWORK_CSV_URL** to its published CSV URL and fill in `courseworkCsvUrl` in site-config.js. A nonblank `courseworkCsvUrl` enables the third proxy endpoint.
3. Set `proxyBaseUrl: '/api/sheets'` in site-config.js and deploy that one-time configuration. The two direct URL fields can then remain empty.
4. The browser calls `/api/sheets/experiences` and `/api/sheets/skills`, plus `/api/sheets/coursework` when enabled. Each successful CSV is cached for **300 seconds** in the Cloudflare data center handling that request. Errors/HTML responses are not cached. Source URL changes use a new cache entry; client query parameters cannot select an arbitrary upstream.

Google’s republishing delay still applies, plus up to five minutes for an already cached proxy response. The browser’s last-good fallback works in either mode. The Worker keeps serving the site’s static assets through the existing ASSETS binding. [Cloudflare Cache API reference](https://developers.cloudflare.com/workers/runtime-apis/cache/).

## Build, preview and deployment

Node.js 20+ is required. Install dependencies with `pnpm install --frozen-lockfile` (pnpm 10.28.0), then run `pnpm build` and `pnpm test`. Serve **dist/** over HTTP for preview, for example `python3 -m http.server 8765 --directory dist`, then open http://localhost:8765. Direct CSV mode works with a static server; proxy mode needs `wrangler dev`. A file:// double-click preview is no longer supported.

The build only packages static files and Papa Parse, including its license. It never downloads portfolio content. Keep Cloudflare’s deploy command as `npx wrangler deploy`: wrangler.jsonc automatically runs `node scripts/build.mjs`, creates dist/, and deploys the assets plus optional proxy handler. Keep the existing Worker name and neilmarquez.com domain connection. Leave any dashboard build command blank to avoid running the same build twice. Repository code changes still deploy through the existing integration; routine content changes happen solely in Google Sheets.

## Appearance and timeline

The site retains its minimal HTML layout, bundled Manrope font (or locally installed Goodform Regular), interactive tree, accessible skill list, and horizontal date wheel. The wheel runs from December 2006 through the current month, with drag/scroll, keyboard and direct month selection. Dated experiences appear through the selected month; undated experiences appear at Today. Future entries appear in the tree once their month arrives. The experience list stays available below the tree.

## Files

- **site-config.js** — one-time CSV connection settings
- **templates/Experiences.csv**, **templates/Skills.csv**, **templates/Coursework.csv** — import into Google Sheets
- **sheet-data.js** — Papa Parse, validation, atomic refresh and localStorage fallback
- **tree-data.js** — skill hierarchy, inherited evidence and layout
- **worker/sheets.mjs** — optional fixed-source proxy with a five-minute cache
- **scripts/build.mjs** — packages the static site in dist/
- **index.html**, **app.js**, **styles.css**, **timeline.js** — website and interactions
- **assets/fonts/** — bundled typeface and license

The earlier workbook, generated content.js, and browser editing/export UI have been removed. Starting content is preserved in the templates without adding new accomplishments.
