# HLS — One-person personal demo

A working, browser-local personal-development application—not a static mockup.

Choose one useful outcome, try a relevant check or practise first, identify a specific bottleneck, use feedback, apply again, and review usefulness and burden. No assessment of all attributes is required.

## 1. Start the downloaded app

The complete download includes **the built `dist` folder**. You do not need to install development dependencies to use it.

### Simple launch

1. Install **Node.js 22.12 or newer LTS** if Node is not installed. The tested environment used Node **22.23.1**. Obtain Node from its official site, https://nodejs.org/.
2. Extract the complete `HLS-Personal-Demo.zip`. Do not run a file from inside the ZIP.
3. Open the extracted `hls-demo` folder.
4. Start the launcher for your computer:
   - Windows: `START-HLS-Windows.cmd`
   - macOS: `START-HLS-Mac.command`
   - Linux: `START-HLS-Linux.sh`
5. The launcher starts a local static-file server and attempts to open **http://127.0.0.1:4173**. Keep its terminal window open while using HLS.
6. If the browser does not open, enter that address yourself.
7. Press **Ctrl+C** in the terminal to stop the static server. Saved browser history does not live on that server.

The Windows and macOS launchers were written but **not executed on those operating systems** in this Linux environment. If your OS does not open a launcher, use the terminal method below rather than assuming it worked.

### Reliable terminal method

Open a terminal **in the extracted `hls-demo` folder**, type this, and press Enter:

```sh
npm start
```

Then open **http://127.0.0.1:4173** in a current browser. Alternatively:

```sh
node scripts/serve.mjs
```

The built app and this static server use no runtime network dependencies. Node must already be installed. Do not double-click `dist/index.html`; use the local address so browser storage has a consistent origin.

If port 4173 is occupied, first check whether an HLS window is already running. For a deliberately different port:

```sh
node scripts/serve.mjs --port 4174
```

**A different port/address is different browser storage.** Prefer one consistent address and profile; use JSON export/restore when moving. `localhost` and `127.0.0.1` are also different origins.

### Workspace preview

A static workspace preview is provided on **port 4173**. No public hosting account or public deployment was provisioned. The preview serves app files, not stored personal records. Its platform/proxy access controls have not been independently audited.

Use the downloadable local app for your ongoing owner trial. Do not treat a workspace preview URL as a confidentiality guarantee. The network observation described below covers the built application on the tested local static server, not arbitrary browser extensions, device software, or platform infrastructure.

## 2. First use

1. Open **Today** and choose **Choose an outcome**.
2. Describe a small outcome and what would make it useful.
3. Choose one relevant capability—or leave the goal unscored.
4. Choose **Check A**, **Changed case B**, or **Practise first**. An experienced person is not required to do A first. Practice-first leaves the starting point unknown.
5. Create the goal, then choose a suitable activity.
6. Before a check, mark whether the task or key was already seen. Reading the supplied content pack may mean you already know the key.
7. Enter a task-relevant response and use **Preserve response & open self-check**. The original becomes read-only before the reference appears.
8. Compare the work with the criteria yourself. Nothing automatically grades free text or requires an exact COG itinerary.
9. Choose a bottleneck and next useful action. Practise, apply in another case, or adapt the route.
10. Use **Review usefulness & burden** whenever it helps. Continue, adapt, pause, finish by your own report, or close because priorities changed.

One active goal is enough; the application permits **no more than two active goals**. No schedule, weekly activity, assessment, or complete-profile requirement is enforced.

To explore without mixing fictional records with your work, select **Explore a sample**. The banner identifies a separate sample history. Select **Back to my space** to return. The personal history starts empty; no personal data was entered on your behalf.

## 3. Content that is actually included

All **eight attributes and 24 exact v1.1 capability names/definitions** appear in Explore. Internal/export references use `HLS-PILOT-1.1/CODE`.

Only these eight tracks are playable:

| Attribute | Capability |
|---|---|
| PHY | PHY-01 Functional Strength and Movement |
| COG | COG-01 Reasoning and Problem Solving |
| KNO | KNO-01 Everyday Quantitative Literacy |
| SKL | SKL-02 Clear Communication and Documentation |
| EMT | EMT-02 Regulation and Coping Choice |
| SOC | SOC-03 Disagreement and Boundary Communication |
| FIN | FIN-01 Budget and Cash-Flow Planning |
| EXE | EXE-03 Completion and Quality Check |

Each has two A/B Check forms, a targeted Practice P, and the supplied application route. That is **16 checks, eight practices, and eight application templates**. Applications are not additional assessment forms.

The other 16 capabilities say **“Not included in this demo’s assessment pack”**. They are not failed, required, or locked.

The catalogue is extracted from the supplied v1.1 file. Tasks, keys, criteria, examples, and application routes are extracted from the supplied Runnable Content Pack. Shared facts are made visible for standalone Form B starts. Worked extension details stay behind response preservation rather than leaking an answer into the pre-check criteria.

