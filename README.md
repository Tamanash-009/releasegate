# ReleaseGate

[**Try the live app →**](https://releasegate-delta.vercel.app/)

**Ship with evidence, not with assumptions.** ReleaseGate is a privacy-first, deterministic release preflight for JavaScript projects. It is a read-only Node CLI and an installable browser companion. It separates structural findings from evidence that still requires independent verification.

## App preview

![ReleaseGate desktop preview](docs/preview-v1.1-desktop.png)

*Actual application screenshot with fictional demonstration data.*

## Who it is for and why it matters

| Audience | Problem | What they can do |
| --- | --- | --- |
| Student developers preparing portfolio releases | README claims are disconnected from test evidence | Inspect pasted project artifacts and distinguish structural failures from manual review. |
| JavaScript maintainers preparing a release | Review steps are scattered over terminal output and documentation | Run a read-only local CLI and produce a structured report without executing project scripts. |
| Small development teams reviewing handoffs | Imported test logs are easy to over-trust | Compare the report with independently executed checks and keep unexplained evidence visible. |

**Why use it alongside CI?** ReleaseGate makes the limits of structural inspection explicit, offers portable JSON and keeps open questions visible before publishing. It complements CI and security tooling rather than replacing them.

## Why this exists

It's easy to mistake a README's build command, a pasted test summary, or a published URL for proof that a release works. For student builders, maintainers and small teams, that can turn into an unreliable checklist.

Existing tools have important but distinct scopes: [GitHub status checks](https://docs.github.com/en/pull-requests/reference/status-checks) expose CI and pull-request validation, while [npm audit](https://docs.npmjs.com/cli/commands/npm-audit) checks dependency advisories. ReleaseGate is not a replacement for either. It connects the small preflight steps before a release, with no CI credentials, dependencies, external APIs or automatic execution.

## What it does

| Input | Deterministic inspection | What remains unverified |
|---|---|---|
| package.json | JSON object, name/version, declared non-placeholder script heuristic, license field | Script behavior and license terms |
| README.md | Presence, recognizable headings, inline Markdown link syntax | Quality, correctness, external destinations |
| CLI checkout | Path-constrained, readable relative link targets | Link anchors and content authenticity |
| Optional test logs | Explicit failure markers, recognized pass count as a claim | Provenance, exact commit and fresh execution |
| Imported CLI JSON | Schema validation and transparent source labeling | Authenticity of imported results |

Reports use **pass**, **fail**, or **manual review**, without an artificial readiness score. A green structural pass is never proof of a valid build or deployed workflow.

## Quick start

Use Node.js 20 or later. There are no runtime or development dependencies.

```sh
git clone https://github.com/Tamanash-009/releasegate.git
cd releasegate
npm test
npm run build
npm start
```

Open localhost:4173. A static production build goes to `dist/`. Use `node bin/serve.mjs --dist` to inspect the built output.

## Usage

### 1. Browser

Paste the manifest, README and optional test log, then **Inspect artifacts**. Try the fictional sample before using real project text. Inspect failed and manual checks separately; export the JSON or import a report from the CLI. Files and reports are held in browser memory only; they are not automatically saved, uploaded, or transmitted. Export is explicit.

### 2. CLI

Run the CLI against a local copy of a project. It does not execute any scripts from that project, mutate files, access remote URLs or read test logs outside the repository root.

```sh
node bin/releasegate.mjs /path/to/my-project
node bin/releasegate.mjs /path/to/my-project --test-log test-output.log --json > report.json
```

Exit codes:

- **0** — no failed checks; manual reviews may still remain.
- **1** — at least one failed check.
- **2** — invalid CLI arguments, filesystem error, or excessive input.

Use `--help` for an overview. Import `report.json` in the browser to review or export it. Imported results are prominently marked as unverified; the browser does not independently authenticate the CLI producer.

![Release report with pass, fail and review categories](docs/preview-v1.1-report.png)

## Architecture

![ReleaseGate architecture: local checkout and pasted browser content feed deterministic checks, JSON report renderer and explicit download; manual release tests remain separate](docs/architecture.svg)

```mermaid
flowchart LR
    A["Local checkout"] --> B["Read-only Node CLI"]
    B --> C["Shared deterministic checks"]
    D["Browser paste"] --> C
    C --> E["Versioned JSON report"]
    B --> E
    E --> F["Browser report renderer"]
    F --> G["Explicit download"]
    H["Manual release tests"] -. "separate evidence" .-> F
```

- `lib/checks.mjs`: shared pure inspection/validation/summarization functions.
- `bin/releasegate.mjs`: path-controlled filesystem adapter, CLI output, exit codes.
- `index.html`, `styles.css`, `app.js`: responsive semantic HTML and native browser components.
- `sw.js`, `manifest.webmanifest`, `icons/`: application shell caching and branded install metadata.
- `tests/`: test fixtures and CLI integration assertions.
- `bin/build.mjs`: dependency-free static packaging, suitable for Vercel's static deployment.

No database, credentials, analytics, model or network dependency is needed. Browser source and imported JSON are rendered as text, not executed.

<img src="docs/preview-v1.1-mobile.png" alt="ReleaseGate mobile preview" width="320">

## Testing and verification

```sh
npm test
npm run build
npm run check
```

The 14 Node tests cover malformed manifests, placeholder scripts, explicit test failures, local vs unverified link evidence, fenced Markdown link detection, oversized inputs, invalid reports, real filesystem link checks, path escape/symlink rejection and CLI option errors.

Independent Chromium checks exercised the production-style static UI: fictional sample, filtering, malformed JSON, actual JSON download, CLI JSON import, invalid import preserving the report, dialog keyboard escape, a cached offline first-use sample, 390px mobile layout without horizontal overflow, no page errors. The three screenshots are from actual browser interaction with the app, not generated mockups.

Optional browser E2E reproduction: install Playwright **in a separate temporary workspace**, download Chromium according to Playwright's documentation, run `npm run build`, start the built site with `node bin/serve.mjs --dist`, and execute the [browser test](tests/browser.mjs) with the absolute path to Playwright's `index.mjs` in `PLAYWRIGHT_MODULE` and an optional `CHROMIUM_PATH`. It writes fresh screenshots to an explicitly chosen output directory if `SCREENSHOT_DIR` is set.

## Limitations and trust model

- Static heuristics are deliberately narrow. Package naming, SemVer and script-placeholder heuristics are not full npm validation. A script can still be malicious or no-op.
- Markdown recognition covers a restricted inline link syntax and fenced code; it is not a complete Markdown parser. Complex links, anchors, reference links and HTML links may need manual inspection.
- No network fetch is performed. Signed-out links, external URL accessibility, CORS, live workflows, dependencies, privacy and security must be checked separately.
- Test logs may be fabricated or from an old commit. Recognized passing logs remain manual review, not an executed or signed result. Reports include local timestamps and schema versions, not cryptographic attestation.
- CLI performs read-only, root-contained path checks. The selected checkout itself must be trusted; concurrent filesystem modifications are outside the tool's threat model.
- Browser input and report import are bounded; browsers may restore form state themselves. Avoid pasting secrets. Physical-device installation has not been independently tested; cached-shell offline behavior was tested in headless Chromium.
- No promise of release quality, security, adoption or revenue is made. ReleaseGate is an evidence organizer, not a certification service.

## License

[MIT](LICENSE). ReleaseGate's distinct goal is transparent, portable preflight evidence rather than an alternative CI/security scanner.