The current implementation instruction overrides DCP’s optional points module: **there is no XP feature, hidden accrual, numeric level, aggregate capability score, ranking, streak, or unlock**.

## 4. Honest results, assistance, and safety

- Only eligible A/B Check attempts can receive a self-chosen task band: Not Yet Shown, Developing, Functional, or Strong.
- Practice and application receive criterion feedback/status, never a performance band.
- Blank/incomplete work, insufficient evidence, Not Applicable, skips, pauses, withdrawals, and safety stops are not Not Yet Shown.
- Missing/unknown essential evidence cannot produce a band. Functional requires the essentials; Strong additionally needs the published extension and a supporting observation.
- Permitted accessibility tools, notes, and calculators are not automatic penalties. Changes to the target are recorded as narrowed/not comparable rather than equivalent.
- Outside AI use can be disclosed. Target-answer substitution is retained as assisted work, not claimed independent target performance. The app calls no AI service.
- Original responses, drafts before a teaching example, task/rubric snapshots, context, later reviews, and corrections are traceable. Revising a self-check appends a review; correcting a response creates a linked practice record.
- Capability cards show dated examples and possible mixed evidence, not the best/latest/average band as mastery. Different versions and contexts are not automatically comparable.
- All results are self-checked for the stated task only. Physical activity is self-reported. Nothing is independently reviewed, observed, verified, clinically assessed, or scientifically validated.

### Physical track

PHY-01 is limited to an **optional, already familiar, comfortable light-object movement with ordinary supports**. It is not a strength/fitness test. The app does not observe movement.

An unsuitable method or safety stop produces a non-result. **Movement checks and movement application suggestions remain paused afterward in this demo.** No automatic return-to-movement route is offered. Other tracks and non-exertional planning-only practice remain available if useful. Do not clear records to obtain a prompt to repeat an unsuitable activity.

EMT uses fictional ordinary stress; no feelings or diagnoses are graded. SOC requires no real confrontation. FIN uses fictional figures and requests no actual money records or actions.

## 5. Storage, export, restore, and erase

### Where records live

Entered content is persisted in **IndexedDB in this browser profile for this exact origin**. Personal and sample histories use separate keys. Drafts autosave for goal editing, activity responses/context, self-checking, and goal reviews. Wait for **Saved in this browser** before closing.

The static server has no app API, POST submission handler, upload endpoint, analytics, advertising, tracking, remote fonts, CDN assets, or user-content logging. All app assets are bundled. A Content Security Policy disables connections, form submission, frames, and workers in the production static preview.

**This is not encryption or a secure vault.** Another user of the same device/profile may access records. Browser clearing, eviction, private-mode behaviour, device problems, or an origin change may make them unavailable. There is no cloud backup or guaranteed recovery. Keep sensitive health, money, relationship, identifying, and third-party information out.

Where supported, Web Locks allow only one editing tab; a second opens read-only. If tab coordination is unavailable, the UI warns you to use one tab. Use the same browser/profile/address when returning.

### Make a backup

Open **Your data → Export JSON backup**. This downloads the current history, including drafts, preserved originals, context, content versions, and reviews. The other history is excluded.

**Export readable summary** produces a plain-text reading copy, not a restore file. Exported files are not encrypted. Keep and check your own copies.

### Restore

1. Open **Your data → Choose JSON backup**.
2. The file is read locally, not uploaded.
3. Format, references, result rules, and active-goal limits are validated.
4. Review the preview: target personal/sample history, counts, export date, and versions.
5. Acknowledge replacement and type **RESTORE PERSONAL** or **RESTORE SAMPLE**.
6. Confirm. Only the matching history is replaced; the other is left alone.

Invalid JSON, unsupported formats, duplicate/dangling references, overwritten originals, and ineligible bands are rejected. Nothing is merged silently. The restore size limit is **25 MB**. Valid format is not proof that the record or performance is authentic. Automatic migration of other app/schema versions is not provided.

### Erase/reset

Erase requires acknowledgement and the typed phrase **ERASE PERSONAL** or **ERASE SAMPLE**. This clears that application history, including drafts and familiarity. It does not delete downloaded files, affect the other history, or promise forensic removal from browser/device backups.

Sample mode also has a confirmed **Reload prepared fictional examples** action.

## 6. Tests actually run

Latest complete run on **29 November 2026** in the Linux sandbox:

| Check | Result |
|---|---|
| TypeScript check + production build | Passed |
| Vitest unit/content/model tests | **63 passed**, 3 files |
| Playwright Chromium browser tests | **18 passed** |
| Portable startup from a fresh folder without `node_modules` | **Passed** on Linux/Node; HTML, JS, CSS, CSP, and POST rejection checked |
| npm dependency audit at the time checked | **0 reported vulnerabilities**; not a security guarantee |

The browser suite tested:

- Exact 24-entry catalogue, only eight playable tracks, all 16 A/B forms, and no points feature.
- Goal → check → bottleneck → practice → changed case → application → usefulness/burden review.
- Goal, activity, self-check, and goal-review draft persistence after reload.
- An actual close/reopen of Chromium using the **same persistent browser profile**.
- Safety stops, skipped prompts, incomplete work, Not Applicable, access aids, outside answer generation, adaptations, known keys, conflicting attempts, corrections, and review history.
- JSON/readable export, restore preview and cancellation, confirmed restore/reset, invalid restore rejection, and sample/personal separation.
- A second tab becoming read-only.
- Keyboard-only goal creation, visible focus, dialog focus cycling, and Escape cancellation.
- A complete practice flow at **390 × 844** viewport size, without page-wide horizontal overflow.
- Text enlarged to **200%** on the tested phone-width Today and goal-editor views.
- Automated axe checks on seven desktop surfaces: Today, catalogue, goal editor, task workspace, self-check, data controls, and erase dialog. The final scans reported no violations for the selected WCAG rule tags. **This is not comprehensive accessibility certification or real screen-reader testing.**

### Content and N01–N10 checks

Unit tests independently recomputed the KNO A/B/P arithmetic, optional fee-discount example, FIN A/B/P arithmetic and running balances, and COG practice timings. An exhaustive minute-state search confirmed the published COG A itinerary can finish at 10:25, COG B is infeasible under the unchanged rules, and a conditional 09:35 Post deadline can make it feasible.

All open-response examples and criteria were checked for extraction fidelity, not declared the only valid answers. The app does not automatically grade them.

The prepared **N01–N10** records are test fixtures and separated sample records. N02 creates no points in this implementation. N09’s hypothetical version is a QA fixture only, not a seventeenth published check. All fixture histories passed validation/round-trip checks; relevant browser behaviours were exercised separately.

### Network/privacy observation actually performed

The production app was observed in Chromium on the local static server. Initial requests were same-origin static GETs. **No HTTP requests were observed during the tested goal entry, response entry, preservation, self-check, goal review, JSON export, and local restore interactions after initial load.** The server’s connection-blocking CSP was checked; a separate static-server POST probe returned 405.

This is evidence for those tested application interactions—not a general guarantee about every browser, extension, device, proxy, future change, or possible interaction. Development tooling was not the target of this privacy observation.

Raw test summaries and selected observation files are included under `qa/` in the packaged project. The suites are also rerunnable.

## 7. Developer commands

From `hls-demo`:

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:e2e
npm start
```

Linux test environments may need Playwright’s system libraries (`npx playwright install --with-deps chromium`, subject to the machine’s administrator permissions). These are development/test dependencies, not runtime app services.

`npm run test:e2e` can start the static server if one is not already running on 4173. Tests use isolated disposable browser histories and fictional data, not your ordinary browser profile.

`npm run dev` is available for code changes. Use the built `npm start` version for the owner trial; the network observation covers that production build, not the development server/hot-reload tooling.

### Source layout

- `src/data/content.generated.json`: extracted catalogue and published content; regenerate rather than silently editing.
- `scripts/extract-content.mjs`: extraction from the supplied documents in `sources/`.
- `src/model.ts`: goal, attempt, evidence, safety, and review rules.
- `src/validation.ts`: strict JSON/schema/reference/result validation and exports.
- `src/storage.ts`, `src/store.tsx`: IndexedDB, autosave, history separation, and tab coordination.
- `src/Goals.tsx`, `src/Tasks.tsx`, `src/DataPage.tsx`: working development loop and controls.
- `tests/`: reproducible content/model and browser tests.
- `scripts/serve.mjs`: dependency-free static server, default loopback address.
- `dist/`: built application included for straightforward launch.

## 8. Remaining limitations

- This is an initial owner-use demo; **it has not been used for several weeks or validated with real participants**.
- Chromium was tested. Safari, Firefox, real Android/iOS hardware, real assistive-technology users, and real screen readers were not tested here.
- Windows/macOS launchers were not executed on those operating systems. Physical tasks were not performed by a real person for testing.
- Only eight capabilities and the supplied fixed forms are playable. Familiar forms remain practice; no unlimited novel assessment exists.
- Self-checking can be mistaken or optimistic. No independent review/appeal service or automated confidence calculation exists.
- The build emits an advisory about a roughly **668 kB minified JavaScript bundle**. The included static server does not compress responses. No real low-end-device or throttled-network performance benchmark was completed.
- The app is not an installable/offline-cached PWA. The local static server must be running to open/reload the app; an already loaded page can keep using local state, but do not rely on that as recovery.
- Records are tied to browser/profile/origin. No sync, automatic backup, guaranteed retention, encryption, or recovery is provided.
- There is no public production deployment, accounts, backend, uploads, runtime AI, analytics, points, numeric mastery, or aggregate human score.

Use the demo to learn whether the loop is worthwhile. Useful change and a manageable burden matter more than more records.
